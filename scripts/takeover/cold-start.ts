// The cold-start test (#855, Done when box 6): can a fresh chat, given only an issue, tell the next step and the
// decisions in force? Free to run here; the four agents it feeds are dispatched by the chat running the test.
//
//   bun scripts/takeover/cold-start.ts prep <dir> [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--max 12]
//       picks every issue whose first start check in the saved chats falls in the window (the lowest numbers
//       first) and writes, per issue: issue-<n>.md, the issue as it stood one second before that start (the only
//       input the cold agent gets), and chat-<n>.md, that chat from the start on (only the truth writer gets it)
//   bun scripts/takeover/cold-start.ts total <scores.jsonl> [--truth truth.jsonl]
//       sums a scorer's lines: next step matched, decisions recall and precision; --truth takes each issue's
//       decision count from the truth file, so runs scored apart share one denominator
//
// The four agents, each told it may write one file only (#855 issuecomment-6793636154, the success line):
//   truth     Sonnet: issue-<n>.md + chat-<n>.md -> truth.jsonl {issue, next, decisions[]}, written before any cold run
//   cold      Sonnet, fresh: issue-<n>.md only (after: the rewritten after-<n>.md and the Start check section)
//             -> pred-<run>.jsonl, same shape
//   rewriter  Sonnet, never sees chats: issue-<n>.md -> after-<n>.md in the Formatting code's new layout, nothing invented
//   scorer    Haiku: truth.jsonl + pred-<run>.jsonl -> score-<run>.jsonl {issue, next: match|partial|miss, truth, predicted, hit}
//
// Tests: bun test scripts/takeover/cold-start.test.ts

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readChats, textOf } from "../chats.ts";
import { PROJECTS } from "../slips.ts";
import { fetchIssue, issueAt } from "./issue-at.ts";
import { takeoversIn } from "./misses.ts";

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;
const istStart = (day: string) => Date.parse(`${day}T00:00:00Z`) - IST;

export interface Score { issue: number; next: "match" | "partial" | "miss"; truth: number; predicted: number; hit: number }
export function total(scores: Score[]) {
  const T = scores.reduce((s, x) => s + x.truth, 0), P = scores.reduce((s, x) => s + x.predicted, 0), H = scores.reduce((s, x) => s + x.hit, 0);
  const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
  return {
    issues: scores.length,
    nextMatch: scores.filter((s) => s.next === "match").length,
    nextPartial: scores.filter((s) => s.next === "partial").length,
    nextMatchPct: pct(scores.filter((s) => s.next === "match").length, scores.length),
    recallPct: pct(H, T), precisionPct: pct(H, P),
  };
}

// The chat from `from` on, as plain turns, cut at about `cap` characters.
export function chatFrom(jsonl: string, from: number, cap = 24_000): string {
  const out: string[] = [];
  let chars = 0;
  for (const line of jsonl.split("\n")) {
    if (!line.trim() || chars > cap) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain || Date.parse(j.timestamp) < from) continue;
    const c = j.message?.content;
    let s = "";
    if (j.type === "user" && !j.isMeta && j.origin?.kind === "human" && !(Array.isArray(c) && c.some((x: any) => x?.type === "tool_result")))
      s = `### job seeker\n${textOf(c).slice(0, 1500)}`;
    else if (j.type === "assistant") {
      const t = textOf(c).trim();
      const tools = Array.isArray(c) ? c.filter((x: any) => x?.type === "tool_use").map((x: any) => `- ${x.name}: ${String(x.input?.command ?? x.input?.file_path ?? x.input?.skill ?? x.input?.description ?? "").slice(0, 200)}`) : [];
      if (t || tools.length) s = `### Claude\n${t.slice(0, 2500)}${tools.length ? "\n" + tools.join("\n") : ""}`;
    }
    if (s) { out.push(s); chars += s.length; }
  }
  return out.join("\n\n");
}

if (import.meta.main) {
  const [cmd, a1] = process.argv.slice(2);
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  if (cmd === "total") {
    const scores: Score[] = readFileSync(a1, "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const tf = arg("--truth");
    if (tf) {
      const counts = new Map(readFileSync(tf, "utf8").trim().split("\n").map((l) => { const j = JSON.parse(l); return [j.issue, j.decisions.length]; }));
      for (const s of scores) if (counts.has(s.issue)) { s.truth = counts.get(s.issue)!; s.hit = Math.min(s.hit, s.truth); }
    }
    console.log(JSON.stringify(total(scores)));
  } else if (cmd === "prep" && a1) {
    const since = istStart(arg("--since") ?? "2026-11-04"), until = istStart(arg("--until") ?? "2026-11-10") + DAY;
    const max = Number(arg("--max") ?? 12);
    const { index, text } = readChats(PROJECTS, since - 40 * DAY);
    const first = new Map<number, { chat: string; from: number }>();
    for (const c of index.chats) {
      if (c.chat.includes("/")) continue;
      const jsonl = text.get(c.chat);
      if (!jsonl) continue;
      for (const t of takeoversIn(jsonl, c.chat)) {
        if (t.buildPane) continue;
        const f = first.get(t.issue);
        if (!f || t.from < f.from) first.set(t.issue, { chat: c.chat, from: t.from });
      }
    }
    const pick = [...first].filter(([, f]) => f.from >= since && f.from < until).sort((a, b) => a[0] - b[0]).slice(0, max);
    mkdirSync(a1, { recursive: true });
    for (const [n, f] of pick) {
      writeFileSync(join(a1, `issue-${n}.md`), issueAt(fetchIssue(n), f.from - 1000) ?? "(no issue)");
      writeFileSync(join(a1, `chat-${n}.md`), `# Chat on #${n} from its start, ${new Date(f.from).toISOString()}\n\n${chatFrom(text.get(f.chat) ?? "", f.from)}`);
    }
    console.log(pick.map(([n]) => n).join(" "));
  } else {
    console.error("usage: cold-start.ts prep <dir> [--since D] [--until D] [--max N] | total <scores.jsonl>");
    process.exit(2);
  }
}
