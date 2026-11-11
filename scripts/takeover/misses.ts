// Every issue start or takeover in a window, from the saved chats (#855, Done when box 3): what the chat read
// before it first acted, what that first action was, and each message where the job seeker corrected it or
// repeated a decision. Free: no Claude usage. A correction is found by its words (CORRECTION, below), so the
// list is candidates: the labellers sort each by cause. Output: JSON lines, one per start; --summary counts.
//
//   bun scripts/takeover/misses.ts [--since YYYY-MM-DD] [--until YYYY-MM-DD] [--summary]
//                                  default 2026-10-28 to 2026-11-10 (IST days, both included)
//
// Tests: bun test scripts/takeover/misses.test.ts

import { readChats, textOf } from "../chats.ts";
import { PROJECTS } from "../slips.ts";
import { startChecksIn } from "./start-questions.ts";

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;

// The job seeker telling Claude it missed, misread or re-asked something.
export const CORRECTION = /\b(i (already|just) (said|told|answered|decided|wrote)|already (said|decided|answered|agreed|in the issue|written|there)|as i said|i said\b|not what i (asked|meant|said)|that'?s not|you (missed|forgot|skipped|didn'?t read|ignored|misread)|read (the|it) again|did you (read|check|see)|why (are|did) you (ask|asking)|wrong\b|no,? (i|that|not|it)\b|again\?|instead of)/i;

export interface Read { tool: string; what: string }
export interface Correction { at: number; text: string; after: string }
export interface Takeover {
  chat: string; issue: number; buildPane: boolean; from: number;
  reads: Read[]; // tool calls before the first action
  firstAction: Read | null; // first Edit, Write or Bash that changes something (CHANGES), the claim aside
  firstReply: string; // Claude's first reply of 200 characters or more: its read-back of the issue
  corrections: Correction[];
}

// A Bash command that changes the work: a commit or push, a post or edit on GitHub, a pane opened, a Question
// posted, a file moved or removed. The board claim (`gh-project start`) is the start itself, not its first act.
export const CHANGES = /\bgit\s+(-C\s+\S+\s+)?(commit|push|switch -c|checkout -b|merge|rebase|reset)\b|\bgh\s+(issue|pr)\s+(comment|edit|create|close|reopen|merge|review)\b|\bgh\s+api\b.*(-X\s*(POST|PATCH|PUT|DELETE)|--method)|gh-project\s+(?!start\b|items\b|--help)\w+|issue-window\.sh\s+open|relay\/ask\.ts\s+post|\btrash-put\b|\brm\s+-|\bmv\s|decision-log\.ts add|\bsqlite3\b(?!.*-readonly)/;
const ACTS = new Set(["Edit", "Write", "NotebookEdit"]);

export function whatOf(p: any): string {
  const i = p.input ?? {};
  return String(i.command ?? i.file_path ?? i.skill ?? i.pattern ?? i.url ?? i.description ?? "").slice(0, 160);
}

export function takeoversIn(jsonl: string, chat: string): Takeover[] {
  const starts = startChecksIn(jsonl, chat);
  if (!starts.length) return [];
  const lines: any[] = [];
  for (const l of jsonl.split("\n")) {
    if (!l.trim()) continue;
    try { const j = JSON.parse(l); if (!j.isSidechain && !Number.isNaN(Date.parse(j.timestamp))) lines.push(j); } catch {}
  }
  return starts.map((s, k) => {
    const until = starts[k + 1]?.from ?? Infinity;
    const t: Takeover = { chat, issue: s.issue, buildPane: s.buildPane, from: s.from, reads: [], firstAction: null, firstReply: "", corrections: [] };
    let lastSaid = "";
    for (const j of lines) {
      const at = Date.parse(j.timestamp);
      if (at < s.from || at >= until) continue;
      const content = j.message?.content;
      if (j.type === "assistant") {
        const text = textOf(content);
        if (text.trim()) lastSaid = text;
        if (!t.firstReply && text.trim().length >= 200) t.firstReply = text.slice(0, 3000);
        if (!Array.isArray(content)) continue;
        for (const p of content) {
          if (p?.type !== "tool_use" || t.firstAction) continue;
          const r = { tool: p.name, what: whatOf(p) };
          if (ACTS.has(p.name) || (p.name === "Bash" && CHANGES.test(String(p.input?.command ?? "")))) t.firstAction = r;
          else t.reads.push(r);
        }
        continue;
      }
      if (j.type !== "user" || j.isMeta || j.origin?.kind !== "human") continue;
      if (Array.isArray(content) && content.some((p: any) => p?.type === "tool_result")) continue;
      const text = textOf(content).trim();
      if (text && CORRECTION.test(text)) t.corrections.push({ at, text: text.slice(0, 1500), after: lastSaid.slice(-1500) });
    }
    return t;
  });
}

const istStart = (day: string) => Date.parse(`${day}T00:00:00Z`) - IST;

if (import.meta.main) {
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const since = istStart(arg("--since") ?? "2026-10-28");
  const until = istStart(arg("--until") ?? "2026-11-10") + DAY;
  const { index, text } = readChats(PROJECTS, since);
  const all: Takeover[] = [];
  for (const c of index.chats) {
    if (c.chat.includes("/")) continue;
    const jsonl = text.get(c.chat);
    if (jsonl) all.push(...takeoversIn(jsonl, c.chat).filter((t) => t.from >= since && t.from < until));
  }
  if (process.argv.includes("--summary")) {
    for (const b of [false, true]) {
      const xs = all.filter((t) => t.buildPane === b);
      const first = new Map<string, number>();
      for (const t of xs) { const k = t.firstAction?.tool ?? "none"; first.set(k, (first.get(k) ?? 0) + 1); }
      console.log(`${b ? "build pane" : "main"}: ${xs.length} starts, ${xs.reduce((s, t) => s + t.corrections.length, 0)} correction candidates, ` +
        `median reads before acting ${[...xs.map((t) => t.reads.length)].sort((a, b) => a - b)[xs.length >> 1] ?? 0}; first action by tool ${JSON.stringify(Object.fromEntries(first))}`);
    }
  } else for (const t of all) console.log(JSON.stringify(t));
}
