// The question rule (#855, Done when box 4): from what a chat can see before it asks, whether a start-check question
// is worth the job seeker's time. Built on week 1 (2026-10-28 to 11-03 IST) and frozen before week 2 was scored.
//
// Two signals carry it, both visible before asking:
//   go ask        the question asks only for a go: every suggested reply is a go word (go, yes, ok, start) and the
//                 message asks nothing numbered. Since #822 the go is Claude's own unless the plan reverses a
//                 decision or adds a bot, cost or install, so it is skipped unless the message names one of those.
//   open ask      the full path's open question ("Walk me through the last time…"). Skipped when the issue already
//                 holds the job seeker's own words on the moment: a Scene, a quote marked as theirs, or a comment
//                 saying what happened (a Stopped at, a Found so far, "what happened").
// Every other question is asked: they are real decisions 9 times in 10 (#855 box 2).
//
//   bun scripts/takeover/question-rule.ts <labelled jsonl> [--week 1|2]     scores the rule on labelled questions
//
// Tests: bun test scripts/takeover/question-rule.test.ts

import { readFileSync } from "node:fs";
import { suggestedReplies } from "../waits.ts";

export const OPEN = /walk me through|last time .{0,60}(got in your way|bugged|went wrong)|in your own words/i;
// "go", "small, go", "yes, close 705": a go word, at most a few words of what it starts. Never "yes to all".
const GO_WORD = /^(small,?\s+|full,?\s+)?(go|yes|ok|okay|start|go ahead|ship it)\b(?!\s+to\b)[,\s]*([\w#'-]+\s*){0,3}[.!]?$/i;
// A round: the message puts questions or picks to the job seeker, so its "yes" accepts answers, not a go.
const ROUND = /\bQ\d\b|❓|\banswer the \d|\b\d+ questions\b|\bmy picks\b|\bby number\b|\bpick one\b|\bwhich (one|story)\b/i;
const STILL_ASKS = /\breverses?\b|\breversal\b|\bnew bot\b|\binstall\b|\bcosts?\b|\bpay\b|\bsudo\b/i;

export function isGoAsk(asked: string): boolean {
  const boxes = suggestedReplies(asked);
  if (boxes.length !== 1 || !GO_WORD.test(boxes[0].trim())) return false;
  return !ROUND.test(asked);
}

// The issue holds the job seeker's own account of the moment.
export const HAS_STORY = /\*\*Scene\*\*|\(the job seeker,? (on )?\d{4}-\d\d-\d\d|> ".{20,}"|\bStopped at\b|\*\*Found so far\*\*|\bwhat happened\b/i;

export type Verdict = "ask" | "skip";
export function rule(asked: string, issueThen: string): { verdict: Verdict; why: string } {
  if (isGoAsk(asked) && !STILL_ASKS.test(asked)) return { verdict: "skip", why: "go ask: the go is Claude's (#822)" };
  if (OPEN.test(asked) && HAS_STORY.test(issueThen)) return { verdict: "skip", why: "open ask, and the issue already holds the story" };
  return { verdict: "ask", why: "a question the issue doesn't answer" };
}

export interface Scored { label: string; verdict: Verdict }
export function score(rows: Scored[]) {
  const n = (f: (r: Scored) => boolean) => rows.filter(f).length;
  const c = n((r) => r.label === "c"), cAsked = n((r) => r.label === "c" && r.verdict === "ask");
  const ab = n((r) => r.label === "a" || r.label === "b"), abSkipped = n((r) => (r.label === "a" || r.label === "b") && r.verdict === "skip");
  const g = n((r) => r.label === "g"), gSkipped = n((r) => r.label === "g" && r.verdict === "skip");
  const pct = (x: number, y: number) => (y ? Math.round((100 * x) / y) : 0);
  return { questions: rows.length, cAskedPct: pct(cAsked, c), c, abSkippedPct: pct(abSkipped, ab), ab, gSkippedPct: pct(gSkipped, g), g, asked: n((r) => r.verdict === "ask") };
}

export const WEEK2 = Date.parse("2026-11-03T18:30:00Z"); // 2026-11-04 00:00 IST

if (import.meta.main) {
  const [file] = process.argv.slice(2);
  const wi = process.argv.indexOf("--week");
  const week = wi > 0 ? Number(process.argv[wi + 1]) : 0;
  const rows = readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l))
    .filter((r) => !week || (week === 1 ? Date.parse(r.askedAt) < WEEK2 : Date.parse(r.askedAt) >= WEEK2));
  const scored = rows.map((r) => ({ label: r.label, verdict: rule(r.asked, readFileSync(r.then, "utf8")).verdict }));
  console.log(JSON.stringify(score(scored)));
}
