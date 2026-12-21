// The Resume check on a market batch card (#714): each line a market-sample
// posting asks for, sorted into On your Resume / Silently ignored (in the
// Portfolio, not on the Resume) / Missing (in neither), with the Resume line or
// the Portfolio Facts behind it and why each Fact stayed off. Reads the current
// international Base Resume (its Selection JSON beside the PDF, and its Sent
// Document record) so a new Base Resume is checked without a code change, except
// ON_RESUME below, whose lines a test holds to the current Resume's text.
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { currentBase } from "./log";

// What the Resume shows per need code (2 = shown, 1 = only hinted), with a
// fragment of the Resume line that shows it, copied verbatim. A code absent
// here isn't shown. market-check.test.ts fails when a fragment leaves the Resume.
export const ON_RESUME: Record<string, [1 | 2, string]> = {
  "crm-admin": [1, "Administration, data model, deduplication and data hygiene"],
  enrichment: [2, "3-stage lookup (data enrichment) that chains four data tools to find who to call at 7,670 Toronto construction projects. It found 634 contacts and 309 leads, 98 of them with a named person"],
  outbound: [1, "Outbound personalization"],
  "lead-qualification": [2, "Sorted incoming leads (lead scoring) into hot, warm and cold by fit and BANT, meaning budget, authority, need and timing, with a fast reply expected for the hot ones"],
  "gtm-automation": [2, "Connected an AI agent to the CRM (Pipedrive) and Microsoft Teams"],
  "python-sql-apis": [1, "SQL (warehouses like Snowflake, BigQuery)"],
  "funnel-analysis": [1, "22 of which booked a meeting"],
  "marketplace-growth": [2, "published 10+ listings whose search position was judged to have improved"],
  "top-school": [2, "institute ranked #1 in India"],
  "reporting-bi": [1, "Dashboarding"],
  "financial-modelling": [1, "Worked out the lowest Amazon price that still covers all costs, for each of 4 pack sizes (INR 140.56 to 390.11)"],
  "ai-fluency": [1, "Claude Code"],
  "customer-communication": [1, "Generated 2 orders as one of two interns by taking a live demo of biodegradable products"],
  "sales-experience": [1, "a live demo of biodegradable products (ones that break down naturally) to 150 local companies"],
};

// Confirmed Portfolio Facts that back each code, hand-matched (#710 batch 1).
// The check offers only those the Resume doesn't cite.
export const PORTFOLIO: Record<string, number[]> = {
  "gtm-automation": [247, 13, 19, 240, 282], enrichment: [315, 322, 325, 251], "crm-admin": [9, 18, 258, 348],
  "python-sql-apis": [15, 39, 339, 273], "reliable-systems": [15, 13, 275], "build-vs-buy": [14, 41, 283],
  outbound: [253, 256, 286, 297], "lead-qualification": [259, 357, 358], "phone-field": [115, 116], "partner-accounts": [328, 341, 342, 332],
  "reporting-bi": [285, 302, 336], "funnel-analysis": [235, 250, 287], experiments: [251, 14, 50], "financial-modelling": [46, 59, 53],
  "strategy-projects": [327, 14, 57], "exec-decks": [302, 327, 368], "customer-communication": [368, 341, 333], "cross-team": [300, 341, 334, 343],
  "process-sops": [320, 322, 348, 21], enablement: [320, 322, 259], "contracts-billing": [343, 340], "product-judgment": [55, 58],
  ownership: [260, 362, 363, 366], "learn-fast": [8, 247, 325], "ai-fluency": [371, 37, 38, 282], "startup-pace": [3, 329],
  "sales-experience": [103, 109, 110], industry: [106, 11, 289], "marketplace-growth": [92, 62, 66],
};

const TOOLS = ["salesforce", "hubspot", "apollo", "clay", "zoominfo", "lusha", "sales navigator", "salesloft", "outreach.io", "gong", "n8n", "zapier", "make.com", "python", "sql", "excel", "google sheets", "tableau", "power bi", "looker", "alteryx", "bigquery", "ga4", "shopify", "meta ads", "google ads", "slack", "notion", "asana", "powerpoint", "typescript", "webhooks", "playwright", "instantly", "heyreach", "smartlead", "lemlist", "whatsapp", "claude", "gpt", "pipedrive", "rocketreach", "hunter"];

export type Status = "resume" | "silent" | "missing";
export type Check = { status: Status; evidence: string; facts: number[]; tools: { name: string; where: "resume" | "portfolio" | "none" }[] };

// The Resume's printed lines and the Fact ids it cites, from its Selection JSON.
export function resumeContent(selection: { sections: unknown }): { text: string; cited: Set<number> } {
  const lines: string[] = [];
  const cited = new Set<number>();
  const walk = (o: any): void => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== "object") return;
    if (typeof o.text === "string") lines.push(o.text);
    if (typeof o.degreeField === "string") lines.push(o.degreeField); // the Education gloss is a printed line too (the Summary no longer carries the schools, #1187)
    if (Array.isArray(o.facts)) o.facts.forEach((f: number) => cited.add(f));
    if (Array.isArray(o.items)) o.items.forEach((i: unknown) => typeof i === "string" && lines.push(i));
    Object.values(o).forEach(walk);
  };
  walk(selection.sections);
  return { text: lines.join(" \n "), cited };
}

