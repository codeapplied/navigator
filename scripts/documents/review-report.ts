// The Resume review report (#808): a score out of 100 with a score per part,
// the top problems ranked by how serious the rule each breaks is, and the
// Requirement list matched against the Resume. Modelled on ApplyBuddy's free
// review (read 2026-11-06); like it, a score is a guide, not a callback forecast.
//
// Built from what exists: the line verdicts are the cold reviewer's
// (`yaarjoy-navi-resume-review`, run 3 times as fresh agents, never the chat
// that wrote the Resume); the ranking is #747's fatal / costly / polish tag
// per Quality bar rule; the needs are the job-needs tally's list (#717), and
// whether a Fact backs each is the Base's Requirement map. This file only
// reads the reports, merges the runs and scores them.

// ---------- the rules ----------

export type Tag = "fatal" | "costly" | "polish";
export type Part = "achievement" | "focus" | "proof";

// #747 part 2's tags (2026-11-03), drafts until #747's choices land. A rule
// tagged two ways there takes its stricter tag here: P2 and D4 are fatal only
// past the Fact or when a qualifier is cut, which is what a flag on them says.
export const RULES: Record<string, { tag: Tag; part: Part; name: string }> = {
  U1: { tag: "costly", part: "focus", name: "2-line Summary: role, degrees, 2 things built" },
  U2: { tag: "costly", part: "focus", name: "a finished role reads as finished" },
  O1: { tag: "costly", part: "achievement", name: "every bullet says what changed" },
  O2: { tag: "polish", part: "achievement", name: "every figure named against its base" },
  O3: { tag: "polish", part: "achievement", name: "verb matches the result" },
  O4: { tag: "polish", part: "focus", name: "month and year on every date" },
  C1: { tag: "costly", part: "focus", name: "distinct evidence" },
  C2: { tag: "polish", part: "focus", name: "a direct Summary" },
  C3: { tag: "costly", part: "achievement", name: "action, scope, result" },
  C4: { tag: "polish", part: "achievement", name: "name what a number counts" },
  C5: { tag: "polish", part: "achievement", name: "cause, then what followed" },
  C6: { tag: "polish", part: "achievement", name: "technical work apart from findings" },
  C7: { tag: "costly", part: "achievement", name: "outcome verbs that show your part" },
  C8: { tag: "polish", part: "achievement", name: "action, method, result" },
  P1: { tag: "polish", part: "proof", name: "potential shown, never claimed" },
  P2: { tag: "fatal", part: "proof", name: "never past what the Facts support" },
  P3: { tag: "costly", part: "proof", name: "one potential signal per Experience" },
  P4: { tag: "polish", part: "focus", name: "every story framed; the page carries the thesis" },
  P5: { tag: "costly", part: "proof", name: "a project counts only with a public link" },
  T1: { tag: "costly", part: "focus", name: "category leads, tool named" },
  K1: { tag: "polish", part: "proof", name: "a Skills item only if a bullet shows it" },
  K2: { tag: "polish", part: "focus", name: "Skills grouped by function" },
  K3: { tag: "polish", part: "focus", name: "no two Skills labels share a word" },
  D1: { tag: "fatal", part: "proof", name: "keep truth qualifiers" },
  D2: { tag: "polish", part: "focus", name: "lists of 3+ trimmed to one" },
  D3: { tag: "costly", part: "achievement", name: "every bullet has a checkable anchor" },
  D4: { tag: "fatal", part: "proof", name: "cut a bullet, not a qualifier" },
  D5: { tag: "polish", part: "focus", name: "bullet count; no crowded bullet" },
  W1: { tag: "costly", part: "focus", name: "margins, 10 pt, blocks of 6 lines or fewer" },
  W2: { tag: "polish", part: "focus", name: "content earns its space" },
  W3: { tag: "polish", part: "focus", name: "backfill order" },
  W4: { tag: "polish", part: "focus", name: "no school-era activities" },
  W5: { tag: "polish", part: "focus", name: "report a sparse page, never pad" },
  S1: { tag: "costly", part: "proof", name: "led or elected outranks topic" },
  S2: { tag: "polish", part: "proof", name: "a named deliverable is the floor" },
  S3: { tag: "polish", part: "proof", name: "gloss what an outsider wouldn't know" },
  S4: { tag: "polish", part: "focus", name: "no age cutoff for college entries" },
  S5: { tag: "polish", part: "proof", name: "no bare trait words" },
  S6: { tag: "polish", part: "focus", name: "flag an unknown entry date" },
  E1: { tag: "polish", part: "proof", name: "India: school names only" },
  E2: { tag: "costly", part: "proof", name: "international: one official gloss" },
  E3: { tag: "polish", part: "proof", name: "own standing on its own line" },
  E4: { tag: "fatal", part: "proof", name: "official ranking bodies only" },
  B1: { tag: "costly", part: "focus", name: "one Base to every title" },
  B3: { tag: "costly", part: "focus", name: "Skills from the target families' keywords" },
};

