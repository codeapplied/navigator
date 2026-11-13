// The replay by authority (#896, parent #895): every question a child chat (one another chat started,
// chats.ts) put to the job seeker in a window, sorted by #822's rights into what its parent could have
// settled alone, settled then told, or had to ask the job seeker, and set beside how the job seeker
// answered. Free: no Claude usage. Counts only by default; --list prints one bucket's rows for a local
// spot-check, never for posting.
//
// Sorting: waits.ts's topic, through replay-refuse.ts's topic-to-kind table, to ask.ts's KINDS right:
//   parent alone       the kind's right is Alone (how, start, merge)
//   parent then tell   Act then tell (GitHub housekeeping)
//   ask the job seeker every Waits kind, and any question with a password, payment or delete word
//   no kind            "other question": the chat's words don't say, so it is counted apart
// Not judge(): it lumps Alone with the Waits kinds a tick can't answer. Not waits.ts's rightOf(): it calls a
// start check Alone only when the box was taken, which would count agreement into the sort.
//
// How the job seeker answered, first match wins:
//   relay        another chat's message answered it, not a line typed in the pane
//   asked back   the answer asks back ("unclear", "why…?"): the ask wasn't clear
//   agree        the answer took the child's suggestion (its Reply with box, a "(Recommended)" option)
//   own words    a suggestion was offered and the answer was something else
//   no suggestion nothing was offered to take
//   no answer    the ask stood when the chat's file ends
// "Agree" assumes the parent would have picked what the child suggested: the parent sees more, so this is a
// floor on what it would have got right, not a measure of it.
//
// Permission prompts are no question (auto mode answers them), as in replay.ts.
//
//   bun scripts/relay/replay-authority.ts [--days N] [--list "<bucket>" | --hand scripts/relay/fixtures/896-hand-labels.json]
//
// Tests: bun test scripts/relay/replay-authority.test.ts

import { homedir } from "node:os";
import { join } from "node:path";
import { readChats } from "../chats.ts";
import { WINDOW_DAYS, askedBack, scanChat, type Wait } from "../waits.ts";
import { KINDS, STOP_WORDS } from "./ask.ts";
import { TOPIC_KIND } from "./replay-refuse.ts";

const DAY = 86_400_000;

export const BUCKETS = ["parent alone", "parent then tell", "ask the job seeker", "no kind"] as const;
export type Bucket = (typeof BUCKETS)[number];
export const ANSWERS = ["agree", "own words", "no suggestion", "asked back", "relay", "no answer"] as const;
export type Answer = (typeof ANSWERS)[number];

export function bucketOf(topic: string, asked: string): { bucket: Bucket; by: string } {
  const kind = TOPIC_KIND[topic];
  if (!kind) return { bucket: "no kind", by: topic };
  const word = STOP_WORDS.find((w) => w.re.test(asked));
  if (word) return { bucket: "ask the job seeker", by: `${word.what} words` };
  const right = KINDS[kind].right;
  return { bucket: right === "Alone" ? "parent alone" : right === "Act then tell" ? "parent then tell" : "ask the job seeker", by: `kind ${kind}` };
}

export function answerOf(w: Pick<Wait, "answer" | "answeredIn" | "tookSuggestion"> | null): Answer {
  if (!w) return "no answer";
  if (w.answeredIn !== "this pane") return "relay";
  if (askedBack(w.answer)) return "asked back";
  return w.tookSuggestion === null ? "no suggestion" : w.tookSuggestion ? "agree" : "own words";
}

export interface ChildQ { chat: string; askedAt: number; topic: string; asked: string; answer: string | null; bucket: Bucket; by: string; how: Answer }

export function childQuestion(chat: string, w: Wait | { topic: string; asked: string; at: number }, answered: boolean): ChildQ {
  const { bucket, by } = bucketOf(w.topic, w.asked);
  const a = answered ? (w as Wait) : null;
  return { chat, askedAt: a ? a.at - a.waitedMs : w.at, topic: w.topic, asked: w.asked, answer: a?.answer ?? null, bucket, by, how: answerOf(a) };
}

export function load(since: number, until: number, root = join(homedir(), ".claude", "projects")): ChildQ[] {
  // A day wider, so a parent that began before the window still links to its child.
  const { index, text } = readChats(root, since - DAY);
  const out: ChildQ[] = [];
  for (const c of index.chats) {
    if (c.subagentOf || !index.links.has(c.chat)) continue;
    const s = scanChat(text.get(c.chat) ?? "", c.chat);
    for (const w of s.waits) if (w.kind !== "permission") out.push(childQuestion(c.chat, w, true));
    for (const u of s.unanswered) out.push(childQuestion(c.chat, u, false));
  }
  return once(out.filter((q) => q.askedAt >= since && q.askedAt < until)).sort((a, b) => a.askedAt - b.askedAt);
}

