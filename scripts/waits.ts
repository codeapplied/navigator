// Lists every time a chat waited on the job seeker, from the saved chats, so the
// decision-rights list (docs/agents/decision-rights.md) rests on the record of
// real waits, not a guess (#822). Free: no Claude usage. Three kinds of wait:
//   reply       Claude's reply asked something (a Reply with box, a My pick line
//               or a closing question) and the job seeker typed or accepted the answer
//   question    an AskUserQuestion box, from shown to answered
//   permission  a permission prompt the job seeker answered
// A message typed while Claude was still working (`queued`), an ask typed in by
// a pane (`sdk`), and a new ask after a reply that asked nothing are no wait.
// Subagent chats never wait on the job seeker and are skipped.
//
// Default output: per topic (count, total and median wait, how often the answer
// was Claude's suggestion), then per IST day, for #821's before/after check.
// --list prints each wait, --json the raw list.
//
// --started lists the waits in chats another chat started (#850): who started it, whose call
// it was under decision-rights.md, where it was answered. --relays lists every message
// another chat relayed in, with its sender, verified process id and the typed line it repeats.
//
// Run: bun scripts/waits.ts [--days N] [--list | --json | --started | --relays [--json]]

import { PROJECTS } from "./slips.ts";
import { matchTyped, readChats, relayOf, relaysIn, sendersOf, textOf, typedIn, norm, type ChatIndex, type Relay, type Typed } from "./chats.ts";

export { norm };

const DAY = 86_400_000;
export const WINDOW_DAYS = 14;
const IST = 5.5 * 3_600_000;

export type WaitKind = "reply" | "question" | "permission";
export interface Wait {
  chat: string;
  kind: WaitKind;
  topic: string;
  asked: string;
  answer: string;
  at: number; // when the job seeker answered
  waitedMs: number;
  // true: the answer was Claude's suggestion (a Reply with box, an accepted
  // prompt suggestion, a "(Recommended)" option, a yes to a prompt); null: none was offered.
  tookSuggestion: boolean | null;
  // "this pane": the job seeker typed or picked the answer in this chat. "relay":
  // another chat's message that quotes words arrived while the ask stood and the chat
  // went on without a typed answer. "other relay": the same, but the message quotes
  // nothing, so it may be news or a new task, not an answer (#850).
  answeredIn: "this pane" | "relay" | "other relay";
  // A message another chat relayed in while the ask stood, typed answer or not.
  relay?: { at: number; fromName: string | null; verifiedPeerPid: number | null; words: string };
}

// An ask that no answer followed before the chat's file ends.
export interface Unanswered { chat: string; topic: string; asked: string; at: number }