// Points a steady flag takes off its part, by tag. A fatal flag alone drops a
// part below the 60 band: once noticed, it can end the application.
export const COST: Record<Tag, number> = { fatal: 45, costly: 12, polish: 4 };
export const TAG_ORDER: Record<Tag, number> = { fatal: 0, costly: 1, polish: 2 };

// ---------- one reviewer report ----------

export interface Flag {
  rule: string;
  line: string; // the quoted line, quotes stripped
  what: string;
}
export interface RunReport {
  sixSecond: string;
  flags: Flag[]; // Flags and Missing results (the latter as O1)
  passed: string[];
}

const ruleIdsIn = (s: string) => [...s.matchAll(/\b([A-Z]\d{1,2})\b/g)].map((m) => m[1]);
const unquote = (s: string) => s.trim().replace(/^["“]|["”]$/g, "").trim();

// The reviewer's report, as its agent file lays it out: a Six-second read
// line, then Flags (`- <rule> | <quoted line> | <what fails>`), Missing
// results (`- <quoted bullet> | <outcome>`, read as O1), Mentions (not
// counted), and a Passed line.
export function parseReport(text: string): RunReport {
  const out: RunReport = { sixSecond: "", flags: [], passed: [] };
  let section = "";
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const six = line.match(/^Six-second read:\s*(.*)$/i);
    if (six) { out.sixSecond = six[1]; continue; }
    const passed = line.match(/^Passed:\s*(.*)$/i);
    if (passed) { out.passed = ruleIdsIn(passed[1]); section = ""; continue; }
    if (/^Flags$/i.test(line)) { section = "flags"; continue; }
    if (/^Missing results/i.test(line)) { section = "missing"; continue; }
    if (/^Mentions$/i.test(line)) { section = "mentions"; continue; }
    if (!line.startsWith("- ") || /^- none$/i.test(line)) continue;
    const cells = line.slice(2).split(" | ");
    if (section === "flags" && cells.length >= 3) {
      for (const rule of ruleIdsIn(cells[0])) out.flags.push({ rule, line: unquote(cells[1]), what: cells.slice(2).join(" | ").trim() });
    } else if (section === "missing" && cells.length >= 2) {
      out.flags.push({ rule: "O1", line: unquote(cells[0]), what: cells.slice(1).join(" | ").trim() });
    }
  }
  return out;
}

// ---------- three runs merged ----------

export interface Finding {
  key: string; // rule + line, stable across rebuilds of the report
  rule: string;
  tag: Tag;
  part: Part;
  line: string;
  what: string; // the first run's wording
  holds: number; // runs that flagged this rule on this line
  runs: number;
  steady: boolean; // flagged in at least 2 of 3 runs (#747's hold-count method)
}

