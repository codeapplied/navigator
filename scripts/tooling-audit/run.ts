// Tooling audit (#962): one command refreshes the audit page.
//
// Run: bun scripts/tooling-audit/run.ts [--out FILE] [--since YYYY-MM-DD] [--cached] [--no-usage] [--no-history] [--as-of ISO]
//   downloads fresh data (fetch.ts; --cached reuses the last download and records no history line), counts it (lib.ts, usage.ts), and writes
//   .lavish/tooling-audit.html (page.ts). Verdicts stay Claude's judgement in docs/audits/tooling/verdicts.json: the run
//   lists the open issues with none, or with activity since, and the page marks them "needs a verdict".
//   Each run appends its headline numbers to docs/audits/tooling/history.jsonl and the Summary shows the change since the last.
//   --as-of ISO reproduces an earlier moment's totals (the 12 Nov check) and writes no history.
// Reads only (GitHub, git, saved chats, navigator.db and freelance.db opened read-only); writes the page, the raw download and history.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { loadCalls, cost as callCost, type Tally } from "../usage-audit";
import { fetchRaw, fetchTotals } from "./fetch";
import { analyze, asOf, delta, headline, parseHistory, verdictFlags, type Raw, type VerdictRow } from "./lib";
import { buildPage } from "./page";
import { usageRows } from "./usage";

const ROOT = join(import.meta.dir, "..", "..");
const AUDITS = join(ROOT, "docs/audits/tooling");
const HOME = process.env.HOME ?? "/home/joy";

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const has = (name: string) => process.argv.includes(name);

// A check script's printed output for the Proof tab; a failure shows its message instead of stopping the run.
function shown(args: string[]): string {
  const r = Bun.spawnSync(["bun", ...args], { cwd: ROOT });
  const out = (r.stdout.toString() + r.stderr.toString()).trim().split("\n").slice(0, 40).join("\n");
  return out || "(no output)";
}

function readJson<T>(file: string, fallback: T): T {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : fallback;
}

async function main() {
  const out = arg("--out") ?? join(ROOT, ".lavish/tooling-audit.html");
  const sinceDate = arg("--since") ?? "2026-10-09";
  const dataFile = join(ROOT, ".lavish/tooling-audit-data/raw.json");
  mkdirSync(dirname(dataFile), { recursive: true });
  mkdirSync(dirname(out), { recursive: true });

  let raw: Raw;
  if (has("--cached") && existsSync(dataFile)) raw = JSON.parse(readFileSync(dataFile, "utf8"));
  else {
    raw = fetchRaw(ROOT);
    writeFileSync(dataFile, JSON.stringify(raw));
  }
  const asOfIso = arg("--as-of");
  if (asOfIso) raw = asOf(raw, asOfIso);

  const themes = readJson<Record<string, string>>(join(AUDITS, "themes.json"), {});
  const verdicts = readJson<VerdictRow[]>(join(AUDITS, "verdicts.json"), []);
  const now = Date.parse(raw.fetchedAt);
  const a = analyze(raw, now, themes);
  const open = raw.issues.filter((i) => i.state === "OPEN");
  const flags = verdictFlags(open, verdicts);

  const usage = has("--no-usage") ? null : usageRows(HOME);
  const unusedFiles = usage ? usage.rows.filter((r) => r.calls === 0 && r.codeCallers === 0 && r.kind !== "laptop").length : null;

  // tokens by bucket (usage-audit.ts, #945): chats on a setup issue, on another issue, on none
  let cost: { setup: number; other: number; none: number; since: string } | null = null;
  if (!has("--no-usage")) {
    const setupNums = new Set(raw.issues.map((i) => "#" + i.number));
    const sums = { setup: 0, other: 0, none: 0 };
    for (const c of loadCalls(`${HOME}/.claude/projects`, Date.parse(sinceDate))) {
      const t: Tally = { calls: 1, input: c.input, create: c.create, read: c.read, output: c.output };
      const k = c.issue === "none" ? "none" : setupNums.has(c.issue) ? "setup" : "other";
      sums[k] += callCost(t, c.model);
    }
    cost = { setup: Math.round(sums.setup), other: Math.round(sums.other), none: Math.round(sums.none), since: sinceDate };
  }

  const head = headline(a, { needVerdict: flags.length, unusedFiles });
  const historyFile = join(AUDITS, "history.jsonl");
  const history = existsSync(historyFile) ? parseHistory(readFileSync(historyFile, "utf8")) : [];
  const d = delta(history[history.length - 1], head);

  let ghTotals: { all: number; open: number; closed: number } | null = null;
  if (!asOfIso) {
    try { ghTotals = fetchTotals(); } catch (e) { console.error("GitHub totals unavailable:", String(e).slice(0, 200)); }
  }

  const html = buildPage({
    a, issues: raw.issues, outside: raw.outside, usage, verdicts, flags, delta: d, cost,
    commands: { openBoxes: shown(["scripts/open-boxes.ts", "--since", sinceDate]), loops: shown(["scripts/issue-loops.ts"]), orphans: shown(["scripts/orphan-subs.ts"]) },
    ghTotals, sinceDate, seed: 20261112,
  });
  writeFileSync(out, html);
  if (!asOfIso && !has("--no-history") && !has("--cached")) {
    mkdirSync(AUDITS, { recursive: true });
    appendFileSync(historyFile, JSON.stringify(head) + "\n");
  }

  console.log(`page: ${out} (${html.length} bytes)`);
  console.log(`issues: ${a.totals.setup} = ${a.totals.open} open + ${a.totals.completed} completed + ${a.totals.notPlanned} not planned`);
  if (usage) console.log(`usage: ${usage.chatFiles} chats, ${usage.bash} distinct Bash calls, ${usage.rows.length} files, ${unusedFiles} never called`);
  if (flags.length) {
    console.log(`needs a verdict (${flags.length}): write each in docs/audits/tooling/verdicts.json before showing the page`);
    for (const f of flags) console.log(`  #${f.issue} ${f.why}${f.since ? " (activity " + f.since + " IST)" : ""}`);
  } else console.log("every open issue has a current verdict");
  const gone = verdicts.filter((v) => !open.some((i) => i.number === v.issue)).map((v) => v.issue);
  if (gone.length) console.log(`verdicts for issues no longer open (kept for the record): ${gone.length}`);
}

if (import.meta.main) await main();