export interface CheckInputs {
  resumeText: string;
  cited: Set<number>;
  facts: Map<number, string>; // confirmed Facts: id → statement
}

export function makeCheck({ resumeText, cited, facts }: CheckInputs) {
  const resume = resumeText.toLowerCase();
  const portfolio = [...facts.values()].join(" \n ").toLowerCase();
  return (code: string, wording: string): Check => {
    const w = wording.toLowerCase();
    const tools = TOOLS.filter((t) => w.includes(t)).map((name) => ({ name, where: (resume.includes(name) ? "resume" : portfolio.includes(name) ? "portfolio" : "none") as Check["tools"][number]["where"] }));
    const anyToolOnResume = tools.length === 0 || tools.some((t) => t.where === "resume");
    const anyToolInPortfolio = tools.some((t) => t.where !== "none");
    const [level, line] = ON_RESUME[code] ?? [0, ""];
    // rank the code's Facts by words shared with the asked line, so different lines get the Facts that fit them best
    const words = new Set(w.match(/[a-z]{4,}/g) ?? []);
    const score = (id: number) => ((facts.get(id) ?? "").toLowerCase().match(/[a-z]{4,}/g) ?? []).filter((x) => words.has(x)).length;
    const pool = (PORTFOLIO[code] ?? []).filter((f) => facts.has(f) && !cited.has(f));
    const best = pool.map((id, i) => ({ id, s: score(id) * 10 + ((i + w.length) % pool.length) })).sort((a, b) => b.s - a.s).slice(0, 2).map((x) => x.id);
    if (level === 2 && anyToolOnResume) return { status: "resume", evidence: line, facts: [], tools };
    if (tools.length && !anyToolInPortfolio) return { status: "missing", evidence: level ? `the skill is shown (${line}), but not with ${tools.map((t) => t.name).join(" or ")}` : "", facts: [], tools };
    if (best.length || (tools.length && anyToolInPortfolio)) return { status: "silent", evidence: level ? `Resume only hints: ${line}` : "", facts: best, tools };
    return { status: "missing", evidence: level ? `Resume only hints: ${line}` : "", facts: [], tools };
  };
}

// Why a Portfolio Fact is off the Resume, from the Base Resume's record (its
// review choices and Requirement list) and the Portfolio (workstream, claim
// limits, ownership).
export function makeWhyOut(base: { review_choices: { label: string; status: string; reason: string; facts: number[] }[]; requirement_map: { requirement: string; facts: number[] }[] }, pdb: Database) {
  const wsOf = new Map((pdb.query("SELECT wf.fact_id AS f, w.name AS n FROM workstream_fact wf JOIN workstream w ON w.id = wf.workstream_id").all() as { f: number; n: string }[]).map((r) => [r.f, r.n]));
  return (id: number): string[] => {
    const why: string[] = [];
    const choice = base.review_choices.find((c) => c.status === "out" && c.facts?.includes(id));
    if (choice) why.push(`left out with the whole "${choice.label}" group: ${choice.reason}`);
    const req = base.requirement_map.find((r) => r.facts.includes(id));
    if (req) why.push(`backs "${req.requirement}" in the Resume's Requirement list, but another Fact was printed for it (the pages are limited)`);
    if (!choice && !req) why.push(`no line in the Resume's Requirement list asked for it (that list had ${base.requirement_map.length} needs), so the build never pulled it in`);
    const lim = pdb.query("SELECT cl.subject, cl.must_not_say FROM builder_claim_limit cl WHERE cl.experience_id IN (SELECT experience_id FROM builder_fact_experience WHERE fact_id = ?1) OR cl.id IN (SELECT claim_limit_id FROM builder_claim_limit_fact WHERE fact_id = ?1) ORDER BY cl.id").get(id) as { subject: string; must_not_say: string } | null;
    if (lim) why.push(`claim limit "${lim.subject}": must not say ${lim.must_not_say.slice(0, 110)}`);
    const own = (pdb.query("SELECT ownership FROM fact WHERE id = ?").get(id) as { ownership: string } | null)?.ownership ?? "";
    if (own === "contributed" || own === "collaborated") why.push(`shared work (${own}): it can't use words like "led" or "owned"`);
    const ws = wsOf.get(id);
    if (ws) why.unshift(`from your "${ws}" work`);
    return why;
  };
}

// Everything a batch page needs to check lines against the current
// international Base Resume. repoRoot holds data/resumes/current/.
export function loadResumeCheck(ndb: Database, pdb: Database, repoRoot: string) {
  const base = currentBase(ndb, "international");
  const selection = JSON.parse(readFileSync(join(repoRoot, base.path.replace(/\.pdf$/, ".json")), "utf8"));
  const { text, cited } = resumeContent(selection);
  const facts = new Map((pdb.query("SELECT id, statement FROM fact WHERE status = 'confirmed'").all() as { id: number; statement: string }[]).map((f) => [f.id, f.statement]));
  return { baseId: base.id, facts, check: makeCheck({ resumeText: text, cited, facts }), whyOut: makeWhyOut(base, pdb) };
}