// Topics, first match wins: the ones that stay the job seeker's come first, so
// a Submit question isn't counted as a plain pick.
const TOPICS: [string, RegExp][] = [
  ["start check", /ready to start|start check|\bsay go\b|rewrite #?\d*\W*s? body/i],
  ["submit or send", /\bsubmit\b|\bsend\b[^.\n]{0,30}\b(email|application|outreach|cover letter|proposal)\b/i],
  ["install", /\binstall/i],
  ["secret", /\b(token|password|api key)\b/i],
  ["delete", /\b(delete|trash)\b/i],
  ["next issue or /exit", /\/exit\b|\bnew tab\b|\btype `?issue \d+/i],
  ["question round", /\banswer the \d+|\byes,? (to )?all\b|\b\d+ questions\b|\byour answers\b|\b(two|three|four|five) answers\b|\bround \d\b|```[^`]*\b\d[:.] [^`]*```/i],
  // A bare "go" box is a start check only once the higher-stakes topics are ruled out.
  ["start check", /```[^`]*\bgo\b[^`]*```/i],
  ["merge", /\bmerge\b/i],
  ["GitHub post or close", /\b(file|close|comment|post|label)\b[^.\n]{0,40}(issue|#\d+|github)|\bfile (it|this|them|these)\b/i],
  ["save", /\b(save|record|log)\b|\bwrite\b[^.\n]{0,30}\b(db|database|portfolio|file)\b/i],
  ["job seeker's own step", /\bdo (steps?|these|those|that)\b|\bclick\b|\btell me (what|whether)|\bsay "?done|\bswitched\b|\bon the laptop\b/i],
  ["pick among options", /^\s*\**[A-D]\**[).:]\s|\boption [A-D]\b|`[A-D]`|\breply [A-D]\b|\b[A-D] or [A-D]\b|\bpick\b|\bwhich\b/im],
  ["go-ahead on a change", /\bsay yes\b|\byour (yes|ok|go)\b|\bon (your )?(yes|ok|go)\b|\bship\b|\bfix\b|```\s*yes/i],
];
export function topicOf(text: string): string {
  return TOPICS.find(([, r]) => r.test(text))?.[0] ?? "other question";
}

// The part of a reply that asks: from its Next move (or Reply with) line on,
// else its last 600 characters. The rest of a reply reports, and its words
// ("deleted", "sent") would sort the ask wrongly.
export function askPart(text: string): string {
  const at = text.search(/next move|reply with/i);
  return at >= 0 ? text.slice(at) : text.slice(-600);
}

// The replies Claude suggested: code boxes under a "Reply with" line (replies before
// 2026-12-26), else the pick in a `My pick: **X**` line, which replaced the box then
// (the reply rules, Next move).
export function suggestedReplies(text: string): string[] {
  const at = text.search(/reply with/i);
  // "reply with" in plain prose, with no box after it, falls through to the pick.
  const boxes = at >= 0 ? [...text.slice(at).matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1].trim()) : [];
  if (boxes.length) return boxes;
  // The rules fix `My pick: **X**`; bold around the whole line, or none, is read too.
  return [...text.matchAll(/my pick:\**[ \t]*\**([^*\n]+?)\**[ \t]*(?:[.,;|]|\n|$)/gi)].map((m) => m[1].trim());
}

// The answer took the box when, case, spaces and punctuation aside, it is the
// box, the box with words added ("A, go" for `A`), or the box's opening words
// ("yes" for `yes, close it`). A box holding a placeholder (<…>) or a list of
// answers to fill in only matches word for word.
export function matchesBox(box: string, answer: string): boolean {
  const b = norm(box), a = norm(answer);
  if (!a || !b) return false;
  if (a === b) return true;
  if (/<[^>]*>/.test(box)) return false;
  return a.startsWith(`${b} `) || b.startsWith(`${a} `);
}

// A reply waits on the job seeker when it suggests a reply or ends on a question.
export function asks(text: string): boolean {
  return suggestedReplies(text).length > 0 || /\?/.test(text.trim().slice(-300));
}

const HUMAN_SOURCES = new Set(["typed", "suggestion_accepted", undefined]);
const REFUSED = /^The user doesn't want to proceed|^User rejected/;

const relayNote = (r: Relay) => ({ at: r.at, fromName: r.fromName, verifiedPeerPid: r.verifiedPeerPid, words: r.quoted.join(" | ") || r.body.slice(0, 200) });

export const waitsIn = (jsonl: string, chat: string): Wait[] => scanChat(jsonl, chat).waits;

