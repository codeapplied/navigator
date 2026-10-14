// The Resume review page (#230): the current Base Resume beside everything the
// Portfolio holds, so the job seeker sees what went in, what stayed out and
// why, and acts on any of it in Lavish. The page is the job seeker's only
// window into the data, so it shows as much of it as it can.
//
//   bun scripts/documents/review-page.ts [out.html] [--india <selection.json> --international <selection.json>]
//
// writes .lavish/resume-review.html by default; open it with lavish-axi. With
// the two Draft Selections it reviews the Draft instead of the current base.
import { Database } from "bun:sqlite";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { NAVIGATOR_DB, PORTFOLIO_DB, openDb } from "../data-dir";
import { currentBase, type CurrentBase, type ReviewChoice, type RequirementMapping, type SectionVerdict } from "./log";

type Market = "india" | "international";
interface Claim { text: string; facts: number[] }

export interface FactView {
  id: number;
  statement: string;
  ownership: string;
  happenedOn: string | null;
  used: boolean;
  numbers: { label: string; value: number | null; unit: string | null; precision: string; basis: string | null }[];
  sources: { quote: string; provenance: string; toldAt: string | null; artifact: string | null }[];
  limits: { subject: string; maySay: string | null; mustNotSay: string | null }[];
  openQuestions: string[];
  history: { documentId: number; createdAt: string; text: string }[];
  skills: string[];
  traits: string[];
  needs: string[];
}
export interface WorkstreamView {
  id: number;
  experienceId: number;
  name: string;
  summary: string | null;
  facts: number[];
  usedCount: number;
  status: "in" | "partly" | "out";
  bullets: number[]; // indexes into the Experience's bullets
  lastChoice: ReviewChoice | null;
}
export interface EntryView {
  experienceId: number;
  org: string;
  title: string | null;
  section: string;
  onPage: boolean;
  bullets: Claim[];
  workstreams: WorkstreamView[];
  leftOutReason: { reason: string; who: ReviewChoice["who"] } | null;
}
export interface ReviewData {
  builtAt: string;
  draft: boolean;
  bases: Record<Market, { id: number; createdAt: string; path: string }>;
  summary: Claim | null;
  entries: EntryView[];
  education: Record<Market, { school: string; degree: string; dates: string; note?: string }[]>;
  educationExtra: Record<Market, string | null>;
  skills: { label: string; items: string[] }[];
  skillsLeftOut: { name: string; reason: string; who: ReviewChoice["who"] }[];
  facts: Record<number, FactView>;
  needs: { requirement: string; verdict: string; answered: boolean }[];
}

// Who decided a left-out entry, read from the reason the build wrote down:
// the job seeker's own call, a written rule (Quality bar ids, ADRs, Claim
// limits), or else Claude's judgement.
export function deciderOf(reason: string): ReviewChoice["who"] {
  if (/job seeker/i.test(reason)) return "job seeker";
  if (/\b([A-Z]\d{1,2}|ADR \d+|Claim limit \d+)\b/.test(reason)) return "rule";
  return "Claude";
}

// Every {text, facts} claim anywhere in a Selection, in reading order.
export function claimsOf(node: unknown): Claim[] {
  if (Array.isArray(node)) return node.flatMap(claimsOf);
  if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.text === "string" && Array.isArray(o.facts)) return [{ text: o.text, facts: o.facts as number[] }];
    return Object.values(o).flatMap(claimsOf);
  }
  return [];
}

function contentOf(nav: Database, id: number): any {
  return JSON.parse((nav.query("SELECT content FROM sent_document WHERE id = ?").get(id) as { content: string }).content);
}

