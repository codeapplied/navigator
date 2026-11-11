// The stall audit (#898, parent #895): every time a child chat asked the job seeker in its own pane, and how
// long they were kept waiting, by kind of ask, before and after a cutoff (the rollout of "children never ask in
// their own pane"). Read from the raw saved chats (~/.claude/projects), nothing a chat wrote about itself. Free:
// no Claude usage. Counts only; no chat text printed.
//
// A child is a chat another chat launched (chats.ts's startedBy: the parent's launch command named it), or one
// started in an issue-<n> worktree: the folder alone misses a grandchild opened by a main chat (#895's main-823).
// An ask is what waits.ts finds there (a reply that asks, an AskUserQuestion box, an ask no answer followed);
// permission prompts are no ask. Each lands in one column:
//
//   kept     the pane keeps it: a password, payment, secret or delete (ask.ts's stop words), or a Submit or Send
//            (CLAUDE.md, Browser): typed only where it is needed (#860 Q6, #895)
//   /exit    the closing /exit box (#520): the parent types it now (family.ts exit, #883), so it is counted apart,
//            not as a stall a parent could have answered
//   up       everything else: after the rollout it goes to the parent, so the after count is 0
//
// After the cutoff, only chats started after it count: a chat already running loaded the old rule and may still
// ask in its pane. Their asks are listed apart ("old chats"), never mixed into the after count.
//
// Minutes lost: from the ask to the answer typed in the pane (an upper bound: nights and breaks count). A saved
// chat resumed into a second file repeats its lines; an ask seen twice (same moment, same words) counts once.
//
//   bun scripts/relay/stall.ts --cutoff <ISO> [--days N]   N days before the cutoff, and from it to now
//   bun scripts/relay/stall.ts --cutoff <ISO> --list       each "up" ask after the cutoff: time, chat, kind

import { homedir } from "node:os";
import { join } from "node:path";
import { readChats, type ChatIndex } from "../chats.ts";
import { scanChat } from "../waits.ts";
import { STOP_WORDS } from "./ask.ts";
import { isBuildChat } from "./replay-refuse.ts";

// A pane question the rule lets stay.
export const paneKeeps = (topic: string, asked: string) => STOP_WORDS.some((w) => w.re.test(asked)) || ["secret", "delete", "submit or send"].includes(topic);

export type Column = "kept" | "/exit" | "up";
export interface Ask { chat: string; topic: string; asked: string; askedAt: number; waitedMs: number; answered: boolean; chatFirst?: number }

export function columnOf(a: { topic: string; asked: string }): Column {
  if (a.topic === "next issue or /exit") return "/exit";
  if (paneKeeps(a.topic, a.asked)) return "kept";
  return "up";
}

export const isChild = (chat: string, cwd: string | null, index: Pick<ChatIndex, "links">) =>
  index.links.get(chat)?.via === "launch" || (cwd !== null && isBuildChat(cwd));

// Every ask in a child chat, at most once per moment and wording.
export function asksIn(jsonl: string, chat: string): Ask[] {
  const s = scanChat(jsonl, chat);
  return [
    ...s.waits.filter((w) => w.kind !== "permission").map((w) => ({ chat, topic: w.topic, asked: w.asked, askedAt: w.at - w.waitedMs, waitedMs: w.waitedMs, answered: true })),
    ...s.unanswered.map((u) => ({ chat, topic: u.topic, asked: u.asked, askedAt: u.at, waitedMs: 0, answered: false })),
  ];
}

