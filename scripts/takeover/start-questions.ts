// Every question a start check put to the job seeker, from the saved chats (#855, Done when box 2). Free: no
// Claude usage. The definitions are the success line's (#855 issuecomment-6793636154), fixed before any count:
//
//   start check   from the job seeker's `issue <n>` (or the yaarjoy-navi-issue-start skill loading for <n>) to
//                 its first end: Claude's "starting now", the `body updated (start check agreed` comment, a
//                 `git commit`, the build pane opened (`issue-window.sh open <n>`), the next start, or the chat's end
//   question      a wait waits.ts finds inside it: a reply that asks or an AskUserQuestion box; permission prompts
//                 are left out
//   build pane    a chat whose folder is an issue-<n> worktree: its asks are counted apart, never mixed in
//
// Each question keeps the whole reply that asked (waits.ts keeps 300 characters) and the reply word for word,
// for the labellers. Output: JSON lines to stdout, one per question; --summary prints counts only.
//
//   bun scripts/takeover/start-questions.ts [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--summary]
//                                           default 2026-10-28 to 2026-11-10 (IST days, both included)
//
// Tests: bun test scripts/takeover/start-questions.test.ts

import { readChats, textOf } from "../chats.ts";
import { PROJECTS } from "../slips.ts";
import { scanChat, istDay } from "../waits.ts";

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;

export interface StartCheck { chat: string; issue: number; from: number; to: number; endedBy: string; buildPane: boolean }
export interface StartQuestion {
  chat: string; issue: number; buildPane: boolean; kind: "reply" | "question";
  askedAt: number; at: number; asked: string; answer: string; n: number; // n: its place in this start check, from 1
}

const START_TYPED = /^\s*issue\s+#?(\d+)\b/i;
const BODY_AGREED = /body updated \(start check agreed/;
const COMMIT = /(^|[;&|]\s*|\s)git\s+(-C\s+\S+\s+)?commit\b/;
const PANE_OPEN = /issue-window\.sh\s+open\s+(\d+)/;
const STARTING = /\bstarting now\b/i;

export const buildPaneOf = (cwd: string | null) => cwd !== null && /\/issue-\d+-[^/]*\/?$/.test(cwd);

// The start checks in one chat, with the moment and reason each ended.
export function startChecksIn(jsonl: string, chat: string): StartCheck[] {
  const out: StartCheck[] = [];
  let open: { issue: number; from: number } | null = null;
  let cwd: string | null = null;
  let last = 0;
  const close = (at: number, endedBy: string) => {
    if (open) out.push({ chat, issue: open.issue, from: open.from, to: at, endedBy, buildPane: buildPaneOf(cwd) });
    open = null;
  };
  const begin = (issue: number, at: number) => {
    if (open?.issue === issue) return; // the skill loading after the typed `issue <n>` is the same start
    close(at, "next start");
    open = { issue, from: at };
  };
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain) continue;
    const at = Date.parse(j.timestamp);
    if (Number.isNaN(at)) continue;
    last = at;
    if (typeof j.cwd === "string" && cwd === null) cwd = j.cwd;
    const content = j.message?.content;
    if (j.type === "user" && !j.isMeta && j.origin?.kind !== "peer") {
      if (Array.isArray(content) && content.some((p: any) => p?.type === "tool_result")) continue;
      const m = textOf(content).match(START_TYPED);
      if (m) begin(Number(m[1]), at);
      continue;
    }
    if (j.type !== "assistant") continue;
    if (open && STARTING.test(textOf(content))) { close(at, "starting now"); continue; }
    if (!Array.isArray(content)) continue;
    for (const p of content) {
      if (p?.type !== "tool_use") continue;
      if (p.name === "Skill" && p.input?.skill === "yaarjoy-navi-issue-start") {
        const n = String(p.input?.args ?? "").match(/\d+/);
        if (n) begin(Number(n[0]), at);
        continue;
      }
      if (!open || p.name !== "Bash") continue;
      const cmd = String(p.input?.command ?? "");
      if (BODY_AGREED.test(cmd)) close(at, "body agreed");
      else if (PANE_OPEN.test(cmd) && !/^\s*(grep|cat|sed|head|tail|echo)/.test(cmd)) close(at, "pane opened");
      else if (COMMIT.test(cmd)) close(at, "commit");
    }
  }
  close(last, "chat end");
  return out;
}

// The whole text of the last reply Claude gave before `at`, for each wait.
function fullAsks(jsonl: string): { at: number; text: string }[] {
  const out: { at: number; text: string }[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain || j.type !== "assistant") continue;
    const t = textOf(j.message?.content);
    const at = Date.parse(j.timestamp);
    if (t.trim() && !Number.isNaN(at)) out.push({ at, text: t });
  }
  return out;
}

export function questionsIn(jsonl: string, chat: string): StartQuestion[] {
  const checks = startChecksIn(jsonl, chat);
  if (!checks.length) return [];
  const waits = scanChat(jsonl, chat).waits.filter((w) => w.kind !== "permission");
  const replies = fullAsks(jsonl);
  const out: StartQuestion[] = [];
  for (const c of checks) {
    let n = 0;
    for (const w of waits) {
      const askedAt = w.at - w.waitedMs;
      // Asked inside the start check; the answer may come after its end (an answer is what ends some).
      if (askedAt < c.from || askedAt > c.to) continue;
      const before = replies.filter((r) => r.at <= askedAt + 1000).at(-1);
      const asked = w.kind === "question" ? w.asked : (before?.text ?? w.asked);
      out.push({ chat, issue: c.issue, buildPane: c.buildPane, kind: w.kind as "reply" | "question", askedAt, at: w.at, asked, answer: w.answer, n: ++n });
    }
  }
  return out;
}

const istStart = (day: string) => Date.parse(`${day}T00:00:00Z`) - IST;

if (import.meta.main) {
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const since = istStart(arg("--since") ?? "2026-10-28");
  const until = istStart(arg("--until") ?? "2026-11-10") + DAY;
  const { index, text } = readChats(PROJECTS, since);
  const all: StartQuestion[] = [];
  const checks: StartCheck[] = [];
  for (const c of index.chats) {
    if (c.subagentOf || c.chat.includes("/")) continue;
    const jsonl = text.get(c.chat);
    if (!jsonl) continue;
    checks.push(...startChecksIn(jsonl, c.chat).filter((s) => s.from >= since && s.from < until));
    all.push(...questionsIn(jsonl, c.chat).filter((q) => q.askedAt >= since && q.askedAt < until));
  }
  if (process.argv.includes("--summary")) {
    const by = (xs: { buildPane: boolean }[], b: boolean) => xs.filter((x) => x.buildPane === b).length;
    console.log(`start checks: ${by(checks, false)} main, ${by(checks, true)} build pane`);
    console.log(`questions:    ${by(all, false)} main, ${by(all, true)} build pane`);
    const days = new Map<string, number>();
    for (const q of all.filter((q) => !q.buildPane)) days.set(istDay(q.askedAt), (days.get(istDay(q.askedAt)) ?? 0) + 1);
    for (const [d, k] of [...days].sort()) console.log(`  ${d}  ${k}`);
  } else for (const q of all) console.log(JSON.stringify(q));
}