// A resumed chat starts a new file holding the old one's lines (490 message ids shared by two #776 files),
// so the same question shows in both: keep it once, by when it was asked and what it said.
export function once(qs: ChildQ[]): ChildQ[] {
  const seen = new Set<string>();
  return qs.filter((q) => {
    const k = `${q.askedAt}\n${q.asked}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// Rows: bucket; columns: how the job seeker answered. Agreement = agree / (agree + own words).
export function table(qs: ChildQ[]): string[] {
  const out = [`| Bucket | Questions | ${ANSWERS.join(" | ")} | Agreement |`, `|---|---|${ANSWERS.map(() => "---|").join("")}---|`];
  const row = (name: string, xs: ChildQ[]) => {
    const n = (a: Answer) => xs.filter((q) => q.how === a).length;
    const judged = n("agree") + n("own words");
    return `| ${name} | ${xs.length} | ${ANSWERS.map(n).join(" | ")} | ${judged ? `${n("agree")}/${judged} (${Math.round((100 * n("agree")) / judged)}%)` : "-"} |`;
  };
  for (const b of BUCKETS) out.push(row(b, qs.filter((q) => q.bucket === b)));
  out.push(row("all", qs));
  return out;
}

// Inside the two parent buckets, by what put each question there.
export function byKind(qs: ChildQ[]): string[] {
  const out = ["| Bucket · by | Questions | agree | own words |", "|---|---|---|---|"];
  const groups = new Map<string, ChildQ[]>();
  for (const q of qs) groups.set(`${q.bucket} · ${q.by}`, [...(groups.get(`${q.bucket} · ${q.by}`) ?? []), q]);
  for (const [k, xs] of [...groups].sort((a, b) => b[1].length - a[1].length))
    out.push(`| ${k} | ${xs.length} | ${xs.filter((q) => q.how === "agree").length} | ${xs.filter((q) => q.how === "own words").length} |`);
  return out;
}

// Hand labels (#896): a reader's sort of the rows the keyword sort put in the parent buckets or in no kind,
// keyed by chat id (8 characters) and IST minute, no chat text. The job seeker's bucket wasn't read. The keyword sort beside it shows how far a
// parent could trust it; rows with no label weren't read.
export interface HandLabel { chat: string; at: string; label: Exclude<Bucket, "no kind"> }
const istMinute = (at: number) => new Date(at + 5.5 * 3_600_000).toISOString().slice(0, 16);
export function handSort(qs: ChildQ[], labels: HandLabel[]): string[] {
  // Only the buckets that were read take a label, and each label once: a chat can ask twice in one minute.
  const by = new Map(labels.map((l) => [`${l.chat} ${l.at}`, l.label]));
  const read = qs.flatMap((q) => {
    if (q.bucket === "ask the job seeker") return [];
    const k = `${q.chat.slice(0, 8)} ${istMinute(q.askedAt)}`;
    const hand = by.get(k);
    if (!hand) return [];
    by.delete(k);
    return [{ q, hand }];
  });
  const out = ["| Keyword sort → hand sort | parent alone | parent then tell | ask the job seeker |", "|---|---|---|---|"];
  for (const b of BUCKETS) {
    const xs = read.filter((r) => r.q.bucket === b);
    if (xs.length) out.push(`| ${b} | ${(["parent alone", "parent then tell", "ask the job seeker"] as const).map((h) => xs.filter((r) => r.hand === h).length).join(" | ")} |`);
  }
  out.push("", `Read by hand: ${read.length} of ${qs.length}`, "");
  const hq = (["parent alone", "parent then tell", "ask the job seeker"] as const).flatMap((h) => {
    const t = table(read.filter((r) => r.hand === h).map((r) => ({ ...r.q, bucket: h })));
    return t.filter((l) => l.startsWith(`| ${h} `));
  });
  return [...out, ...table([]).slice(0, 2), ...hq];
}

if (import.meta.main) {
  const arg = (k: string) => (Bun.argv.includes(k) ? Bun.argv[Bun.argv.indexOf(k) + 1] : undefined);
  const days = Number(arg("--days") ?? WINDOW_DAYS);
  const until = Date.now();
  const qs = load(until - days * DAY, until);
  const list = arg("--list");
  const hand = arg("--hand");
  if (hand) {
    for (const l of handSort(qs, await Bun.file(hand).json())) console.log(l);
  } else if (list) {
    const one = (s: string, n: number) => s.replace(/\s+/g, " ").slice(-n);
    for (const q of qs.filter((q) => q.bucket === list))
      console.log(`${new Date(q.askedAt + 5.5 * 3_600_000).toISOString().slice(0, 16)} ${q.chat.slice(0, 8)} · ${q.by} · ${q.how} · asked: …${one(q.asked, 160)} · answer: ${one(q.answer ?? "-", 80)}`);
  } else {
    console.log(`${qs.length} questions in ${new Set(qs.map((q) => q.chat)).size} child chats, last ${days} days (permission prompts left out)\n`);
    for (const l of table(qs)) console.log(l);
    console.log("");
    for (const l of byKind(qs)) console.log(l);
  }
}