// drafts: a Draft's Selection per market, reviewed before approval; without
// them the page shows the current Base Resume. The Requirement map, Section
// survey and last Review choices always come from the current base.
export function reviewData(
  portfolio: Database,
  nav: Database,
  builtAt = new Date().toISOString().replace(/\.\d+Z$/, "Z"),
  drafts?: Record<Market, unknown>,
): ReviewData {
  const base: Record<Market, CurrentBase> = { india: currentBase(nav, "india"), international: currentBase(nav, "international") };
  const content: Record<Market, any> = drafts ?? { india: contentOf(nav, base.india.id), international: contentOf(nav, base.international.id) };
  const sections = content.india.sections as any[];
  const usedFacts = new Set(claimsOf(content.india).concat(claimsOf(content.international)).flatMap((c) => c.facts));

  const experiences = portfolio.query("SELECT id, kind, org, title FROM builder_experience").all() as { id: number; kind: string; org: string; title: string | null }[];
  const expOf = new Map<number, number[]>();
  for (const r of portfolio.query("SELECT fact_id, experience_id FROM builder_fact_experience").all() as { fact_id: number; experience_id: number }[]) {
    expOf.set(r.fact_id, [...(expOf.get(r.fact_id) ?? []), r.experience_id]);
  }

  // Needs: the Requirement map's tags per Fact, and which needs the page leaves unanswered.
  const map = base.india.requirement_map as RequirementMapping[];
  const needsOf = new Map<number, string[]>();
  for (const r of map) for (const f of r.facts) needsOf.set(f, [...(needsOf.get(f) ?? []), r.requirement]);
  const needs = map.map((r) => ({ requirement: r.requirement, verdict: r.verdict, answered: r.facts.some((f) => usedFacts.has(f)) }));

  // History: every logged Resume's wording that cited each Fact.
  const historyOf = new Map<number, FactView["history"]>();
  for (const d of nav.query("SELECT id, created_at, content FROM sent_document WHERE kind = 'resume' ORDER BY id").all() as { id: number; created_at: string; content: string }[]) {
    for (const c of claimsOf(JSON.parse(d.content))) for (const f of c.facts) {
      const list = historyOf.get(f) ?? [];
      if (!list.some((h) => h.text === c.text)) list.push({ documentId: d.id, createdAt: d.created_at, text: c.text });
      historyOf.set(f, list);
    }
  }

  const facts: Record<number, FactView> = {};
  const q = {
    numbers: portfolio.query("SELECT label, value, unit, precision, basis FROM builder_fact_number WHERE fact_id = ? ORDER BY id"),
    sources: portfolio.query(
      `SELECT fs.quote, c.provenance, c.told_at AS toldAt, a.location AS artifact FROM fact_source fs JOIN chunk c ON c.id = fs.chunk_id
       LEFT JOIN artifact a ON a.id = c.artifact_id WHERE fs.fact_id = ? ORDER BY fs.id`,
    ),
    limits: portfolio.query(
      `SELECT cl.subject, cl.may_say AS maySay, cl.must_not_say AS mustNotSay FROM builder_claim_limit_fact clf
       JOIN builder_claim_limit cl ON cl.id = clf.claim_limit_id WHERE clf.fact_id = ?`,
    ),
    questions: portfolio.query(
      `SELECT DISTINCT oq.question FROM open_question oq JOIN fact_source fs ON fs.chunk_id = oq.chunk_id
       WHERE fs.fact_id = ? AND oq.answer IS NULL`,
    ),
    skills: portfolio.query("SELECT name, kind FROM builder_skill WHERE fact_id = ? ORDER BY name"),
    traits: portfolio.query(
      `SELECT DISTINCT a.kind, a.competency, a.statement FROM builder_attribute_evidence e JOIN builder_attribute a ON a.id = e.attribute_id WHERE e.fact_id = ?`,
    ),
  };
  for (const f of portfolio.query("SELECT id, statement, ownership, happened_on FROM builder_fact ORDER BY id").all() as any[]) {
    facts[f.id] = {
      id: f.id,
      statement: f.statement,
      ownership: f.ownership,
      happenedOn: f.happened_on,
      used: usedFacts.has(f.id),
      numbers: q.numbers.all(f.id) as FactView["numbers"],
      sources: q.sources.all(f.id) as FactView["sources"],
      limits: q.limits.all(f.id) as FactView["limits"],
      openQuestions: (q.questions.all(f.id) as { question: string }[]).map((r) => r.question),
      history: historyOf.get(f.id) ?? [],
      skills: (q.skills.all(f.id) as { name: string; kind: string }[]).map((s) => `${s.name} (${s.kind})`),
      traits: (q.traits.all(f.id) as { kind: string; competency: string; statement: string }[]).map((t) => `${t.competency}: ${t.statement}`),
      needs: needsOf.get(f.id) ?? [],
    };
  }

  // Entries: every Experience, on the page or left out, with its Workstreams.
  const lastChoices = base.india.review_choices;
  const survey = base.india.section_survey as SectionVerdict[];
  const leftOutOf = new Map<number, { reason: string; section: string }>();
  for (const v of survey) if (v.section !== "Skills and Tools") for (const l of v.leftOut) leftOutOf.set(l.id, { reason: l.reason, section: v.section });
  const sectionOf = new Map<number, string>();
  for (const v of survey) if (v.section !== "Skills and Tools") for (const id of [...v.used, ...v.leftOut.map((l) => l.id)]) sectionOf.set(id, v.section);

  // A page entry belongs to the Experience most of its cited Facts come from:
  // the printed org name can differ from the Portfolio's.
  const pageEntries = new Map<number, Claim[]>(); // experience id -> bullets on the page
  for (const s of sections) if (s.type !== "education") for (const e of s.entries ?? []) {
    const bullets = claimsOf(e.bullets ?? e);
    const votes = new Map<number, number>();
    for (const f of bullets.flatMap((b) => b.facts)) for (const x of expOf.get(f) ?? []) votes.set(x, (votes.get(x) ?? 0) + 1);
    const owner = [...votes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (owner != null) pageEntries.set(owner, [...(pageEntries.get(owner) ?? []), ...bullets]);
  }
  const wsRows = portfolio.query("SELECT workstream_id, experience_id, name, summary, fact_id FROM builder_workstream ORDER BY workstream_id, fact_id").all() as any[];
  const entries: EntryView[] = experiences
    .filter((x) => sectionOf.has(x.id))
    .map((x) => {
      const bullets = pageEntries.get(x.id) ?? [];
      const onPage = bullets.length > 0 || [...expOf.entries()].some(([f, es]) => es.includes(x.id) && usedFacts.has(f));
      const grouped = new Map<number, any[]>();
      for (const r of wsRows.filter((r) => r.experience_id === x.id)) grouped.set(r.workstream_id, [...(grouped.get(r.workstream_id) ?? []), r]);
      const workstreams: WorkstreamView[] = [...grouped.values()].map((rows) => {
        const ids = rows.map((r) => r.fact_id as number);
        const usedCount = ids.filter((f) => usedFacts.has(f)).length;
        return {
          id: rows[0].workstream_id,
          experienceId: x.id,
          name: rows[0].name,
          summary: rows[0].summary,
          facts: ids,
          usedCount,
          status: usedCount === 0 ? "out" : usedCount * 3 < ids.length ? "partly" : "in",
          bullets: bullets.map((b, i) => (b.facts.some((f) => ids.includes(f)) ? i : -1)).filter((i) => i >= 0),
          lastChoice: lastChoices.find((c) => c.workstreamId === rows[0].workstream_id) ?? null,
        };
      });
      const order = { in: 0, partly: 1, out: 2 };
      workstreams.sort((a, b) => order[a.status] - order[b.status] || b.facts.length - a.facts.length);
      const left = leftOutOf.get(x.id);
      return {
        experienceId: x.id,
        org: x.org,
        title: x.title,
        section: sectionOf.get(x.id)!,
        onPage: onPage && !left,
        bullets,
        workstreams,
        leftOutReason: left ? { reason: left.reason, who: deciderOf(left.reason) } : null,
      };
    });

  const eduOf = (m: Market) => {
    const s = (content[m].sections as any[]).find((s) => s.type === "education");
    return {
      rows: ((s?.entries ?? []) as any[]).map((e) => ({ school: e.school, degree: e.degreeField ?? e.degree ?? "", dates: e.dates ?? "" })),
      // An education row's degree is a plain string, so every {text, facts}
      // claim in the Section is an extra line (CAT and JEE scores).
      extra: claimsOf(s ?? []).map((c) => c.text).join(" | ") || null,
    };
  };
  const skillsSection = sections.find((s) => s.type === "skills");
  const skillNames = new Map((portfolio.query("SELECT DISTINCT id, name FROM builder_skill").all() as { id: number; name: string }[]).map((s) => [s.id, s.name]));
  const skillSurvey = survey.find((v) => v.section === "Skills and Tools");
  return {
    builtAt,
    draft: drafts != null,
    bases: {
      india: { id: base.india.id, createdAt: base.india.created_at, path: base.india.path },
      international: { id: base.international.id, createdAt: base.international.created_at, path: base.international.path },
    },
    summary: claimsOf(sections.find((s) => s.type === "summary") ?? [])[0] ?? null,
    entries,
    education: { india: eduOf("india").rows, international: eduOf("international").rows },
    educationExtra: { india: eduOf("india").extra, international: eduOf("international").extra },
    skills: ((skillsSection?.groups ?? []) as any[]).map((g) => ({ label: g.label, items: g.items })),
    skillsLeftOut: (skillSurvey?.leftOut ?? []).map((l) => ({ name: skillNames.get(l.id) ?? `Skill #${l.id}`, reason: l.reason, who: deciderOf(l.reason) })),
    facts,
    needs,
  };
}

// ---------- rendering ----------

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const ist = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(0, 16).replace("T", " ") + " IST";
const badge = { in: "badge-success", partly: "badge-warning", out: "badge-error" } as const;
const whoBadge = (who: string) => `<span class="badge badge-sm badge-outline">${esc(who)}</span>`;
const needTags = (needs: string[]) => [...new Set(needs)].map((n) => `<span class="badge badge-xs badge-outline">${esc(n)}</span>`).join(" ");

// The act panel every item carries: an action, a note, and for a thought its
// kind and reach (a comment on one bullet may be meant for more than it).
function actPanel(itemId: string, label: string, section: string): string {
  const actions = ["Bring in", "Take out", "Swap", "Reword", "Never use", "Comment"];
  return `<details class="act mt-1" data-item="${esc(itemId)}" data-label="${esc(label)}" data-section="${esc(section)}">
  <summary class="text-xs cursor-pointer opacity-70">Act on this</summary>
  <div class="grid gap-1 p-2 bg-base-200 rounded-box mt-1 text-xs">
    <div class="flex flex-wrap gap-2">${actions.map((a) => `<label class="flex items-center gap-1"><input type="radio" class="radio radio-xs" name="a-${esc(itemId)}" value="${a}"${a === "Comment" ? " checked" : ""}>${a}</label>`).join("")}</div>
    <textarea class="textarea textarea-xs w-full" placeholder="Your note: what to change, swap with what, or your thought"></textarea>
    <div class="flex flex-wrap gap-2 items-center">
      <label>Kind <select class="select select-xs kind"><option>note</option><option>idea</option><option>pain point</option><option>critique</option></select></label>
      <label>Reach <select class="select select-xs reach"><option>this item</option><option>this section</option><option>every Resume (a rule)</option></select></label>
      <button type="button" class="btn btn-xs btn-primary add">Add to my list</button>
      <button type="button" class="btn btn-xs why">Why?</button>
    </div>
  </div>
</details>`;
}

function factDetails(f: FactView): string {
  const list = (title: string, items: string[]) => (items.length ? `<div><b>${title}</b><ul class="list-disc pl-4">${items.map((i) => `<li>${i}</li>`).join("")}</ul></div>` : "");
  return `<details class="text-xs"><summary class="cursor-pointer opacity-70">More</summary><div class="grid gap-1 p-2 bg-base-200 rounded-box">
  ${list("Numbers", f.numbers.map((n) => esc(`${n.label}: ${n.value ?? ""} ${n.unit ?? ""} (${n.precision}${n.basis ? ", " + n.basis : ""})`)))}
  ${list("Where it came from", f.sources.map((s) => `“${esc(s.quote)}” <span class="opacity-60">· ${esc(s.provenance)}${s.toldAt ? " · " + esc(s.toldAt.slice(0, 10)) : ""}${s.artifact ? " · " + esc(s.artifact) : ""}</span>`))}
  ${list("Claim limits", f.limits.map((l) => esc(`${l.subject}: may say ${l.maySay ?? "—"}; must not say ${l.mustNotSay ?? "—"}`)))}
  ${list("Open questions from the same source", f.openQuestions.map(esc))}
  ${list("Earlier wording", f.history.map((h) => `#${h.documentId} (${esc(h.createdAt.slice(0, 10))}): ${esc(h.text)}`))}
  ${list("Skills shown", f.skills.map(esc))}
  ${list("Traits shown", f.traits.map(esc))}
  <div class="opacity-60">Fact ${f.id} · ownership ${esc(f.ownership)}${f.happenedOn ? " · " + esc(f.happenedOn) : ""}</div>
</div></details>`;
}

function factRow(f: FactView, section: string): string {
  return `<li class="py-1 ${f.used ? "" : "opacity-80"}" data-fact="${f.id}">
  <span class="badge badge-xs ${f.used ? "badge-success" : "badge-ghost"}">${f.used ? "In" : "Out"}</span> ${esc(f.statement)} ${needTags(f.needs)}
  ${factDetails(f)}${actPanel(`fact-${f.id}`, `Fact ${f.id}`, section)}
</li>`;
}

function workstreamCard(w: WorkstreamView, d: ReviewData, section: string): string {
  const reason = w.lastChoice
    ? `<div class="text-xs">Last review: <b>${esc(w.lastChoice.status)}</b> · ${esc(w.lastChoice.reason)} ${whoBadge(w.lastChoice.who)}</div>`
    : w.status === "in"
      ? ""
      : `<div class="text-xs opacity-70">Reason it's ${w.status === "out" ? "out" : "mostly out"}: none recorded yet</div>`;
  const needs = w.facts.flatMap((f) => d.facts[f]?.needs ?? []);
  return `<div class="card card-border bg-base-100 ws" data-ws="${w.id}"><div class="card-body p-3 gap-1">
  <div class="flex flex-wrap items-center gap-2"><b>${esc(w.name)}</b>
    <span class="badge badge-sm ${badge[w.status]}">${w.status === "in" ? "In" : w.status === "partly" ? "Partly" : "Out"}</span>
    <span class="text-xs opacity-70">${w.usedCount} of ${w.facts.length} Facts used${w.bullets.length ? " · bullet " + w.bullets.map((b) => b + 1).join(", ") : ""}</span></div>
  ${w.summary ? `<div class="text-xs opacity-80">${esc(w.summary)}</div>` : ""}
  <div>${needTags(needs)}</div>
  ${reason}
  ${actPanel(`ws-${w.id}`, w.name, section)}
  <details class="text-sm lazy"><summary class="cursor-pointer text-xs">All ${w.facts.length} Facts</summary><ul></ul><template>${w.facts.map((f) => factRow(d.facts[f], section)).join("")}</template></details>
</div></div>`;
}

function entryBlock(e: EntryView, d: ReviewData): string {
  const head = `<h3 class="font-bold">${esc(e.org)}${e.title ? ` <span class="font-normal opacity-70">· ${esc(e.title)}</span>` : ""}
    ${e.leftOutReason ? `<span class="badge badge-error badge-sm">Left off the page</span>` : `<span class="badge badge-success badge-sm">On the page</span>`}</h3>
    ${e.leftOutReason ? `<div class="text-sm">Reason: ${esc(e.leftOutReason.reason)} ${whoBadge(e.leftOutReason.who)}</div>${actPanel(`exp-${e.experienceId}`, e.org, e.section)}` : ""}`;
  const bullets = e.bullets.length
    ? `<div class="font-serif text-sm space-y-1">${e.bullets
        .map((b, i) => `<div class="bullet p-1 rounded cursor-pointer hover:bg-base-200" data-lavish-action data-ws="${e.workstreams.filter((w) => w.bullets.includes(i)).map((w) => w.id).join(" ")}">• ${esc(b.text)} ${needTags(b.facts.flatMap((f) => d.facts[f]?.needs ?? []))}${actPanel(`bullet-${e.experienceId}-${i}`, `${e.org} bullet ${i + 1}`, e.section)}</div>`)
        .join("")}</div>`
    : `<div class="text-sm opacity-70">No bullets on the page.</div>`;
  return `<section class="card bg-base-100"><div class="card-body gap-2">${head}
  <div class="grid lg:grid-cols-2 gap-3"><div><div class="text-xs font-bold opacity-60 mb-1">ON THE RESUME</div>${bullets}</div>
  <div class="space-y-2"><div class="text-xs font-bold opacity-60">WORKSTREAMS · ${e.workstreams.length}</div>${e.workstreams.map((w) => workstreamCard(w, d, e.section)).join("")}</div></div>
</div></section>`;
}

export function renderReviewPage(d: ReviewData): string {
  const tabs: [string, string, string][] = [];
  const unanswered = d.needs.filter((n) => !n.answered);
  const strip = `<div class="alert alert-warning alert-soft text-sm"><span><b>Job needs nothing on the page answers (${unanswered.length}):</b> ${unanswered.map((n) => `<span class="badge badge-sm badge-outline">${esc(n.requirement)}</span>`).join(" ") || "none"}<br><span class="opacity-70">The needs list is under review in #234; tags may change.</span></span></div>`;
  const exp = d.entries.filter((e) => e.section === "Experience");
  const stats = exp.map((e) => {
    const all = e.workstreams.flatMap((w) => w.facts);
    const used = all.filter((f) => d.facts[f]?.used).length;
    return `<div class="stat"><div class="stat-title">${esc(e.org)}</div><div class="stat-value text-2xl">${used} / ${all.length}</div><div class="stat-desc">Facts used · ${e.workstreams.filter((w) => w.status === "out").length} of ${e.workstreams.length} Workstreams out</div></div>`;
  });
  tabs.push(["overview", "Overview", `<div class="stats stats-vertical md:stats-horizontal bg-base-100 w-full">${stats.join("")}</div>${strip}
    <div class="card bg-base-100"><div class="card-body text-sm"><b>How to use this page</b><ul class="list-disc pl-5">
    <li>Each tab is one part of the Resume. In Experience, the page as printed sits on the left; every Workstream (a piece of work and its Facts) on the right. Click a bullet to light up its Workstreams.</li>
    <li>Open <b>Act on this</b> on anything: bring it in, take it out, swap, reword, never use, or comment. Set the <b>reach</b> when a comment is meant for more than that one item. <b>Add to my list</b> collects it; <b>Why?</b> asks me now.</li>
    <li>The <b>Your list</b> tab holds everything you've added. Press <b>Send my list</b> there, then <b>Send to Agent</b>.</li></ul>
    <div class="opacity-60 mt-1">Built ${esc(ist(d.builtAt))} from ${d.draft ? "the new Draft, compared with" : ""} Base Resume #${d.bases.india.id} (India) and #${d.bases.international.id} (international), approved ${esc(ist(d.bases.india.createdAt))}.</div></div></div>`]);
  tabs.push(["summary", "Summary", d.summary ? `<div class="card bg-base-100"><div class="card-body"><div class="font-serif">${esc(d.summary.text)}</div>${actPanel("summary", "Summary", "Summary")}<details class="text-sm lazy"><summary class="cursor-pointer text-xs">Its ${d.summary.facts.length} Facts</summary><ul></ul><template>${d.summary.facts.map((f) => factRow(d.facts[f], "Summary")).join("")}</template></details></div></div>` : "No Summary."]);
  tabs.push(["experience", "Experience", exp.map((e) => entryBlock(e, d)).join("")]);
  const eduRows = (m: Market) => d.education[m].map((r) => `<div><b>${esc(r.school)}</b> · ${esc(r.dates)}<br><i>${esc(r.degree)}</i></div>`).join("") + (d.educationExtra[m] ? `<div class="opacity-80">${esc(d.educationExtra[m])}</div>` : "");
  tabs.push(["education", "Education", `<div class="card bg-base-100"><div class="card-body"><div class="grid md:grid-cols-2 gap-3 font-serif text-sm">
    <div><div class="font-sans text-xs font-bold opacity-60">INDIA</div>${eduRows("india")}</div><div><div class="font-sans text-xs font-bold opacity-60">INTERNATIONAL</div>${eduRows("international")}</div></div>${actPanel("education", "Education lines", "Education")}</div></div>
    ${d.entries.filter((e) => e.section === "Education").map((e) => entryBlock(e, d)).join("")}`]);
  tabs.push(["leadership", "Leadership", d.entries.filter((e) => e.section === "Leadership & Activities").map((e) => entryBlock(e, d)).join("")]);
  tabs.push(["projects", "Projects", d.entries.filter((e) => e.section === "Projects and Papers").map((e) => entryBlock(e, d)).join("") || "None."]);
  tabs.push(["skills", "Skills", `<div class="card bg-base-100"><div class="card-body text-sm">${d.skills.map((g) => `<div><b>${esc(g.label)}:</b> ${g.items.map(esc).join(", ")}</div>`).join("")}${actPanel("skills", "Skills lines", "Skills")}</div></div>
    <div class="card bg-base-100"><div class="card-body text-sm"><b>Left off (${d.skillsLeftOut.length})</b><ul class="list-disc pl-5">${d.skillsLeftOut.map((s, i) => `<li><b>${esc(s.name)}</b>: ${esc(s.reason)} ${whoBadge(s.who)}${actPanel(`skill-out-${i}`, s.name, "Skills")}</li>`).join("")}</ul></div></div>`]);
  tabs.push(["list", "Your list (0)", `<div class="card bg-base-100"><div class="card-body"><ol id="tray" class="list-decimal pl-5 text-sm"></ol>
    <div class="flex gap-2"><button type="button" id="send" class="btn btn-primary btn-sm">Send my list</button><span id="sent" class="text-sm opacity-70"></span></div></div></div>`]);

  return `<!doctype html>
<html lang="en" data-theme="emerald" data-lavish-annotate="on">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Resume review</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/daisyui.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/daisyui@5.5.19/themes.css">
<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4.2.4/dist/index.global.js"></script>
<style>html{font-size:90%}*,*::before,*::after{box-sizing:border-box}.panel{display:none}.panel.active{display:block}.ws.lit{outline:3px solid var(--color-primary)}.bullet.lit{background:var(--color-base-200)}</style>
</head>
<body class="bg-base-200 text-base-content"><main class="mx-auto max-w-5xl p-4 lg:p-8 space-y-4">
<h1 class="text-2xl font-bold">Resume review</h1>
<div role="tablist" class="tabs tabs-box bg-base-100">${tabs.map(([id, name], i) => `<button role="tab" class="tab${i ? "" : " tab-active"}" data-tab="${id}">${esc(name)}</button>`).join("")}</div>
${tabs.map(([id, , body], i) => `<section id="${id}" class="panel space-y-4${i ? "" : " active"}">${body}</section>`).join("\n")}
</main>
<script>
const list = [];
// Fact lists stay inert in a <template> until opened: the page draws fast.
document.querySelectorAll('details.lazy').forEach(d => d.addEventListener('toggle', () => {
  const t = d.querySelector(':scope > template');
  if (d.open && t) { d.querySelector(':scope > ul').append(t.content.cloneNode(true)); t.remove(); }
}));
const tabsEls = document.querySelectorAll('[data-tab]');
tabsEls.forEach(t => t.addEventListener('click', () => {
  tabsEls.forEach(x => x.classList.toggle('tab-active', x === t));
  document.querySelectorAll('.panel').forEach(p => p.classList.toggle('active', p.id === t.dataset.tab));
}));
document.querySelectorAll('.bullet').forEach(b => b.addEventListener('click', (ev) => {
  if (ev.target.closest('details')) return;
  const ids = (b.dataset.ws || '').split(' ').filter(Boolean);
  document.querySelectorAll('.ws, .bullet').forEach(x => x.classList.remove('lit'));
  b.classList.add('lit');
  ids.forEach(id => document.querySelectorAll('.ws[data-ws="' + id + '"]').forEach(w => w.classList.add('lit')));
  const first = ids.length && document.querySelector('.ws[data-ws="' + ids[0] + '"]');
  if (first) first.scrollIntoView({ behavior: 'smooth', block: 'center' });
}));
function render() {
  document.getElementById('tray').innerHTML = list.map((c, i) => '<li>' + [c.action, c.label, c.kind !== 'note' ? c.kind : '', 'reach: ' + c.reach, c.note].filter(Boolean).map(s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')).join(' · ') + ' <button type="button" class="btn btn-ghost btn-xs" data-drop="' + i + '">remove</button></li>').join('');
  document.querySelector('[data-tab="list"]').textContent = 'Your list (' + list.length + ')';
}
document.addEventListener('click', (ev) => {
  const drop = ev.target.closest('[data-drop]');
  if (drop) { list.splice(Number(drop.dataset.drop), 1); render(); return; }
  const panel = ev.target.closest('details.act');
  if (!panel) return;
  const pick = () => ({
    id: panel.dataset.item, label: panel.dataset.label, section: panel.dataset.section,
    action: (panel.querySelector('input[type=radio]:checked') || {}).value || 'Comment',
    note: panel.querySelector('textarea').value.trim(),
    kind: panel.querySelector('.kind').value, reach: panel.querySelector('.reach').value,
  });
  if (ev.target.closest('.add')) {
    list.push(pick()); render();
    panel.querySelector('textarea').value = ''; panel.open = false;
  } else if (ev.target.closest('.why') && window.lavish) {
    const c = pick();
    window.lavish.queuePrompt('Why is "' + c.label + '" (' + c.section + ') in or out? Give the full reasoning: the job needs it answers, what it beat, which rule applied.', { tag: 'why', text: 'Why? ' + c.label, element: panel, data: { item: c.id } });
    window.lavish.sendQueuedPrompts && window.lavish.sendQueuedPrompts();
  }
});
document.getElementById('send').addEventListener('click', () => {
  if (!list.length) return;
  if (window.lavish) window.lavish.queuePrompt('Act on every item in my review list and report each ID: apply its action at its reach, and route each idea, pain point and critique.', { tag: 'tracked-batch', text: 'Review list: ' + list.length + ' items', queueKey: 'review-list', data: { items: list } });
  document.getElementById('sent').textContent = 'Queued ' + list.length + ' items: now press Send to Agent.';
});
</script></body></html>`;
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const i = args.indexOf(name);
    return i >= 0 ? args.splice(i, 2)[1] : undefined;
  };
  const india = flag("--india");
  const international = flag("--international");
  if ((india == null) !== (international == null)) throw new Error("a Draft review needs both --india and --international");
  const out = args[0] ?? join(import.meta.dir, "..", "..", ".lavish", "resume-review.html");
  const portfolio = openDb(PORTFOLIO_DB, { readonly: true });
  const nav = openDb(NAVIGATOR_DB, { readonly: true });
  const drafts = india && international ? { india: JSON.parse(readFileSync(india, "utf8")), international: JSON.parse(readFileSync(international, "utf8")) } : undefined;
  const data = reviewData(portfolio, nav, undefined, drafts);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, renderReviewPage(data));
  console.log(out);
}