// Lines match when one quote holds the other, or both open the same way:
// runs quote the same bullet at different lengths, and shorten it with "...".
const norm = (s: string) => s.toLowerCase().replace(/[“”"'’]/g, "").replace(/\s+/g, " ").trim();
const OPENING = 40;
export const sameLine = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  if (x === y) return true;
  const [xs, ys] = [x.split(/\s*(?:\.\.\.|…)\s*/), y.split(/\s*(?:\.\.\.|…)\s*/)];
  const holds = (whole: string, parts: string[]) => parts.every((p) => p.length < 12 || whole.includes(p)) && parts.some((p) => p.length >= 20);
  if (holds(y, xs) || holds(x, ys)) return true;
  return xs[0].length >= OPENING && ys[0].length >= OPENING && xs[0].slice(0, OPENING) === ys[0].slice(0, OPENING);
};
const elided = (s: string) => /\.\.\.|…/.test(s);

export function mergeRuns(runs: RunReport[]): Finding[] {
  const found: Finding[] = [];
  for (const run of runs) {
    const seen = new Set<Finding>();
    for (const f of run.flags) {
      const r = RULES[f.rule];
      if (!r) continue; // a rule id the bar doesn't hold (a typo, an old rule): left out of the score
      let hit = found.find((x) => x.rule === f.rule && sameLine(x.line, f.line));
      if (!hit) {
        hit = { key: `${f.rule}:${norm(f.line).slice(0, 60)}`, rule: f.rule, tag: r.tag, part: r.part, line: f.line, what: f.what, holds: 0, runs: runs.length, steady: false };
        found.push(hit);
      }
      if (!seen.has(hit)) { hit.holds += 1; seen.add(hit); }
      // Keep the fullest quote, preferring one not shortened with "...".
      if ((elided(hit.line) && !elided(f.line)) || (elided(hit.line) === elided(f.line) && f.line.length > hit.line.length)) hit.line = f.line;
    }
  }
  for (const f of found) f.steady = f.holds * 3 >= f.runs * 2; // 2 of 3
  return found.sort((a, b) => TAG_ORDER[a.tag] - TAG_ORDER[b.tag] || b.holds - a.holds || a.rule.localeCompare(b.rule));
}

// ---------- keyword match ----------

export type NeedState = "shown" | "backed, not shown" | "not backed" | "not mapped";
export interface NeedRow {
  need: string;
  count: number; // postings asking for it
  postings: number; // postings counted
  state: NeedState;
  facts: number[]; // the Requirement map's Facts for it
  cited: number[]; // of those, Facts the Resume cites
}

// A need is shown when the Resume cites a Fact the Requirement map gives it;
// backed, not shown when the map gives it Facts the Resume doesn't cite; not
// backed when the map calls it a gap; not mapped when the map is older than
// the list and has no entry.
export function keywordMatch(
  onList: { need: string; count: number }[],
  postings: number,
  map: { requirement: string; verdict: string; facts: number[] }[],
  citedFacts: Set<number>,
): NeedRow[] {
  const byCode = new Map(map.map((r) => [r.requirement.split(":")[0].trim(), r]));
  return onList.map((n) => {
    const m = byCode.get(n.need);
    const facts = m?.facts ?? [];
    const cited = facts.filter((f) => citedFacts.has(f));
    const state: NeedState = !m ? "not mapped" : cited.length ? "shown" : facts.length && m.verdict !== "gap" ? "backed, not shown" : "not backed";
    return { need: n.need, count: n.count, postings, state, facts, cited };
  });
}

// Each need weighs by how many postings ask for it; a backed need not shown
// earns a third, since the work is there and only the wording is missing.
export function keywordScore(rows: NeedRow[]): number {
  const total = rows.reduce((s, r) => s + r.count, 0);
  if (!total) return 100;
  const got = rows.reduce((s, r) => s + r.count * (r.state === "shown" ? 1 : r.state === "backed, not shown" ? 1 / 3 : 0), 0);
  return Math.round((100 * got) / total);
}

// ---------- the score ----------

export const PARTS: { id: Part | "keywords"; name: string; weight: number }[] = [
  { id: "achievement", name: "Achievement strength", weight: 30 },
  { id: "proof", name: "Proof", weight: 25 },
  { id: "keywords", name: "Keyword match", weight: 25 },
  { id: "focus", name: "Focus", weight: 20 },
];

// What earns each band, in a recruiter's terms. The report shows the band
// with its example, so a number always comes with what it means.
export const BANDS: { min: number; name: string; example: Record<Part | "keywords", string> }[] = [
  {
    min: 90,
    name: "strong",
    example: {
      achievement: "every bullet ends on what changed, counted against its base: \"removed about 1,500 duplicate organizations (about 30% of all)\"",
      proof: "every claim is the highest one its Facts support, qualifiers kept, nothing a reference would contradict",
      keywords: "the needs most postings ask for are each shown by a bullet, in the postings' own words",
      focus: "the top third says one role; no two bullets prove the same thing",
    },
  },
  {
    min: 75,
    name: "good",
    example: {
      achievement: "most bullets show a result; one or two stop at the task",
      proof: "claims hold; a gloss or a link is missing where an outsider would need it",
      keywords: "most frequent needs shown; a few backed by your work but not named",
      focus: "the role is clear; a crowded bullet or a list of three dilutes it",
    },
  },
  {
    min: 60,
    name: "fixable",
    example: {
      achievement: "several bullets read as duties: \"Built BI dashboards ... for the reps\" with nothing that changed",
      proof: "a claim needs its qualifier or its base before it can be checked",
      keywords: "several frequent needs are backed by Facts the page never shows",
      focus: "the Summary names more than it can prove, or two bullets overlap",
    },
  },
  {
    min: 0,
    name: "weak",
    example: {
      achievement: "the page reads as a task log: a hiring manager can't tell which numbers are yours",
      proof: "a claim goes past its Facts: once noticed, it can end the application",
      keywords: "most of what postings ask for is missing",
      focus: "a reader can't say which job this is for",
    },
  },
];
export const bandOf = (score: number) => BANDS.find((b) => score >= b.min)!;
const BAND_WIDTH = 15;

export interface PartScore {
  id: Part | "keywords";
  name: string;
  weight: number;
  score: number; // from the steady findings
  runScores: number[]; // the same part scored from each run alone
  spread: number;
  unsure: boolean;
  band: string;
  example: string;
}
export interface Score {
  total: number;
  band: string;
  parts: PartScore[];
}

const partScore = (flags: { rule: string; tag: Tag; part: Part }[], part: Part) =>
  Math.max(0, 100 - flags.filter((f) => f.part === part).reduce((s, f) => s + COST[f.tag], 0));

// Scored from the steady findings; each run is also scored alone, and a part
// whose run scores spread wider than a band is marked unsure.
export function score(runs: RunReport[], findings: Finding[], keywords: number): Score {
  const steady = findings.filter((f) => f.steady);
  const perRun = runs.map((run) => {
    const flags = mergeRuns([run]); // one run: its own flags, one per rule and line
    return (p: Part) => partScore(flags, p);
  });
  const parts = PARTS.map((p) => {
    const s = p.id === "keywords" ? keywords : partScore(steady, p.id);
    const runScores = p.id === "keywords" ? runs.map(() => keywords) : perRun.map((f) => f(p.id as Part));
    const spread = runScores.length ? Math.max(...runScores) - Math.min(...runScores) : 0;
    const band = bandOf(s);
    return { id: p.id, name: p.name, weight: p.weight, score: s, runScores, spread, unsure: spread > BAND_WIDTH, band: band.name, example: band.example[p.id] };
  });
  const total = Math.round(parts.reduce((s, p) => s + p.score * p.weight, 0) / parts.reduce((s, p) => s + p.weight, 0));
  return { total, band: bandOf(total).name, parts };
}

// ---------- fixes ----------

// Claude writes one fix per steady finding it can fix (review-fixes.json
// beside the Drafts), the job seeker approves or rejects each, and Claude
// applies the approved ones to the Selection JSON, rebuilds, verifies and
// re-runs the review. Approving a fix never approves the Resume.
export interface Fix {
  key: string; // the Finding's key
  before: string; // the line as it reads now
  after: string; // Claude's rewrite; "" when the fix is to cut the line
  why: string; // one line: what the rewrite changes, and the Fact behind any new claim
  facts: number[];
}
export type FixAnswer = { answer: "approve" | "reject"; note?: string; at: string };

// The top problems: steady findings, most serious first, each with its fix.
export function topProblems(findings: Finding[], fixes: Fix[], limit = 8) {
  return findings
    .filter((f) => f.steady)
    .slice(0, limit)
    .map((f) => ({ ...f, rule_name: RULES[f.rule].name, fix: fixes.find((x) => x.key === f.key) ?? null }));
}
