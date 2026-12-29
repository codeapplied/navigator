// The weekly report (#1331; #1325 D34, D35): one comment each Monday on the log issue #1354, built by a timer
// (scripts/vm/systemd/weekly-report.*), never by hand. Four parts (a fifth monthly), each from a record, none from an estimate (D27):
//   1 Slips, each with a proposed fix   scripts/slips.ts, the failed tool calls of the last 7 days; one `claude -p`
//                                       call (about 5% of a 5-hour limit, D34) drafts the fixes as text
//   2 Calls made alone, with their undo scripts/decision-log.ts digest
//   3 Review precision                  the decision stamps on PRs merged in the window: fixed / (fixed + kept)
//   4 The yardstick (#1325 D3)          waits and asks back (waits.ts), failed git/gh steps and how-to words (gh-dora.ts)
//   5 Newly unused parts (#1366)        the first report of each month only: parts newly at 0 in the VM map's runs column
// Every fix is a proposal: nothing in this script changes a rule, hook or skill. A part that fails to build is
// posted as "unavailable: <why>", never left out, and the run exits 1 after posting.
//
// Run: bun scripts/weekly-report.ts run [--test] [--no-claude] [--dry] [--monthly]
//   run         build the report and post it as a comment on #1354. A second run in the same week (the timer's catch-up after
//               the nightly shutdown, then a manual one) posts nothing: the week's comment carries <!-- weekly-report <Monday> -->.
//   --test      label the comment a test run: it carries a different marker, so it never counts as a Monday comment
//   --no-claude skip the fix draft (counts only)
//   --dry       print the comment, post nothing
//   --monthly   add part 5 on any Monday, not only the first of the month; with --test or --dry only
// The timer runs it from the main folder (the gh-app body file must sit inside the working folder).

import { mkdirSync, mkdtempSync, rmSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname } from "node:path";
import { MIN_CHATS, WEEKLY_STATE } from "./slips.ts";
import { HOME, REPO, addRuns, scan, skillDoctorText } from "./vm-anatomy.ts";

export const REPORT_ISSUE = 1354;
const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;
export const WINDOW_DAYS = 7;
const CAP = 12_000; // characters of counted data handed to the fix draft
export const PARTS = ["Slips and proposed fixes", "Calls made alone", "Review precision", "The yardstick"] as const;

const ist = (t: number) => new Date(t + IST).toISOString();
export const istDate = (t: number) => ist(t).slice(0, 10);

// The Monday (IST date) of the week `now` falls in: the comment's name and its once-a-week marker.
export function mondayOf(now: number): string {
  const d = new Date(now + IST);
  const back = (d.getUTCDay() + 6) % 7;
  return istDate(now - back * DAY);
}
export const marker = (monday: string, test = false) => `<!-- weekly-report ${test ? "test " : ""}${monday} -->`;