export function scanChat(jsonl: string, chat: string): { waits: Wait[]; unanswered: Unanswered[] } {
  const out: Wait[] = [];
  const uses = new Map<string, { at: number; name: string; input: any }>();
  let lastAt: number | null = null;
  let lastText = "";
  let askedAt = 0; // when the standing ask was put
  // A chat's message that arrived while an ask stood (#850). The next thing Claude
  // does without a typed answer in between means it took the relay as the answer.
  let relay: Relay | null = null;
  const settleRelay = () => {
    if (!relay || !lastText || !asks(lastText)) { relay = null; return; }
    const boxes = suggestedReplies(lastText);
    out.push({
      chat, kind: "reply", at: relay.at, waitedMs: relay.at - (lastAt ?? askedAt),
      topic: topicOf(askPart(lastText)),
      asked: askPart(lastText).trim().slice(0, 300),
      answer: relay.quoted.join(" | ") || relay.body.slice(0, 200),
      tookSuggestion: boxes.length ? boxes.some((b) => relay!.quoted.some((q) => matchesBox(b, q))) : null,
      answeredIn: relay.quoted.length ? "relay" : "other relay", relay: relayNote(relay),
    });
    lastText = "";
    relay = null;
  };
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain) continue;
    const at = Date.parse(j.timestamp);
    if (Number.isNaN(at)) continue;
    const content = j.message?.content;
    if (j.type === "user" && j.origin?.kind === "peer") {
      const r = relayOf(j, chat);
      if (r?.kind === "session" && lastText && asks(lastText)) relay = r;
      continue;
    }
    if (j.type === "assistant") {
      settleRelay();
      lastAt = at;
      const t = textOf(content);
      if (t.trim()) { lastText = t; askedAt = at; }
      if (Array.isArray(content)) for (const p of content)
        if (p?.type === "tool_use") uses.set(p.id, { at, name: p.name, input: p.input });
      continue;
    }
    if (j.type !== "user" || j.isMeta) continue;
    if (Array.isArray(content) && content.some((p: any) => p?.type === "tool_result")) {
      for (const p of content) {
        if (p?.type !== "tool_result") continue;
        const use = uses.get(p.tool_use_id);
        if (!use) continue;
        if (use.name === "AskUserQuestion") {
          const qs: any[] = use.input?.questions ?? [];
          const answers: Record<string, string> = j.toolUseResult?.answers ?? {};
          const picked = Object.values(answers);
          const asked = qs.map((q) => q.question).join(" | ");
          const topic = topicOf(asked);
          out.push({
            chat, kind: "question", at, waitedMs: at - use.at,
            topic: topic === "other question" ? "pick among options" : topic,
            asked,
            answer: picked.join(" | ") || textOf(p.content).slice(0, 200),
            tookSuggestion: picked.length === 0 ? null : picked.every((a) => /\(Recommended\)/.test(a)),
            answeredIn: "this pane",
          });
          continue;
        }
        const d = j.permissionDecision;
        const refused = p.is_error && REFUSED.test(textOf(p.content));
        if (!refused && !(typeof d?.source === "string" && d.source.startsWith("user"))) continue;
        const what = String(use.input?.description ?? use.input?.command ?? use.input?.file_path ?? use.name);
        const topic = topicOf(what);
        out.push({
          chat, kind: "permission", at, waitedMs: at - use.at,
          topic: topic === "other question" ? "permission prompt" : topic,
          asked: `${use.name}: ${what}`.slice(0, 200),
          answer: refused || d?.decision === "reject" ? "no" : "yes",
          tookSuggestion: !(refused || d?.decision === "reject"),
          answeredIn: "this pane",
        });
      }
      continue;
    }
    if (j.origin?.kind !== "human" || !HUMAN_SOURCES.has(j.promptSource)) continue;
    const answer = textOf(content).trim();
    if (lastAt !== null && answer && asks(lastText)) {
      const boxes = suggestedReplies(lastText);
      out.push({
        chat, kind: "reply", at, waitedMs: at - lastAt,
        topic: topicOf(askPart(lastText)),
        asked: askPart(lastText).trim().slice(0, 300),
        answer,
        tookSuggestion: j.promptSource === "suggestion_accepted" ? true
          : boxes.length ? boxes.some((b) => matchesBox(b, answer)) : null,
        answeredIn: "this pane",
        ...(relay ? { relay: relayNote(relay) } : {}),
      });
    }
    // An answered ask is spent: a second message before Claude's next text
    // (after an interrupt, say) is no new wait.
    if (answer) { lastText = ""; relay = null; }
  }
  settleRelay();
  const unanswered: Unanswered[] = lastText && asks(lastText)
    ? [{ chat, topic: topicOf(askPart(lastText)), asked: askPart(lastText).trim().slice(0, 300), at: askedAt }]
    : [];
  return { waits: out, unanswered };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? 0 : s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};
const hours = (ms: number) => (ms / 3_600_000).toFixed(1);
const mins = (ms: number) => Math.round(ms / 60_000);
export const istDay = (at: number) => new Date(at + IST).toISOString().slice(0, 10);
const istTime = (at: number) => new Date(at + IST).toISOString().slice(0, 16).replace("T", " ");

