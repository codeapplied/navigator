// The lint over saved chats after the rollout (#861, parent #852): two things the relay promises, read from the
// raw saved lines (~/.claude/projects), nothing a chat wrote about itself. Free: no Claude usage.
//
//   1. no build asked the job seeker in its pane. A question in a chat started in an issue-<n> worktree (waits.ts:
//      a reply that asks, an AskUserQuestion box, an ask no answer followed) is a finding, unless the rule lets
//      the pane keep it: a password, payment or delete (ask.ts's stop words, typed where it is needed, #860 Q6),
//      or a Submit or Send (CLAUDE.md, Browser: the go-ahead is given in chat).
//   2. no SendMessage carried an answer. A SendMessage by a main chat is a finding when its text names a Question
//      (ID or link) and says more than that, or says what the job seeker answered, said or ticked; a message
//      holding only a Question link or ID is #869's ping: it holds the question, never the answer. The words test
//      is a lint, not a proof: a chat reporting the job seeker's earlier words to another chat shows up too.
//      A wait a relayed message settled in a build chat is counted as well (waits.ts: answeredIn "relay").
//
//   bun scripts/relay/lint.ts [--since ISO]     default: the Question tool's merge, 2026-11-09 11:08 IST
//                                               exit 1 when there is a finding. Reads only.
//
// Tests: bun test scripts/relay/lint.test.ts

import { homedir } from "node:os";
import { join } from "node:path";
import { readChats } from "../chats.ts";
import { scanChat } from "../waits.ts";
import { STOP_WORDS } from "./ask.ts";
import { isBuildChat } from "./replay-refuse.ts";
import { SYSTEM_LIVE } from "./replay.ts";

export interface Finding { rule: "asked in the pane" | "answer by SendMessage" | "answer relayed in"; chat: string; at: number; why: string }

const QID = /\bQ-\d+-[A-Za-z0-9]+\b/;
const LINK = /https:\/\/github\.com\/codeapplied\/navigator\/issues\/\d+#issuecomment-\d+/;
const ANSWERED = /\b(job seeker|they|user)\b[^.\n]{0,40}\b(answered|said|ticked|chose|picked|approved|replied)\b|\b(answer|tick|yes)\b[^.\n]{0,20}\bis\b/i;

// A message holding only Question links or IDs, and the words of a ping around them, carries no answer.
export function isPing(message: string): boolean {
  const rest = message.replace(new RegExp(LINK.source, "g"), " ").replace(new RegExp(QID.source, "g"), " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return rest.split(/\s+/).filter(Boolean).length <= 12 && !ANSWERED.test(message);
}

export function carriesAnswer(message: string): string | null {
  const names = QID.test(message) || LINK.test(message);
  if (names && isPing(message)) return null;
  if (names) return "names a Question and says more than its link";
  return ANSWERED.test(message) ? "says what the job seeker answered" : null;
}

// A pane question the rule lets stay.
export const paneKeeps = (topic: string, asked: string) => STOP_WORDS.some((w) => w.re.test(asked)) || ["secret", "delete", "submit or send"].includes(topic);

export function sendMessages(jsonl: string): { at: number; message: string }[] {
  const out: { at: number; message: string }[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.includes('"SendMessage"')) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.type !== "assistant" || !Array.isArray(j.message?.content)) continue;
    for (const p of j.message.content) {
      if (p?.type === "tool_use" && p.name === "SendMessage" && typeof p.input?.message === "string") out.push({ at: Date.parse(j.timestamp), message: p.input.message });
    }
  }
  return out;
}

export function lint(since: number, root = join(homedir(), ".claude", "projects")): { findings: Finding[]; builds: number; asks: number; sends: number } {
  const { index, text } = readChats(root, since - 86_400_000);
  const findings: Finding[] = [];
  let builds = 0, asks = 0, sends = 0;
  for (const c of index.chats) {
    if (c.subagentOf) continue;
    const jsonl = text.get(c.chat)!;
    if (isBuildChat(c.cwd)) {
      const s = scanChat(jsonl, c.chat);
      const live = [...s.waits.filter((w) => w.kind !== "permission").map((w) => ({ ...w, askedAt: w.at - w.waitedMs })), ...s.unanswered.map((u) => ({ ...u, askedAt: u.at, answeredIn: "this pane" as const }))].filter((w) => w.askedAt >= since);
      if (live.length || s.waits.some((w) => w.at >= since)) builds++;
      for (const w of live) {
        if (w.answeredIn === "relay" || w.answeredIn === "other relay") findings.push({ rule: "answer relayed in", chat: c.chat, at: w.askedAt, why: `a ${w.answeredIn} message settled "${w.topic}"` });
        asks++;
        if (!paneKeeps(w.topic, w.asked)) findings.push({ rule: "asked in the pane", chat: c.chat, at: w.askedAt, why: `topic "${w.topic}"` });
      }
    }
    for (const m of sendMessages(jsonl)) {
      if (m.at < since) continue;
      sends++;
      const why = carriesAnswer(m.message);
      if (why) findings.push({ rule: "answer by SendMessage", chat: c.chat, at: m.at, why });
    }
  }
  return { findings, builds, asks, sends };
}

const ist = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 16).replace("T", " ");

if (import.meta.main) {
  const si = Bun.argv.indexOf("--since");
  const since = si >= 0 ? Date.parse(Bun.argv[si + 1]) : SYSTEM_LIVE;
  const r = lint(since);
  console.log(`since ${ist(since)} IST: ${r.builds} build chats asked ${r.asks} questions; ${r.sends} SendMessages by main chats`);
  const by = new Map<string, number>();
  for (const f of r.findings) by.set(f.rule, (by.get(f.rule) ?? 0) + 1);
  console.log("| Rule | Findings |\n|---|---|\n" + ["asked in the pane", "answer by SendMessage", "answer relayed in"].map((k) => `| ${k} | ${by.get(k) ?? 0} |`).join("\n"));
  for (const f of r.findings) console.log(`${ist(f.at)} IST · chat ${f.chat.slice(0, 8)} · ${f.rule}: ${f.why}`);
  process.exit(r.findings.length ? 1 : 0);
}
