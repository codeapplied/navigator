// Lists every time a chat waited on the job seeker, from the saved chats, so the
// decision-rights list (docs/agents/decision-rights.md) rests on the record of
// real waits, not a guess (#822). Free: no Claude usage. Three kinds of wait:
//   reply       Claude's reply asked something (a Reply with box or a closing
//               question) and the job seeker typed or accepted the answer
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
// Run: bun scripts/waits.ts [--days N] [--list | --json]

import { readFileSync } from "node:fs";
import { chatFiles, PROJECTS } from "./slips.ts";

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
}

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

// Code boxes under a "Reply with" line: the replies Claude suggested.
export function suggestedReplies(text: string): string[] {
  const at = text.search(/reply with/i);
  if (at < 0) return [];
  return [...text.slice(at).matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1].trim());
}

export const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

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

const textOf = (c: unknown): string =>
  typeof c === "string" ? c : Array.isArray(c) ? c.filter((x) => x?.type === "text").map((x) => x.text).join("\n") : "";

const HUMAN_SOURCES = new Set(["typed", "suggestion_accepted", undefined]);
const REFUSED = /^The user doesn't want to proceed|^User rejected/;

export function waitsIn(jsonl: string, chat: string): Wait[] {
  const out: Wait[] = [];
  const uses = new Map<string, { at: number; name: string; input: any }>();
  let lastAt: number | null = null;
  let lastText = "";
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.isSidechain) continue;
    const at = Date.parse(j.timestamp);
    if (Number.isNaN(at)) continue;
    const content = j.message?.content;
    if (j.type === "assistant") {
      lastAt = at;
      const t = textOf(content);
      if (t.trim()) lastText = t;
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
      });
    }
    // An answered ask is spent: a second message before Claude's next text
    // (after an interrupt, say) is no new wait.
    if (answer) lastText = "";
  }
  return out;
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

if (import.meta.main) {
  const args = process.argv.slice(2);
  const di = args.indexOf("--days");
  const days = di >= 0 ? Number(args[di + 1]) : WINDOW_DAYS;
  const since = Date.now() - days * DAY;
  const waits = chatFiles(PROJECTS, since)
    .filter((f) => !f.path.includes("/subagents/"))
    .flatMap((f) => waitsIn(readFileSync(f.path, "utf8"), f.chat))
    .filter((w) => w.at >= since)
    .sort((a, b) => a.at - b.at);
  if (args.includes("--json")) console.log(JSON.stringify(waits, null, 1));
  else if (args.includes("--list")) for (const w of waits) console.log(listLine(w));
  else for (const l of summary(waits)) console.log(l);
}
