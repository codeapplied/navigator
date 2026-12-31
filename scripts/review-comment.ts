// The PR review comment (#535): built from the checker's report (yaarjoy-navi-pr-check, #1382), checked before posting,
// and the decision stamp once settled. The job seeker reads one line or one question; code details sit
// in a fold for Claude. A bug is Claude's to fix; only a choice (what the job seeker gets, pays or
// risks) asks them, as a choice (way A, rule each:N, one box per answer). The first layout, with a
// diagram, a table and fix/keep boxes for every bug, failed the job seeker's 5-second test ("i opened
// and i didnt understand anything", 2026-10-21): docs/research/pr-review-reporting.md.
//
// Every comment and stamp ends with one marker line naming the commit it covers (#1339), so ship land can refuse a
// review of an older head, and gh-app can read it (#1345):
//   <!-- review pr=<n> head=<40-hex sha> [base=<40-hex sha> ]tier=<light|opus-light|opus> hold=<n,n|none> -->   the review;
//                                       hold = the findings that hold the merge; base, on a fix review: the earlier
//                                       reviewed head it starts from; tier = the review it ran (#1397), never lighter
//                                       than review-model.ts's verdict for the PR, which ship land passes to gate
//   <!-- review-stamp pr=<n> head=<40-hex sha> settles=<n:verb,...> -->  a decision stamp; verb fixed|kept|chose; head =
//                                                                       the PR head it was posted on
// Only the last line of a comment is read as a marker, so a marker quoted in a finding's diff never counts.
//
// Run: bun scripts/review-comment.ts build <pr> --head <sha> --tier <light|opus-light|opus> [--base <earlier reviewed head>] [--repo <the PR's checkout>] --what "<what the PR does>" < report.md
//      bun scripts/review-comment.ts check < comment.md            (exit 1 and the missing parts)
//      bun scripts/review-comment.ts stamp <pr> --head <sha> "<n> fixed <commit>" "<n> kept <reason>" "<n> chose <option>" ...
//      bun scripts/review-comment.ts gate <pr> <head> <tier> < bodies.json  (tier: review-model.ts's verdict word; the
//                                       reviewer's comment bodies, oldest first, as a JSON array; exit 0 and one line,
//                                       or 1 and why)
//      build first checks the typed tier against this chat's saved reviewer runs whose brief opens with
//      'review: PR #<pr> head <sha> full' (or 'base <sha>', the same as --base) (#1407, #1410, scripts/review/runs.ts):
//      no run found, an unreadable one, a missing agent, a lighter model or a checker older than its finders exits 2,
//      and the runs it used go to stderr. The session's runs are found from CLAUDE_CODE_SESSION_ID and HOME.
// Post with: build into scratch/review-<pr>-comment.md, then, only once build has exited 0 (docs/agents/github.md,
//      Bodies, for why not --body-file),
//      /home/joy/.local/bin/gh-app review gh pr comment <pr> --body "$(cat scratch/review-<pr>-comment.md)"
import { readRuns, runsCheck, runsDirs } from "./review/runs";

export interface Finding {
  n: number;
  mark: "🔴" | "🟡" | "🟣";
  title: string;
  kind: "bug" | "choice";
  blocks: boolean;
  plain: string;
  why: string;
  where: string;
  checkedBy: string;
  diff: string;
  options: string;
  question?: string;
  newTo: string;
}

const MARKS = { "🔴": "fix before merge", "🟡": "minor, worth fixing", "🟣": "there before this PR" } as const;
const FIELDS = ["Mark", "Kind", "Blocks merge", "Plain words", "Why it matters", "Where", "Checked by", "Options", "New to this?"];