export function dedupe(asks: Ask[]): Ask[] {
  const seen = new Set<string>();
  return asks.filter((a) => {
    const k = `${Math.round(a.askedAt / 1000)}|${a.asked}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const mins = (ms: number) => Math.round(ms / 60_000);

export interface Side { asks: number; minutes: number; byColumn: Record<Column, number>; byKind: Map<string, { n: number; ms: number[] }> }
export function side(asks: Ask[]): Side {
  const byColumn: Record<Column, number> = { kept: 0, "/exit": 0, up: 0 };
  const byKind = new Map<string, { n: number; ms: number[] }>();
  for (const a of asks) {
    const col = columnOf(a);
    byColumn[col]++;
    const key = col === "up" ? a.topic : col === "kept" ? `kept: ${a.topic}` : "/exit box";
    const k = byKind.get(key) ?? { n: 0, ms: [] };
    k.n++;
    if (a.answered) k.ms.push(a.waitedMs);
    byKind.set(key, k);
  }
  return { asks: asks.length, minutes: mins(asks.reduce((s, a) => s + a.waitedMs, 0)), byColumn, byKind };
}

export function table(before: Side, after: Side, labels: [string, string]): string[] {
  const kinds = [...new Set([...before.byKind.keys(), ...after.byKind.keys()])].sort((a, b) => (before.byKind.get(b)?.n ?? 0) - (before.byKind.get(a)?.n ?? 0));
  const cell = (s: Side, k: string) => {
    const r = s.byKind.get(k);
    return r ? `${r.n} | ${mins(r.ms.reduce((x, y) => x + y, 0))} | ${mins(median(r.ms))}` : "0 | 0 | -";
  };
  return [
    `| Kind of ask | ${labels[0]}: asks | min lost | median min | ${labels[1]}: asks | min lost | median min |`, "|---|---|---|---|---|---|---|",
    ...kinds.map((k) => `| ${k} | ${cell(before, k)} | ${cell(after, k)} |`),
    "",
    `| Column | ${labels[0]} | ${labels[1]} |`, "|---|---|---|",
    `| up: a parent could have answered | ${before.byColumn.up} | ${after.byColumn.up} |`,
    `| kept: password, payment, secret, delete, Submit or Send | ${before.byColumn.kept} | ${after.byColumn.kept} |`,
    `| /exit box | ${before.byColumn["/exit"]} | ${after.byColumn["/exit"]} |`,
    `| all asks in a child's pane | ${before.asks} | ${after.asks} |`,
    `| minutes lost, all | ${before.minutes} | ${after.minutes} |`,
  ];
}

export function audit(cutoff: number, days: number, root = join(homedir(), ".claude", "projects"), now = Date.now()) {
  const from = cutoff - days * 86_400_000;
  const { index, text } = readChats(root, from - 30 * 86_400_000);
  const all: Ask[] = [];
  for (const c of index.chats) {
    if (c.subagentOf || !isChild(c.chat, c.cwd, index)) continue;
    all.push(...asksIn(text.get(c.chat) ?? "", c.chat).map((a) => ({ ...a, chatFirst: c.first })));
  }
  return split(dedupe(all.filter((a) => a.askedAt >= from && a.askedAt <= now).sort((a, b) => a.askedAt - b.askedAt)), cutoff);
}

export function split(asks: Ask[], cutoff: number) {
  const later = asks.filter((a) => a.askedAt >= cutoff);
  return { before: asks.filter((a) => a.askedAt < cutoff), after: later.filter((a) => (a.chatFirst ?? 0) >= cutoff), oldChats: later.filter((a) => (a.chatFirst ?? 0) < cutoff) };
}

const ist = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 16).replace("T", " ");

if (import.meta.main) {
  const arg = (f: string) => { const i = Bun.argv.indexOf(f); return i >= 0 ? Bun.argv[i + 1] : undefined; };
  const cutoff = Date.parse(arg("--cutoff") ?? "");
  if (Number.isNaN(cutoff)) {
    console.error("usage: bun scripts/relay/stall.ts --cutoff <ISO> [--days N] [--list]");
    process.exit(2);
  }
  const days = Number(arg("--days") ?? 14);
  const r = audit(cutoff, days);
  if (Bun.argv.includes("--list")) {
    for (const a of r.after.filter((a) => columnOf(a) === "up")) console.log(`${ist(a.askedAt)} IST · chat ${a.chat.slice(0, 8)} · ${a.topic}${a.answered ? ` · ${mins(a.waitedMs)} min` : " · unanswered"}`);
  } else {
    console.log(`Asks in a child's own pane: ${days} days before ${ist(cutoff)} IST, and from then to ${ist(Date.now())} IST`);
    console.log("");
    for (const l of table(side(r.before), side(r.after), ["before", "after"])) console.log(l);
    const old = side(r.oldChats);
    console.log(`\nChats started before the cutoff that asked after it (old rule loaded, not in the after count): ${new Set(r.oldChats.map((a) => a.chat)).size} chats, ${old.asks} asks, ${old.byColumn.up} of them up`);
  }
  process.exit(r.after.some((a) => columnOf(a) === "up") ? 1 : 0);
}
