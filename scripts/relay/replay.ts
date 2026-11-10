// The replay (#861, parent #852): every question a build chat put to the job seeker in a window, read from the
// raw saved chats (~/.claude/projects), sorted by what the Question system (#864, merged 2026-11-09 11:08 IST)
// would have done with it, before and after that merge. Free: no Claude usage. Counts only; no chat text printed.
//
// A question is what waits.ts finds in a chat started in an issue-<n> worktree (a reply that asks, an
// AskUserQuestion box, or an ask no answer followed): subagents and permission prompts are no question. Its
// kind is replay-refuse.ts's: waits.ts's topic through a fixed table, then ask.ts's rule. Where the chat's own
// words are the only thing to go by, the count says so: "no kind" is left alone, neither removed nor routed.
//
//   removed   the rule stops it (Alone, Act then tell, a password, payment or delete): the build decides or the
//             job seeker types it in the pane, so no Question is posted. Minutes saved: the time it waited, when answered (an upper bound: it includes
//             nights and breaks, so the median sits beside the total).
//   asked     the rule lets it through: it becomes a Question on the issue.
//   grouped   asked, and the same chat asked another within 10 min before it: one comment can hold both, so one
//             fewer post and notification.
//   routed    asked, in a chat another chat started (chats.ts, from the saved launch commands): its answer reaches
//             the build as a tick on GitHub instead of through the parent chat.
//   closed    asked, and no answer ever followed in the saved chat: before, it hung until the chat ended; now it
//             ends at its expiry (24 h at most) with a Stopped at note.
//
//   bun scripts/relay/replay.ts [--since ISO] [--until ISO]    default 2026-10-27 to 2026-11-10 (IST days)
//
// Tests: bun test scripts/relay/replay.test.ts

import { homedir } from "node:os";
import { join } from "node:path";
import { readChats } from "../chats.ts";
import { scanChat } from "../waits.ts";
import { isBuildChat, judge } from "./replay-refuse.ts";

export const SYSTEM_LIVE = Date.parse("2026-11-09T11:08:14+05:30");
const GROUP_MS = 10 * 60_000;

export interface Q { chat: string; askedAt: number; waitedMs: number | null; topic: string; asked: string; routed: boolean; relayed: boolean }
export interface Tally { total: number; removed: number; noKind: number; asked: number; grouped: number; routed: number; closed: number; minutesSaved: number; medianSaved: number; minutesMoved: number; relayedBefore: number }

export function tally(qs: Q[]): Tally {
  const t: Tally = { total: qs.length, removed: 0, noKind: 0, asked: 0, grouped: 0, routed: 0, closed: 0, minutesSaved: 0, medianSaved: 0, minutesMoved: 0, relayedBefore: 0 };
  const lastAsked = new Map<string, number>();
  const saved: number[] = [];
  for (const q of [...qs].sort((a, b) => a.askedAt - b.askedAt)) {
    const o = judge(q.topic, q.asked);
    if (o.verdict === "no kind") { t.noKind++; continue; }
    const mins = q.waitedMs === null ? 0 : q.waitedMs / 60_000;
    if (o.verdict === "stopped") { t.removed++; t.minutesSaved += mins; if (q.waitedMs !== null) saved.push(mins); continue; }
    t.asked++;
    t.minutesMoved += mins;
    const prev = lastAsked.get(q.chat);
    if (prev !== undefined && q.askedAt - prev <= GROUP_MS) t.grouped++;
    lastAsked.set(q.chat, q.askedAt);
    if (q.routed) { t.routed++; if (q.relayed) t.relayedBefore++; }
    if (q.waitedMs === null) t.closed++;
  }
  saved.sort((a, b) => a - b);
  t.medianSaved = saved.length ? Math.round(saved[Math.floor(saved.length / 2)] * 10) / 10 : 0;
  t.minutesSaved = Math.round(t.minutesSaved);
  t.minutesMoved = Math.round(t.minutesMoved);
  return t;
}

export function load(since: number, until: number, root = join(homedir(), ".claude", "projects")): Q[] {
  const { index, text } = readChats(root, since - 86_400_000);
  const out: Q[] = [];
  for (const c of index.chats) {
    if (c.subagentOf || !isBuildChat(c.cwd)) continue;
    const s = scanChat(text.get(c.chat)!, c.chat);
    const routed = index.links.has(c.chat);
    for (const w of s.waits) if (w.kind !== "permission") out.push({ chat: c.chat, askedAt: w.at - w.waitedMs, waitedMs: w.waitedMs, topic: w.topic, asked: w.asked, routed, relayed: w.answeredIn !== "this pane" });
    for (const u of s.unanswered) out.push({ chat: c.chat, askedAt: u.at, waitedMs: null, topic: u.topic, asked: u.asked, routed, relayed: false });
  }
  return out.filter((q) => q.askedAt >= since && q.askedAt < until);
}

const row = (name: string, t: Tally) => `| ${name} | ${t.total} | ${t.removed} | ${t.asked} | ${t.grouped} | ${t.routed} (${t.relayedBefore} answered by relay then) | ${t.closed} | ${t.noKind} | ${t.minutesSaved} (${t.medianSaved}) | ${t.minutesMoved} |`;

if (import.meta.main) {
  const arg = (k: string, d: string) => (Bun.argv.includes(k) ? Bun.argv[Bun.argv.indexOf(k) + 1] : d);
  const since = Date.parse(arg("--since", "2026-10-27T00:00:00+05:30"));
  const until = Date.parse(arg("--until", "2026-11-11T00:00:00+05:30"));
  const qs = load(since, until);
  const before = qs.filter((q) => q.askedAt < SYSTEM_LIVE);
  const after = qs.filter((q) => q.askedAt >= SYSTEM_LIVE);
  console.log(`${qs.length} questions in ${new Set(qs.map((q) => q.chat)).size} build chats, ${arg("--since", "2026-10-27")} to ${arg("--until", "2026-11-11")} (IST)`);
  console.log("| Period | Questions | Removed | Asked | Grouped | Routed | Closed | No kind | Minutes saved (median) | Minutes moved to GitHub |\n|---|---|---|---|---|---|---|---|---|---|");
  console.log(row("before the Question system (to 9 Nov 11:08 IST)", tally(before)));
  console.log(row("after it", tally(after)));
  console.log(row("whole window", tally(qs)));
}