// Reads the reviewer's report: "### <n>. <mark> <title>" then "- <Field>: <value>" lines and a diff block.
export function parseReport(report: string): Finding[] {
  if (/^\s*review: no findings\s*$/m.test(report) && !/^###\s/m.test(report)) return [];
  const parts = report.split(/^###\s+/m).slice(1);
  const seen = new Set<number>();
  return parts.map((part) => {
    const head = part.split("\n")[0].match(/^([1-9]\d*)\.\s*(🔴|🟡|🟣)\s*(.+)$/u);
    if (!head) throw new Error(`a finding's heading must read '### <n>. <🔴|🟡|🟣> <title>': ${part.split("\n")[0]}`);
    const field = (name: string, needed = true) => {
      const m = part.match(new RegExp(`^- ${name.replace(/[?]/g, "\\?")}:[ \\t]*(.*)$`, "m"));
      if (needed && (!m || !m[1].trim())) throw new Error(`finding ${head[1]} has no '${name}'`);
      return m?.[1].trim() ?? "";
    };
    for (const f of FIELDS) field(f);
    // A repeated number would collapse two findings into one hold, so a stamp on one settled both (#1386).
    if (seen.has(Number(head[1]))) throw new Error(`finding number ${head[1]} is used twice`);
    seen.add(Number(head[1]));
    if (!field("Mark").startsWith(head[2])) throw new Error(`finding ${head[1]}'s Mark '${field("Mark")}' does not match its heading's ${head[2]}`);
    // Blocks merge is read exactly, and a 🔴 always holds the merge: anything else is a broken report, never a pass (#1386).
    // Only a bare "no" reads as no; "yes" may carry words after it, since it is the answer that holds.
    const bm = field("Blocks merge").match(/^(?:(yes)\b.*|(no)\.?)$/i);
    const blocksWord = bm ? (bm[1] ? "yes" : "no") : undefined;
    if (!blocksWord) throw new Error(`finding ${head[1]}'s Blocks merge is yes or no, not '${field("Blocks merge")}'`);
    if (head[2] === "🔴" && blocksWord === "no") throw new Error(`finding ${head[1]} is 🔴 fix before merge, so Blocks merge is yes`);
    const kind = field("Kind").toLowerCase();
    if (kind !== "bug" && kind !== "choice") throw new Error(`finding ${head[1]}'s Kind is 'bug' or 'choice', not '${kind}'`);
    const question = field("Question", kind === "choice");
    const diff = part.match(/```diff\n([\s\S]*?)\n\s*```/);
    if (!diff) throw new Error(`finding ${head[1]} has no before → after diff block`);
    return {
      n: Number(head[1]),
      mark: head[2] as Finding["mark"],
      title: head[3].trim(),
      kind,
      blocks: blocksWord === "yes",
      plain: field("Plain words"),
      why: field("Why it matters"),
      where: field("Where"),
      checkedBy: field("Checked by"),
      diff: diff[1].split("\n").map((l) => l.replace(/^\s{2}/, "")).join("\n"),
      options: field("Options"),
      question: question || undefined,
      newTo: field("New to this?"),
    };
  });
}

// A choice's options: "A. <text> (recommended) · B. <text>" → [{ text, pick }].
export function optionsOf(f: Finding): { text: string; pick: boolean }[] {
  const opts = f.options.split(/\s+·\s+(?=[A-Z]\.\s)/).map((o) => o.replace(/^[A-Z]\.\s*/, "").trim());
  return opts.map((o) => ({ text: o.replace(/\s*\(recommended\)/i, "").trim(), pick: /\(recommended\)/i.test(o) }));
}

// A line-drawn box at most 40 characters wide, so a phone shows it unwrapped; long lines wrap.
export function box(lines: string[], kind: "solid" | "double"): string {
  const W = 36;
  const wrapped = lines.flatMap((l) => {
    const out: string[] = [];
    let rest = l;
    while (rest.length > W) {
      const cut = rest.lastIndexOf(" ", W) > 0 ? rest.lastIndexOf(" ", W) : W;
      out.push(rest.slice(0, cut));
      rest = "  " + rest.slice(cut).trimStart();
    }
    return [...out, rest];
  });
  const w = Math.max(...wrapped.map((l) => l.length));
  const [tl, tr, bl, br, h, v] = kind === "solid" ? ["┌", "┐", "└", "┘", "─", "│"] : ["╔", "╗", "╚", "╝", "═", "║"];
  return ["```", tl + h.repeat(w + 2) + tr, ...wrapped.map((l) => `${v} ${l.padEnd(w)} ${v}`), bl + h.repeat(w + 2) + br, "```"].join("\n");
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function details(what: string, findings: Finding[]): string {
  const out = ["<details><summary>Details (for Claude)</summary>", "", `**What this PR does:** ${what}`, ""];
  for (const f of findings) {
    out.push(
      `### ${f.n}. ${f.mark} ${f.title}`,
      `${f.mark} ${MARKS[f.mark]} · ${f.kind} · ${f.blocks ? "blocks the merge" : "does not block the merge"}`,
      "",
      `**Plain words:** ${f.plain}`,
      "",
      `**Why it matters:** ${f.why}`,
      "",
      `**Where:** \`${f.where}\` · **Checked by:** ${f.checkedBy}`,
      "",
      "```diff",
      f.diff,
      "```",
      "",
      `**Options:** ${f.options}`,
      "",
      `**New to this?** ${f.newTo}`,
      "",
    );
  }
  out.push("</details>");
  return out.join("\n");
}

const SHA = /^[0-9a-f]{40}$/;
const sha = (head: string) => {
  if (!SHA.test(head)) throw new Error(`--head is the PR's 40-character head commit, not '${head}'`);
  return head;
};
const list = (ns: number[]) => (ns.length ? [...new Set(ns)].sort((a, b) => a - b).join(",") : "none");

// The findings that hold the merge until a stamp settles them: every blocking bug and every choice.
export const holds = (findings: Finding[]) => findings.filter((f) => f.blocks || f.kind === "choice").map((f) => f.n);

// The review tiers a comment can name, lightest first (review-model.ts; skip: runs no review, so it names none).
// light and opus-light are #1429's (Q-1429-3 "B"); spec and sonnet are no longer picked, but older reviews still read.
// The order is Claude's how-pick (#1429): a review passes for any tier at or below its own, so a full sonnet review
// (two finders and a checker) covers light, and opus-light (two finders on Opus) covers both.
export const TIERS = ["spec", "light", "sonnet", "opus-light", "opus"] as const;
export type Tier = (typeof TIERS)[number];
const tierOf = (t: string | undefined): Tier => {
  if (!TIERS.includes(t as Tier)) throw new Error(`the tier is review-model.ts's verdict word, ${TIERS.join(", ")}, not '${t ?? ""}'`);
  return t as Tier;
};

// base, on a fix review only: the reviewed head it starts from, so it read just the commits base..head (#1339 D1).
// tier: the review that ran (#1397), so ship land can refuse one lighter than the PR's files need.
export function reviewMarker(pr: number, head: string, tier: Tier, hold: number[], base?: string): string {
  return `<!-- review pr=${pr} head=${sha(head)} ${base ? `base=${sha(base)} ` : ""}tier=${tierOf(tier)} hold=${list(hold)} -->`;
}

export function build(pr: number, what: string, findings: Finding[], date: string, head: string, tier: Tier, base?: string): string {
  const sub = `<sub>PR #${pr} · checked by codeapplied-reviewer · ${date} IST</sub>`;
  if (base && base === head) throw new Error("a fix review's --base is an earlier reviewed head, not the head itself");
  const end = reviewMarker(pr, head, tier, holds(findings), base);
  const bugs = findings.filter((f) => f.kind === "bug");
  const choices = findings.filter((f) => f.kind === "choice");
  const fixing = bugs.length ? `found ${plural(bugs.length, "mistake", "mistakes")} in the code; Claude is fixing ${bugs.length === 1 ? "it" : "them"}.` : "";
  if (!findings.length) return [`✅ **Review: all clear.** Nothing for you to decide.`, "", sub, "", end].join("\n");
  if (!choices.length) {
    return [`✅ **Review: ${fixing}** Nothing for you to decide.`, "", sub, "", details(what, findings), "", end].join("\n");
  }
  const out = [
    `<!-- choice id=review-${pr} way=A rule=each:${choices.length} -->`,
    "> [!IMPORTANT]",
    `> @codeapplied **${plural(choices.length, "question", "questions")} for you** about PR #${pr}. Tick one box per question, or answer in chat.`,
  ];
  choices.forEach((f, i) => {
    out.push(">", `> **${i + 1}. ${f.question}**`);
    for (const o of optionsOf(f)) out.push(`> - [ ] ${i + 1} · ${o.text}${o.pick ? " 🟩" : ""}`);
  });
  if (bugs.length) out.push("", `Also: ${fixing}`);
  out.push("", sub, "", details(what, findings), "", end);
  return out.join("\n");
}

// The marker on a comment's last line, or null. Anything above the last line is never read as one. A review line from
// before #1397 has no tier: it still reads as a review, so the gate can say why it no longer counts.
export type Marker =
  | { kind: "review"; pr: number; head: string; base?: string; tier?: Tier; hold: number[] }
  | { kind: "stamp"; pr: number; head: string; settles: { n: number; verb: Verb }[] };
export type Verb = "fixed" | "kept" | "chose";
const nums = (s: string) => (s === "none" ? [] : s.split(",").map(Number));
export function markerOf(body: string): Marker | null {
  const last = body.replace(/\r\n/g, "\n").trimEnd().split("\n").pop() ?? "";
  let m = last.match(/^<!-- review pr=(\d+) head=([0-9a-f]{40}) (?:base=([0-9a-f]{40}) )?(?:tier=(spec|light|sonnet|opus-light|opus) )?hold=(none|[1-9]\d*(?:,[1-9]\d*)*) -->$/);
  if (m) return { kind: "review", pr: Number(m[1]), head: m[2], ...(m[3] && { base: m[3] }), ...(m[4] && { tier: m[4] as Tier }), hold: nums(m[5]) };
  m = last.match(/^<!-- review-stamp pr=(\d+) head=([0-9a-f]{40}) settles=([1-9]\d*:(?:fixed|kept|chose)(?:,[1-9]\d*:(?:fixed|kept|chose))*) -->$/);
  if (m) return { kind: "stamp", pr: Number(m[1]), head: m[2], settles: m[3].split(",").map((x) => ({ n: Number(x.split(":")[0]), verb: x.split(":")[1] as Verb })) };
  return null;
}

// Each finding heading in a built comment with the status line under it (null when that line is missing or broken).
function headingsOf(comment: string) {
  return [...comment.matchAll(/^### (\d+)\. (🔴|🟡|🟣) .*(?:\n(.*))?$/gmu)].map((m) => {
    const st = (m[3] ?? "").match(/^(🔴|🟡|🟣) [^·\n]+ · (bug|choice) · (blocks|does not block) the merge$/u);
    return { raw: m[1], n: Number(m[1]), mark: m[2], status: st ? { mark: st[1], kind: st[2], blocks: st[3] === "blocks" } : null };
  });
}
// The findings a built comment says hold the merge: every blocking bug and every choice.
function holdsInComment(comment: string): number[] {
  return headingsOf(comment).filter((h) => h.status && (h.status.kind === "choice" || h.status.blocks)).map((h) => h.n);
}

// The parts every review comment must hold; returns what is missing.
export function check(comment: string): string[] {
  const missing: string[] = [];
  const sub = comment.match(/<sub>PR #(\d+) · checked by codeapplied-reviewer · .+ IST<\/sub>/);
  if (!sub) missing.push("the 'PR #<n> · checked by' line");
  // The reviewed commit (#1339): the last line, for this PR, holding exactly the findings the fold says hold the merge.
  const end = markerOf(comment);
  if (end?.kind !== "review") missing.push("the '<!-- review pr=<n> head=<sha> tier=<tier> hold=<n,n|none> -->' line last");
  else {
    if (!end.tier) missing.push(`tier=<${TIERS.join("|")}> on the review line`);
    if (sub && end.pr !== Number(sub[1])) missing.push(`the review line's pr=${end.pr} matching PR #${sub[1]}`);
    const want = list(holdsInComment(comment));
    if (list(end.hold) !== want) missing.push(`hold=${want} on the review line (it says ${list(end.hold)})`);
  }
  const marker = comment.match(/<!-- choice id=review-\d+ way=A rule=each:(\d+) -->/);
  const ticks = comment.split("\n").filter((l) => /^> - \[ \] \d+ · /.test(l));
  const findings = [...comment.matchAll(/^### (\d+)\. (🔴|🟡|🟣) /gmu)].length;
  if (/^✅ \*\*Review: all clear\.\*\*/.test(comment)) {
    if (marker || ticks.length || findings) missing.push("nothing but the all-clear line on a review with no findings");
    return missing;
  }
  if (!findings) missing.push("at least one '### <n>. <mark>' finding");
  const heads = headingsOf(comment);
  if (heads.some((h) => !/^[1-9]\d*$/.test(h.raw))) missing.push("finding numbers with no leading zero");
  if (new Set(heads.map((h) => h.n)).size !== heads.length) missing.push("each finding number once");
  for (const h of heads) {
    if (!h.status) missing.push(`a status line under finding ${h.raw}`);
    else if (h.status.mark !== h.mark) missing.push(`finding ${h.raw}'s status line with its heading's mark ${h.mark}`);
    else if (h.mark === "🔴" && !h.status.blocks) missing.push("every 🔴 finding blocking the merge");
  }
  if (!comment.includes("<details><summary>Details (for Claude)</summary>")) missing.push("the 'Details (for Claude)' fold");
  for (const part of ["**Plain words:**", "**Where:**", "```diff", "**New to this?**"]) {
    const n = comment.split(part).length - 1;
    if (n !== findings) missing.push(`'${part}' once per finding (${n} of ${findings})`);
  }
  if (!marker) {
    if (!/^✅ \*\*Review: found \d+ mistakes? in the code; Claude is fixing (it|them)\.\*\* Nothing for you to decide\./.test(comment))
      missing.push("the '✅ Review: found <n> mistakes … Nothing for you to decide' line");
    if (ticks.length) missing.push("no tick boxes without a choice marker");
    return missing;
  }
  if (comment.split("\n")[0] !== marker[0]) missing.push("the choice marker on the first line");
  if (!/> \[!IMPORTANT\]\n> @codeapplied \*\*\d+ questions? for you\*\*/.test(comment)) missing.push("the 🟪 IMPORTANT box tagging @codeapplied");
  const n = Number(marker[1]);
  for (let q = 1; q <= n; q++) {
    const mine = ticks.filter((l) => l.startsWith(`> - [ ] ${q} · `));
    if (mine.length < 2) missing.push(`at least 2 options for question ${q}`);
    if (mine.filter((l) => l.endsWith(" 🟩")).length !== 1) missing.push(`one 🟩 pick for question ${q}`);
  }
  if (ticks.some((l) => Number(l.match(/^> - \[ \] (\d+)/)![1]) > n)) missing.push(`no boxes beyond question ${n}`);
  return missing;
}

// The decision stamp: a double box (settled decisions), one line per finding, long reasons wrapped.
// The head is the PR's head commit once the fixes are pushed: the stamp settles the review for that commit (#1339).
export function stamp(pr: number, decisions: string[], date: string, head: string): string {
  const settled: string[] = [];
  const lines = decisions.map((d) => {
    const m = d.match(/^(\d+) (fixed|kept|chose) (.+)$/);
    if (!m) throw new Error(`a decision reads '<n> fixed <commit>', '<n> kept <reason>' or '<n> chose <option>': ${d}`);
    if (!/^[1-9]\d*$/.test(m[1])) throw new Error(`a finding number has no leading zero: ${d}`);
    settled.push(`${m[1]}:${m[2]}`);
    return m[2] === "fixed" ? `${m[1]} fixed in ${m[3]}` : m[2] === "kept" ? `${m[1]} kept: ${m[3]}` : `${m[1]} chose: ${m[3]}`;
  });
  if (!settled.length) throw new Error("a stamp settles at least one finding");
  return [`**Decision on PR #${pr}** · ${date} IST`, "", box([`PR #${pr} decided`, ...lines], "double"), "",
    `<!-- review-stamp pr=${pr} head=${sha(head)} settles=${[...new Set(settled)].sort((a, b) => parseInt(a) - parseInt(b)).join(",")} -->`].join("\n");
}

// ship land's review gate (#1339, #1386; the job seeker's pick, 2026-12-28: "yes, C with the cap", #1339 D1). The newest
// review of this PR must cover the PR's head. A full review read the whole PR; a fix review (base=) read only the
// commits from an earlier reviewed head to its own, and stands on that earlier review, link by link back to a full one
// (GitHub's "approval of the most recent reviewable push"). Each review's held findings need a later stamp: on the
// newest review, `kept` or `chose` on its own head (a `fixed` is a new commit, so it needs a fix review of its own);
// on an earlier link, `fixed` counts too, since the next fix review read the fix. Bodies are the reviewer account's,
// oldest first. ok carries the links (base, head) the caller must prove: each base inside its head's history.
// tier is the review the PR's files need, review-model.ts's verdict word (#1397; the tiers carry the job seeker's pick on
// Q-1392-1). Every review must have run that tier or a heavier one (#1397's Done-when); that this covers each fix review
// in the chain, not only the full one, and that a line with no tier counts for none, are Claude's how-picks for #1397.
// The tier a fix review needs (#1425 D9, the job seeker's Q13 "yes": "the light reviewer on the new commits only").
// On a protected PR the light reviewer is opus-light, never /code-review on Sonnet: Claude's how-pick for #1429, which
// changes #1397's how-pick that every link runs the PR's tier. Every other tier's fix review runs that tier.
export const fixTier = (t: Tier): Tier => (t === "opus" ? "opus-light" : t);
type Review = Extract<Marker, { kind: "review" }>;
export type Gate = { ok: true; links: [string, string][]; note: string } | { ok: false; why: string };
export function gate(pr: number, head: string, tier: Tier, bodies: string[]): Gate {
  tierOf(tier); // a word the gate does not know stops it
  const short = (x: string) => x.slice(0, 7);
  const marks = bodies.map(markerOf).map((m, i) => ({ m, i })).filter((x): x is { m: Marker; i: number } => !!x.m && x.m.pr === pr);
  const reviews = marks.filter((x) => x.m.kind === "review") as { m: Review; i: number }[];
  if (!reviews.length) return { ok: false, why: `PR #${pr} has no review comment bound to a commit (its last line '<!-- review pr=${pr} head=<sha> ... -->')` };
  let cur = reviews[reviews.length - 1];
  if (cur.m.head !== head)
    return { ok: false, why: `the review covers ${short(cur.m.head)}, but PR #${pr}'s head is ${short(head)}: the commits after it need a review (a fix review: review-comment.ts build --base ${cur.m.head})` };
  // Each review is answered only by the stamps posted after it and before the next review in the chain (#1386 row 13).
  // On the newest review, kept or chose on its own head settle. On an earlier link, any verb settles on the head of the
  // fix review that read the fix (row 14), and kept or chose on the link's own head.
  const links: [string, string][] = [];
  let next: { m: Review; i: number } | null = null;
  for (;;) {
    const r = cur.m;
    if (!r.tier)
      return { ok: false, why: `the review at ${short(r.head)} names no tier (its line is from before #1397), so it can't show it ran the ${tier} review this PR needs: run a full ${tier} review of the head` };
    // A fix review (base=) may run the tier's fix shape, the light reviewer on the new commits only (#1425 D9); the
    // full review the chain stands on must run the tier itself.
    const want = r.base ? fixTier(tier) : tier;
    if (TIERS.indexOf(r.tier) < TIERS.indexOf(want))
      return { ok: false, why: `the ${next ? "earlier " : ""}${r.base ? "fix " : ""}review at ${short(r.head)} ran the ${r.tier} tier, but PR #${pr}'s files need ${want}${r.base ? ` on a fix review (${tier} on the full one)` : ""}: run a full ${tier} review of the head` };
    const end = next ? next.i : Infinity;
    const later = next?.m.head;
    const stamps = marks.filter((x) => x.m.kind === "stamp" && x.i > cur.i && x.i < end).map((x) => x.m as Extract<Marker, { kind: "stamp" }>);
    const settled = new Set(stamps.flatMap((st) => st.settles.filter((x) => st.head === later || (st.head === r.head && x.verb !== "fixed")).map((x) => x.n)));
    const open = r.hold.filter((n) => !settled.has(n));
    if (open.length) {
      const how = next ? `stamp it with --head ${short(later!)} before that fix review, or review again` : "fix it and run a fix review, or stamp it kept or chose";
      return { ok: false, why: `finding${open.length > 1 ? "s" : ""} ${open.join(", ")} of the review at ${short(r.head)} hold${open.length > 1 ? "" : "s"} the merge with no decision stamp: ${how}` };
    }
    if (!r.base) break;
    // A fix review starts from the review right before it, so none in between is skipped with its held findings (row 15).
    const prev = reviews[reviews.indexOf(cur) - 1];
    if (!prev || prev.m.head !== r.base)
      return { ok: false, why: `the fix review at ${short(r.head)} starts from ${short(r.base)}, but the review right before it ${prev ? `covers ${short(prev.m.head)}` : "does not exist"}: a fix review starts from the last review` };
    links.push([r.base, r.head]);
    next = cur;
    cur = prev;
  }
  const note = links.length ? `reviewed at ${short(head)} (fix reviews back to the full one at ${short(cur.m.head)})` : `reviewed by codeapplied-reviewer at ${short(head)}`;
  return { ok: true, links, note };
}

// The merge base of origin/main and a head, read in a checkout; stops loudly when git can't give one.
export function mergeBase(head: string, dir: string): string {
  const mb = Bun.spawnSync(["git", "-C", dir, "merge-base", "origin/main", sha(head)]);
  const out = mb.stdout.toString().trim();
  if (mb.exitCode !== 0 || !SHA.test(out)) throw new Error(`can't read the merge base of origin/main and ${head} in ${dir}: ${mb.stderr.toString().trim() || out}`);
  return out;
}

const istDate = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const opt = (args: string[], name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

if (import.meta.main) {
  const [cmd, ...args] = Bun.argv.slice(2);
  try {
    if (cmd === "build") {
      const pr = Number(args[0]);
      const what = opt(args, "--what");
      const head = opt(args, "--head");
      const tier = opt(args, "--tier");
      if (!pr || !what || !head || !tier) throw new Error("build <pr> --head <sha> --tier <light|opus-light|opus> --what \"...\" < report.md");
      const comment = build(pr, what, parseReport(await Bun.stdin.text()), istDate(), head, tierOf(tier), opt(args, "--base"));
      const missing = check(comment);
      if (missing.length) throw new Error(`the built comment misses: ${missing.join("; ")}`);
      // The typed tier, checked against the reviewer runs Claude Code saved for this PR and head (#1407).
      const skipped: string[] = [];
      // A full light review's /code-review read the range from the PR's merge base (#1429), read by git in the PR's own
      // checkout: --repo, default this folder (a claude-config PR: its ~/claude-wt worktree, review of PR #1440, finding 1).
      const start = tier === "light" && !opt(args, "--base") ? mergeBase(head, opt(args, "--repo") ?? ".") : undefined;
      const runs = runsCheck(runsDirs().flatMap((d) => readRuns(d, skipped, pr)), pr, head, tierOf(tier), opt(args, "--base"), start);
      const skips = skipped.length ? `; skipped: ${skipped.join("; ")}` : "";
      if (!runs.ok) throw new Error(runs.why + skips);
      console.error(runs.note + skips);
      console.log(comment);
    } else if (cmd === "check") {
      const missing = check(await Bun.stdin.text());
      if (missing.length) {
        console.error(`review comment misses:\n- ${missing.join("\n- ")}`);
        process.exit(1);
      }
      console.log("review comment: every part present");
    } else if (cmd === "stamp") {
      const head = opt(args, "--head");
      if (!Number(args[0]) || !head) throw new Error("stamp <pr> --head <sha> \"<n> fixed <commit>\" ...");
      const at = args.indexOf("--head");
      const decisions = args.filter((_, i) => i > 0 && i !== at && i !== at + 1);
      console.log(stamp(Number(args[0]), decisions, istDate(), head));
    } else if (cmd === "gate") {
      const pr = Number(args[0]);
      if (!pr || !SHA.test(args[1] ?? "")) throw new Error("gate <pr> <40-character head> <light|opus-light|opus> < bodies.json");
      const tier = tierOf(args[2]);
      const bodies = JSON.parse(await Bun.stdin.text());
      if (!Array.isArray(bodies) || bodies.some((b) => typeof b !== "string")) throw new Error("gate reads a JSON array of comment bodies");
      const g = gate(pr, args[1], tier, bodies);
      if (!g.ok) {
        console.log(g.why);
        process.exit(1);
      }
      console.log(g.links.length ? `links ${g.links.map(([b, h]) => `${b}:${h}`).join(",")} ${g.note}` : `ok ${g.note}`);
    } else {
      throw new Error("allowed: build, check, stamp, gate");
    }
  } catch (e) {
    console.error(`review-comment: ${(e as Error).message}`);
    process.exit(2);
  }
}