// ---- part 3: review precision ----
export interface Precision { prs: number; fixed: number; kept: number; chose: number }
// A decision stamp (scripts/review-comment.ts, stamp) is a box of lines "<n> fixed in <commit>", "<n> kept: <why>",
// "<n> chose: <option>". Fixed means the reviewer was right and Claude changed the PR; kept means it was not acted on
// (wrong, or not worth it); chose is a job seeker's choice, neither right nor wrong, so it stays out of the ratio.
export function precision(commentBodies: string[]): Precision {
  const p: Precision = { prs: 0, fixed: 0, kept: 0, chose: 0 };
  for (const b of commentBodies) {
    if (!/\*\*Decision on PR #\d+\*\*/.test(b)) continue;
    p.prs++;
    for (const l of b.split("\n")) {
      const m = /^[║|]\s*\d+ (fixed in|kept:|chose:)/.exec(l.trim());
      if (!m) continue;
      if (m[1] === "fixed in") p.fixed++;
      else if (m[1] === "kept:") p.kept++;
      else p.chose++;
    }
  }
  return p;
}
export function precisionLines(p: Precision): string[] {
  const decided = p.fixed + p.kept;
  const ratio = decided ? `${Math.round((100 * p.fixed) / decided)}% (${p.fixed} of ${decided})` : "no findings decided";
  return [
    `Review precision: **${ratio}**, from ${p.prs} decision stamps on PRs merged in the window.`,
    `Fixed ${p.fixed} · kept ${p.kept} · chose ${p.chose}. Fixed = the finding changed the PR; kept = it did not; chose = the job seeker picked an option (left out of the ratio).`,
  ];
}

// ---- part 4: the yardstick ----
export interface Waits { waits: number; hours: number; askedBack: number }
// waits.ts's first table: | Topic | Waits | Total h | Median min | Took suggestion | Asked back |
export function sumWaits(out: string): Waits | null {
  const w: Waits = { waits: 0, hours: 0, askedBack: 0 };
  let rows = 0;
  for (const l of out.split("\n")) {
    const c = l.split("|").map((s) => s.trim());
    if (c.length < 8 || !/^\d+$/.test(c[2]) || !/^[\d.]+$/.test(c[3])) continue;
    w.waits += Number(c[2]); w.hours += Number(c[3]); w.askedBack += Number(c[6]); rows++;
  }
  return rows ? { ...w, hours: Math.round(w.hours * 10) / 10 } : null;
}
// gh-dora.ts: "## Failed git/gh steps: 51, 0.5 per merge" and "## How-to words: 15852 (#830's baseline 14523)"
export function doraLines(out: string): string[] | null {
  const pick = (re: RegExp) => out.split("\n").find((l) => re.test(l))?.replace(/^##\s*/, "");
  const merges = out.split("\n").find((l) => /^merges to main/.test(l))?.replace(/\s+/g, " ");
  const found = [merges, pick(/^## Failed git\/gh steps/), pick(/^## How-to words/)].filter((x): x is string => !!x);
  return found.length === 3 ? found : null;
}

// ---- the comment ----
export interface Part { title: (typeof PARTS)[number] | typeof UNUSED_TITLE; body: string[]; error?: string }
export function compose(monday: string, parts: Part[], test: boolean, window: string): string {
  const head = [marker(monday, test), `## Weekly report, week of ${monday}${test ? " (test run, not a Monday comment)" : ""}`, "", `Window: ${window}. Every fix below is a proposal: none is applied until you say yes.`, ""];
  const out = [...head];
  parts.forEach((p, i) => {
    out.push(`### ${i + 1}. ${p.title}`, "", ...(p.error ? [`unavailable: ${p.error}`] : p.body), "");
  });
  return out.join("\n").trimEnd() + "\n";
}
// What the Check line needs: the marker and all four parts, each with something under it.
export function missing(comment: string): string[] {
  const m: string[] = [];
  if (!/<!-- weekly-report (test )?\d{4}-\d{2}-\d{2} -->/.test(comment)) m.push("the week marker");
  PARTS.forEach((t, i) => {
    const at = comment.indexOf(`### ${i + 1}. ${t}`);
    if (at < 0) return void m.push(`part ${i + 1}: ${t}`);
    const next = comment.indexOf(`### ${i + 2}.`, at);
    const body = comment.slice(at + t.length + 6, next < 0 ? undefined : next).trim();
    if (!body) m.push(`part ${i + 1} is empty: ${t}`);
  });
  return m;
}

// ---- part 5, monthly: newly unused parts (#1366 D19) ----
// The first report of each month lists the parts at 0 runs in the VM map's runs column (#1365), leaving out the
// ones last month's list already held. Each monthly comment carries every part at 0 in a hidden marker, so the
// record of "listed last month" is #1354 itself. A hook file a settings file runs stays out. A count, never a verdict: a script
// another script or a timer starts shows 0.
export const UNUSED_TITLE = "Newly unused parts";
const UNUSED_RE = /<!-- unused-parts (test )?(\d{4}-\d{2}-\d{2}): ([^>]*?) -->/;
export const isFirstMonday = (monday: string) => Number(monday.slice(8, 10)) <= 7;
export interface RunItem { kind: string; name: string; runs?: string; what?: string }
export const partKey = (i: RunItem) => `${i.kind}:${i.name}`;
const zeroRuns = (i: RunItem) => i.runs === "0" || /^0 in \d+ d$/.test(i.runs ?? "");
// A hook file a settings file runs fires on its event by design; the runs column undercounts hooks, so it stays out.
export const wiredHook = (i: RunItem) => i.kind === "hook-files" && !(i.what ?? "").startsWith("**not run by any settings file.**");
export const atZero = (items: RunItem[]) => items.filter((i) => zeroRuns(i) && !wiredHook(i));

// The parts last month's list held: the newest non-test marker among the comments, oldest first. None on record: [].
export function lastListed(commentBodies: string[]): string[] {
  for (const b of [...commentBodies].reverse()) {
    const m = b.match(UNUSED_RE);
    if (m && !m[1]) return m[3].split(",").map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

// A week whose Monday comment is posted but holds no list of its own (part 5 failed): a later run posts part 5 alone.
export function needsUnusedRetry(commentBodies: string[], monday: string): boolean {
  return isFirstMonday(monday) && commentBodies.some((b) => b.includes(marker(monday)))
    && !commentBodies.some((b) => b.includes(`<!-- unused-parts ${monday}: `));
}

// Whether this run carries part 5. A live run without Claude leaves it out: a list with no skill counts would carry the
// month's marker, so no later run could fill it in; leaving it out lets the re-run (needsUnusedRetry) post it (#1366 review 2).
export function wantsUnused(monday: string, o: { test: boolean; dry: boolean; useClaude: boolean; monthly: boolean }): boolean {
  if (!o.useClaude && !o.test && !o.dry) return false;
  return isFirstMonday(monday) || o.monthly;
}

export function unusedBody(items: RunItem[], prev: string[], monday: string, test: boolean): string[] {
  const zero = atZero(items);
  if (zero.some((i) => /[,>]/.test(partKey(i)))) throw new Error(`a part name holds "," or ">", which the marker cannot carry: ${zero.map(partKey).find((k) => /[,>]/.test(k))}`);
  const seen = new Set(prev);
  const fresh = zero.filter((i) => !seen.has(partKey(i)));
  const wired = items.filter((i) => zeroRuns(i) && wiredHook(i)).length;
  const out = [
    `<!-- unused-parts ${test ? "test " : ""}${monday}: ${zero.map(partKey).join(",")} -->`,
    `${fresh.length} part${fresh.length === 1 ? "" : "s"} newly at 0 runs in 30 days; ${zero.length - fresh.length} still at 0 from last month's list, left out${prev.length ? "" : " (no earlier list on record, so this is the first)"}${wired ? `; ${wired} hook file${wired === 1 ? "" : "s"} at 0 left out, since a settings file runs ${wired === 1 ? "it" : "them"}` : ""}. The runs column is a count, never a verdict: a script another script or a timer starts shows 0.`,
  ];
  if (items.some((i) => i.runs === "not counted")) out[1] += " Skills not counted: this run skipped the `/skill-doctor` call (--no-claude).";
  if (!fresh.length) return out;
  return [...out, "", "| Part | Kind | Runs |", "|---|---|---|", ...fresh.map((i) => `| \`${i.name}\` | ${i.kind} | ${i.runs} |`)];
}

// ---- running the other tools ----
function sh(cmd: string[], opts: { input?: string; timeout?: number; cwd?: string } = {}): string {
  const r = Bun.spawnSync(cmd, { cwd: opts.cwd, stdout: "pipe", stderr: "pipe", stdin: opts.input === undefined ? undefined : new TextEncoder().encode(opts.input), timeout: opts.timeout ?? 120_000 });
  if (r.exitCode !== 0) throw new Error(`${cmd.slice(0, 3).join(" ")} exited ${r.exitCode}: ${r.stderr.toString().trim().slice(0, 300) || r.stdout.toString().trim().slice(0, 300)}`);
  return r.stdout.toString();
}
const bun = process.execPath;
const here = import.meta.dir;
const GH = process.env.WEEKLY_REPORT_GH ?? "gh-app";

const FIX_PROMPT = `You draft one section of a weekly report on how Claude works for one person. Input: counts of failed tool calls from the last 7 days, by error text, with the number of chats each appeared in. Output only a markdown table with the columns | Failure | Seen | Slip or tool problem | Proposed fix |, at most 8 rows, costliest first. A slip is Claude getting it wrong while the instructions were right; a tool problem is a guard, doc or outside service at fault. For each slip give the lowest fix that would have stopped it: a clearer error message from the tool, then a hook that reminds, then a hook that blocks; a line in a doc only where no guard can see it. Propose only: say nothing was changed. No preamble, no closing text.`;

// slips.ts --all lists every failure kind, singletons included; a repeat is a kind seen in MIN_CHATS or more chats.
export function repeats(out: string): string {
  return out.split("\n").filter((l) => {
    const m = /^\d+× in (\d+) chats?: /.exec(l);
    return m !== null && Number(m[1]) >= MIN_CHATS;
  }).join("\n");
}

// What the fix draft cost, from the call's own record (D27: counted, not estimated). Dollars are the API list price.
export function costLine(j: { total_cost_usd?: number; usage?: { input_tokens?: number; cache_creation_input_tokens?: number; cache_read_input_tokens?: number; output_tokens?: number } }): string {
  const u = j.usage ?? {};
  const tokens = (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  return `Fix draft cost: ${tokens.toLocaleString("en-US")} tokens in, ${(u.output_tokens ?? 0).toLocaleString("en-US")} out, $${(j.total_cost_usd ?? 0).toFixed(3)} at API list price (one call, Sonnet).`;
}

function slipsPart(useClaude: boolean): Part {
  const title = PARTS[0];
  try {
    const counts = repeats(sh([bun, `${here}/slips.ts`, "--all"])).slice(0, CAP);
    if (!counts) return { title, body: [`No failure repeated in ${MIN_CHATS} or more chats this week.`] };
    if (!useClaude) return { title, body: ["Fix drafts skipped (--no-claude). Counted failures:", "", "```", counts.trimEnd(), "```"] };
    let fixes: string, cost = "";
    try {
      // Isolated (found in the first dry run, 2026-12-26): with the user's settings loaded, the Stop hook and the rules
      // answered instead of the prompt. No settings, an empty folder, its own system prompt, no tools.
      const empty = mkdtempSync(`${tmpdir()}/weekly-report-`);
      try {
        fixes = sh(["claude", "-p", FIX_PROMPT, "--model", "sonnet", "--tools", "", "--no-session-persistence", "--setting-sources", "", "--output-format", "json", "--system-prompt", "You write short markdown tables for a weekly report. You have no tools and need none."], { input: counts, timeout: 300_000, cwd: empty }).trim();
      } finally { rmSync(empty, { recursive: true, force: true }); }
      const j = JSON.parse(fixes);
      if (j.is_error) throw new Error(`claude reported an error: ${String(j.result).slice(0, 150)}`);
      fixes = String(j.result).trim();
      cost = costLine(j);
      if (!/^\|.*\|\s*\n\|[-| ]+\|/m.test(fixes)) throw new Error(`no table came back: ${fixes.slice(0, 120)}`);
    } catch (e) {
      return { title, body: [`Fix drafts: skipped (${(e as Error).message.slice(0, 200)}). Counted failures:`, "", "```", counts.trimEnd(), "```"], error: undefined };
    }
    return { title, body: [fixes, "", cost, "", "<details><summary>The counts behind it</summary>", "", "```", counts.trimEnd(), "```", "", "</details>"] };
  } catch (e) {
    return { title, body: [], error: (e as Error).message };
  }
}

// The row counts stay in view; the long list of calls folds, so the comment reads in one screen.
export function fold(digest: string[]): string[] {
  const at = digest.indexOf("");
  if (at < 0 || digest.length < 20) return digest;
  return [...digest.slice(0, at), "", `<details><summary>${digest.length - at - 1} lines: each call with its undo</summary>`, "", ...digest.slice(at + 1), "", "</details>"];
}

function callsPart(): Part {
  try { return { title: PARTS[1], body: fold(sh([bun, `${here}/decision-log.ts`, "digest", "--days", String(WINDOW_DAYS)]).trimEnd().split("\n")) }; }
  catch (e) { return { title: PARTS[1], body: [], error: (e as Error).message }; }
}

function precisionPart(sinceDate: string): Part {
  try {
    const j = JSON.parse(sh([GH, "gh", "pr", "list", "--state", "merged", "--search", `merged:>=${sinceDate}`, "--json", "number,comments", "--limit", "100"]));
    const bodies = j.flatMap((p: { comments: { body: string }[] }) => p.comments.map((c) => c.body));
    // Each finder's finds and how many were real, from review_findings (#1382 D6), beside the stamp count.
    let finders: string[];
    try { finders = sh([bun, `${here}/review/findings.ts`, "stats", "--since", sinceDate]).trimEnd().split("\n"); }
    catch (e) { finders = [`Finders: unavailable: ${(e as Error).message.split("\n")[0]}`]; }
    return { title: PARTS[2], body: [...precisionLines(precision(bodies)), "", ...finders] };
  } catch (e) { return { title: PARTS[2], body: [], error: (e as Error).message }; }
}

function yardstickPart(sinceDate: string): Part {
  const title = PARTS[3];
  try {
    const w = sumWaits(sh([bun, `${here}/waits.ts`, "--days", String(WINDOW_DAYS)]));
    const d = doraLines(sh([bun, `${here}/gh-dora.ts`, "--since", sinceDate]));
    if (!w) throw new Error("waits.ts printed no table");
    if (!d) throw new Error("gh-dora.ts printed none of its expected lines");
    return {
      title,
      body: [
        "| Measure (#1325 D3) | This week | Source |",
        "|---|---|---|",
        `| Waits on you | ${w.waits} waits, ${w.hours} h in all | \`waits.ts\` |`,
        `| Asked back | ${w.askedBack} of ${w.waits} waits | \`waits.ts\` |`,
        `| Breaks while working | ${d[1]} | \`gh-dora.ts\` |`,
        `| Read before it starts (how-to words) | ${d[2]} | \`gh-dora.ts\` |`,
        `| Merges (context) | ${d[0].replace(/^merges to main\s*/, "")} | \`gh-dora.ts\` |`,
      ],
    };
  } catch (e) { return { title, body: [], error: (e as Error).message }; }
}

// Counts read live, as `vm-anatomy.ts --write` reads them (the map file may be weeks old): one `claude -p /skill-doctor`
// call a month, capped at $0.05, skipped on --no-claude.
function unusedPart(monday: string, test: boolean, useClaude: boolean, bodies: string[]): Part {
  try {
    const roots = { home: HOME, repo: REPO, managed: "/etc/claude-code/managed-settings.json" };
    const items = scan(roots);
    addRuns(items, roots, useClaude ? skillDoctorText(REPO) : null);
    return { title: UNUSED_TITLE, body: unusedBody(items, lastListed(bodies), monday, test) };
  } catch (e) { return { title: UNUSED_TITLE, body: [], error: (e as Error).message }; }
}

// ---- posting ----
function commentBodies(): string[] {
  return JSON.parse(sh([GH, "gh", "issue", "view", String(REPORT_ISSUE), "--json", "comments"])).comments.map((c: { body: string }) => c.body);
}
function post(file: string, text: string) {
  mkdirSync("scratch", { recursive: true });
  writeFileSync(file, text);
  try { console.log(sh([GH, "gh", "issue", "comment", String(REPORT_ISSUE), "--body-file", file]).trim()); }
  finally { unlinkSync(file); }
}

if (import.meta.main) {
  const [cmd, ...flags] = process.argv.slice(2);
  if (cmd !== "run") { console.error("usage: bun scripts/weekly-report.ts run [--test] [--no-claude] [--dry] [--monthly]"); process.exit(2); }
  const test = flags.includes("--test"), dry = flags.includes("--dry");
  const now = Date.now(), monday = mondayOf(now), since = istDate(now - WINDOW_DAYS * DAY);
  const m = marker(monday, test), useClaude = !flags.includes("--no-claude");
  // A live --monthly list would become next month's "last month" (#1366 review, code-3): test and dry runs only.
  if (flags.includes("--monthly") && !test && !dry) { console.error("--monthly needs --test or --dry: a live list on another Monday would become next month's baseline"); process.exit(2); }
  const bodies = dry && !isFirstMonday(monday) && !flags.includes("--monthly") ? [] : commentBodies();
  if (!dry && !test && bodies.some((b) => b.includes(m))) {
    if (!needsUnusedRetry(bodies, monday)) { console.log(`weekly report for ${monday} is already on #${REPORT_ISSUE}: nothing posted`); process.exit(0); }
    // The week's comment is up but its part 5 failed (#1366 review, code-2): post part 5 alone.
    if (!useClaude) { console.log(`part 5 for ${monday} is not on #${REPORT_ISSUE} yet; run again without --no-claude to post it`); process.exit(0); }
    const p = unusedPart(monday, false, useClaude, bodies);
    if (p.error) { console.error(`part 5 still unavailable: ${p.error}`); process.exit(1); }
    post(`scratch/weekly-report-${monday}-part5.md`, [`## Weekly report, week of ${monday}: part 5 (re-run)`, "", `### 5. ${p.title}`, "", ...p.body].join("\n") + "\n");
    process.exit(0);
  }
  const parts = [slipsPart(useClaude), callsPart(), precisionPart(since), yardstickPart(since)];
  if (wantsUnused(monday, { test, dry, useClaude, monthly: flags.includes("--monthly") })) parts.push(unusedPart(monday, test, useClaude, bodies));
  const comment = compose(monday, parts, test, `${since} to ${istDate(now)} (IST)`);
  const gaps = missing(comment);
  if (gaps.length) { console.error(`the comment misses: ${gaps.join("; ")}`); process.exit(1); }
  if (dry) { console.log(comment); process.exit(parts.some((p) => p.error) ? 1 : 0); }
  post(`scratch/weekly-report-${monday}${test ? "-test" : ""}.md`, comment);
  if (!test) {
    mkdirSync(dirname(WEEKLY_STATE), { recursive: true });
    writeFileSync(WEEKLY_STATE, JSON.stringify({ monday, postedAt: new Date(now).toISOString() }));
  }
  const bad = parts.filter((p) => p.error);
  if (bad.length) { console.error(`posted with parts unavailable: ${bad.map((p) => p.title).join(", ")}`); process.exit(1); }
}