// An answer that asks back ("unclear", "why…?"): the ask itself wasn't clear,
// so no decision right fixes it, a plainer ask does.
export const askedBack = (answer: string) =>
  /^(unclear|explain|why|what|how|did|will|is|are|can|i don'?t (know|understand))\b/i.test(answer.trim()) || /\?\s*$/.test(answer);

export function summary(waits: Wait[]): string[] {
  const byTopic = new Map<string, Wait[]>();
  for (const w of waits) byTopic.set(w.topic, [...(byTopic.get(w.topic) ?? []), w]);
  const rows = [...byTopic].sort((a, b) => b[1].reduce((s, w) => s + w.waitedMs, 0) - a[1].reduce((s, w) => s + w.waitedMs, 0));
  const out = ["| Topic | Waits | Total h | Median min | Took suggestion | Asked back |", "|---|---|---|---|---|---|"];
  for (const [topic, ws] of rows) {
    const offered = ws.filter((w) => w.tookSuggestion !== null);
    const took = offered.filter((w) => w.tookSuggestion).length;
    out.push(`| ${topic} | ${ws.length} | ${hours(ws.reduce((s, w) => s + w.waitedMs, 0))} | ${mins(median(ws.map((w) => w.waitedMs)))} | ${offered.length ? `${took}/${offered.length}` : "none offered"} | ${ws.filter((w) => askedBack(w.answer)).length} |`);
  }
  const byDay = new Map<string, Wait[]>();
  for (const w of waits) byDay.set(istDay(w.at), [...(byDay.get(istDay(w.at)) ?? []), w]);
  out.push("", "| Day (IST) | Waits | Total h | Median min |", "|---|---|---|---|");
  for (const [day, ws] of [...byDay].sort())
    out.push(`| ${day} | ${ws.length} | ${hours(ws.reduce((s, w) => s + w.waitedMs, 0))} | ${mins(median(ws.map((w) => w.waitedMs)))} |`);
  return out;
}

const one = (s: string, n: number) => s.replace(/\s+/g, " ").slice(0, n);
export const listLine = (w: Wait) =>
  `${istTime(w.at)} ${w.chat.slice(0, 8)} ${w.kind} · ${w.topic} · ${mins(w.waitedMs)} min · ${w.tookSuggestion === null ? "-" : w.tookSuggestion ? "took" : "own"} · asked: ${one(w.asked, 80)} · answer: ${one(w.answer, 60)}`;

// Whose call the wait was under docs/agents/decision-rights.md (#822), read off the
// topic, which is a keyword guess: a count of "Claude's call" is as sure as the
// sorter. A start check Claude's call only when the box was taken as it stood
// (no open question). Topics the list leaves out keep the old rule: Waits.
const RIGHTS: Record<string, string> = {
  "merge": "Alone",
  "GitHub post or close": "Act then tell",
};
export function rightOf(w: Wait): string {
  if (w.topic === "start check") return w.tookSuggestion ? "Alone" : "Waits";
  return RIGHTS[w.topic] ?? "Waits";
}
export const claudesCall = (w: Wait) => rightOf(w) !== "Waits";

export interface Measured extends Wait {
  chatName: string | null;
  startedBy: { chat: string; name: string | null; via: string } | null;
  right: string;
}
export function measure(waits: Wait[], index: ChatIndex): Measured[] {
  const names = new Map(index.chats.map((c) => [c.chat, c.names[0] ?? null]));
  return waits.map((w) => ({ ...w, chatName: names.get(w.chat) ?? null, startedBy: index.links.get(w.chat) ?? null, right: rightOf(w) }));
}

export interface RelayRow {
  relay: Relay;
  sender: string | null; // the chat that sent it, found by name and time
  typedLine: Typed | null; // the line the job seeker typed there that the relay repeats
}
export function relayRows(relays: Relay[], index: ChatIndex, typedOf: (chat: string) => Typed[]): RelayRow[] {
  return relays.map((relay) => {
    const cands = sendersOf(relay, index.chats);
    for (const s of cands) {
      const typedLine = matchTyped(relay, typedOf(s.chat));
      if (typedLine) return { relay, sender: s.chat, typedLine };
    }
    return { relay, sender: cands.length === 1 ? cands[0].chat : null, typedLine: null };
  });
}

export const startedLine = (w: Measured) =>
  `${listLine(w)} · started by ${w.startedBy ? `${w.startedBy.name ?? w.startedBy.chat.slice(0, 8)} (${w.startedBy.via})` : "the job seeker"} · ${w.right} · answered in ${w.answeredIn}${w.relay ? ` · relay from ${w.relay.fromName}` : ""}`;

export const relayLine = (r: RelayRow) =>
  `${istTime(r.relay.at)} ${r.relay.kind} → ${r.relay.chat.slice(0, 8)} from ${r.relay.fromName ?? "?"} pid ${r.relay.verifiedPeerPid ?? "-"} · ${r.typedLine ? `typed there ${istTime(r.typedLine.at)}: "${one(r.typedLine.text, 60)}"` : r.sender ? "sender chat found, no matching typed line" : "sender chat not found"} · ${one(r.relay.body, 100)}`;

// The counts #848 posts: waits in chats another chat started, and how many
// never needed the job seeker (the right was Claude's).
export function startedSummary(ws: Measured[], unanswered: number): string[] {
  const started = ws.filter((w) => w.startedBy);
  const row = (label: string, xs: Measured[]) =>
    `| ${label} | ${xs.length} | ${hours(xs.reduce((s, w) => s + w.waitedMs, 0))} | ${mins(median(xs.map((w) => w.waitedMs)))} | ${xs.filter((w) => w.answeredIn === "this pane").length} | ${xs.filter((w) => w.answeredIn === "relay").length} | ${xs.filter((w) => w.answeredIn === "other relay").length} | ${xs.filter(claudesCall).length} |`;
  return [
    "| Waits | Count | Total h | Median min | Answered in that pane | Answered by relay (quotes words) | Other relay, no answer quoted | Claude's call (#822) |", "|---|---|---|---|---|---|---|---|",
    row("all chats", ws), row("in a chat another chat started", started),
    ...(["launch", "subagent"] as const).map((v) => row(`  started by ${v}`, started.filter((w) => w.startedBy!.via === v))),
    "", `Asks with no answer before the chat's file ends: ${unanswered}`,
  ];
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const di = args.indexOf("--days");
  const days = di >= 0 ? Number(args[di + 1]) : WINDOW_DAYS;
  const since = Date.now() - days * DAY;
  // Read wider than the window, so a chat that began before it still links to its children.
  const { index, text } = readChats(PROJECTS, since - 30 * DAY);
  // One chat's text at a time: keep what it yields, drop the text (#896).
  const scans: ReturnType<typeof scanChat>[] = [];
  const all: Relay[] = [];
  const typed = new Map<string, Typed[]>();
  for (const c of index.chats) {
    if (c.subagentOf) continue;
    const t = text.get(c.chat) ?? "";
    scans.push(scanChat(t, c.chat));
    all.push(...relaysIn(t, c.chat));
    typed.set(c.chat, typedIn(t));
  }
  const waits = measure(scans.flatMap((s) => s.waits), index).filter((w) => w.at >= since).sort((a, b) => a.at - b.at);
  const unanswered = scans.flatMap((s) => s.unanswered).filter((u) => u.at >= since);
  const relays = all.filter((r) => r.at >= since && r.kind === "session").sort((a, b) => a.at - b.at);
  const rows = relayRows(relays, index, (chat) => typed.get(chat) ?? []);
  if (args.includes("--relays")) {
    if (args.includes("--json")) console.log(JSON.stringify(rows, null, 1));
    else for (const r of rows) console.log(relayLine(r));
  } else if (args.includes("--json")) console.log(JSON.stringify(waits, null, 1));
  else if (args.includes("--started")) {
    for (const l of startedSummary(waits, unanswered.filter((u) => index.links.has(u.chat)).length)) console.log(l);
    console.log("");
    for (const w of waits.filter((w) => w.startedBy)) console.log(startedLine(w));
  } else if (args.includes("--list")) for (const w of waits) console.log(listLine(w));
  else for (const l of summary(waits.filter((w) => w.answeredIn === "this pane"))) console.log(l);
}
