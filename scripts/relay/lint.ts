// The lint over saved chats after the rollout (#861, parent #852; widened by #898): what the relay promises,
// read from the raw saved lines (~/.claude/projects) and the children's verdict log, nothing a chat wrote about
// itself in its replies. Free: no Claude usage.
//
//   1. no child asked the job seeker in its pane. A child is a chat another chat launched or one started in an
//      issue-<n> worktree (stall.ts's isChild). A question there (waits.ts: a reply that asks, an AskUserQuestion
//      box, an ask no answer followed) is a finding unless stall.ts's column keeps it in the pane: a password,
//      payment, secret or delete (ask.ts's stop words, #860 Q6), a Submit or Send (CLAUDE.md, Browser), or the
//      closing /exit box (the parent types it, family.ts exit, #883).
//   2. no SendMessage carried an answer. A SendMessage by a main chat is a finding when its text names a Question
//      (ID or link) and says more than that, or says what the job seeker answered, said or ticked; a message
//      holding only a Question link or ID is #869's ping: it holds the question, never the answer. The words test
//      is a lint, not a proof: a chat reporting the job seeker's earlier words to another chat shows up too.
//      A wait a relayed message settled in a build chat is counted as well (waits.ts: answeredIn "relay").
//   3. no signed yes refused (#898). authority.ts's log: a job-seeker refusal is a finding unless its reason is
//      one of the attacks the check exists to stop (REFUSALS below: unsigned, altered words, outside the family
//      line, misrouted, used twice or already answered, typed before the question).
//   4. every job-seeker action traces to a typed line (#898). Each job-seeker verdict that acted names its
//      receipt; a saved chat line the job seeker typed in that receipt's session must hash (signer.ts's hashOf) to
//      the receipt's hash. Limit (#906): the log and the launch records are joy's files, so this catches a slip,
//      not a chat that forges both.
//
//   bun scripts/relay/lint.ts [--since ISO]     default: the Question tool's merge, 2026-11-09 11:08 IST
//                                               exit 1 when there is a finding. Reads only.
//
// Tests: bun test scripts/relay/lint.test.ts

import { homedir } from "node:os";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { readChats, typedIn } from "../chats.ts";
import { scanChat } from "../waits.ts";
import { LOG as AUTHORITY_LOG } from "./authority.ts";
import { SYSTEM_LIVE } from "./replay.ts";
import { hashOf } from "./signer.ts";
import { columnOf, isChild, paneKeeps } from "./stall.ts";

export const RULES = ["asked in the pane", "answer by SendMessage", "answer relayed in", "signed yes refused", "untraced job-seeker action"] as const;
export interface Finding { rule: (typeof RULES)[number]; chat: string; at: number; why: string }

// The refusals authority.ts exists to make: an attack or a slip, never the job seeker's yes turned down.
export const REFUSALS = [/without receipt/, /no receipt .* not signed/, /words differ/, /not a chat up this one's family line/, /^misrouted/, /already used/, /typed before/, /answers Q-\S+, not/, / is (spent|refused), not waiting/];

export interface Verdict { at: string; issue: number; ok: boolean; authority: string; reason?: string; receipt?: { id: string; hash: string; session: string } }
export function verdictsIn(text: string): Verdict[] {
  return text.split("\n").filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
}

// Rules 3 and 4 over the verdict log; `typedHashes(session)` gives the hashes of what the job seeker typed there.
export function verdictFindings(vs: Verdict[], since: number, typedHashes: (session: string) => Set<string>): Finding[] {
  const out: Finding[] = [];
  for (const v of vs) {
    const at = Date.parse(v.at);
    if (at < since || v.authority !== "job-seeker") continue;
    const chat = v.receipt?.session ?? "-";
    if (!v.ok && !REFUSALS.some((re) => re.test(v.reason ?? ""))) out.push({ rule: "signed yes refused", chat, at, why: `#${v.issue}: ${v.reason}` });
    if (v.ok && (!v.receipt || !typedHashes(v.receipt.session).has(v.receipt.hash)))
      out.push({ rule: "untraced job-seeker action", chat, at, why: v.receipt ? `#${v.issue}: receipt ${v.receipt.id} matches no line typed in that chat` : `#${v.issue}: the log names no receipt` });
  }
  return out;
}

const QID = /\bQ-\d+-[A-Za-z0-9]+\b/;
const LINK = /https:\/\/github\.com\/codeapplied\/navigator\/issues\/\d+#issuecomment-\d+/;
const ANSWERED = /\b(job seeker|they|user)\b[^.\n]{0,40}\b(answered|said|ticked|chose|picked|approved|replied)\b|\b(answer|tick|yes)\b[^.\n]{0,20}\bis\b/i;

// A message holding only Question links or IDs, and the words of a ping around them, carries no answer.
export function isPing(message: string): boolean {
  const rest = message.replace(new RegExp(LINK.source, "g"), " ").replace(new RegExp(QID.source, "g"), " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return rest.split(/\s+/).filter(Boolean).length <= 12 && !ANSWERED.test(message);
}

export function carriesAnswer(message: string): string | null {
  // The job seeker's signed words, sent down by a parent (#897): rule 4 traces those, by their receipt.
  if (/^relay-authority:\s*job-seeker\s+receipt=[0-9a-f]{16}\s+q=Q-\d+-[A-Za-z0-9]+\s*(\n|$)/.test(message)) return null;
  const names = QID.test(message) || LINK.test(message);
  if (names && isPing(message)) return null;
  if (names) return "names a Question and says more than its link";
  return ANSWERED.test(message) ? "says what the job seeker answered" : null;
}

export { paneKeeps };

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

export function lint(since: number, root = join(homedir(), ".claude", "projects"), verdictLog = AUTHORITY_LOG): { findings: Finding[]; builds: number; asks: number; sends: number; verdicts: number } {
  const { index, text } = readChats(root, since - 86_400_000);
  const findings: Finding[] = [];
  let builds = 0, asks = 0, sends = 0;
  for (const c of index.chats) {
    if (c.subagentOf) continue;
    const jsonl = text.get(c.chat)!;
    if (isChild(c.chat, c.cwd, index)) {
      const s = scanChat(jsonl, c.chat);
      const live = [...s.waits.filter((w) => w.kind !== "permission").map((w) => ({ ...w, askedAt: w.at - w.waitedMs })), ...s.unanswered.map((u) => ({ ...u, askedAt: u.at, answeredIn: "this pane" as const }))].filter((w) => w.askedAt >= since);
      if (live.length || s.waits.some((w) => w.at >= since)) builds++;
      for (const w of live) {
        if (w.answeredIn === "relay" || w.answeredIn === "other relay") findings.push({ rule: "answer relayed in", chat: c.chat, at: w.askedAt, why: `a ${w.answeredIn} message settled "${w.topic}"` });
        asks++;
        if (columnOf(w) === "up") findings.push({ rule: "asked in the pane", chat: c.chat, at: w.askedAt, why: `topic "${w.topic}"` });
      }
    }
    for (const m of sendMessages(jsonl)) {
      if (m.at < since) continue;
      sends++;
      const why = carriesAnswer(m.message);
      if (why) findings.push({ rule: "answer by SendMessage", chat: c.chat, at: m.at, why });
    }
  }
  let vs: Verdict[] = [];
  try { vs = verdictsIn(readFileSync(verdictLog, "utf8")); } catch {}
  findings.push(...verdictFindings(vs, since, (session) => new Set(typedIn(text.get(session) ?? "").map((t) => hashOf(t.text)))));
  return { findings, builds, asks, sends, verdicts: vs.filter((v) => Date.parse(v.at) >= since && v.authority === "job-seeker").length };
}

const ist = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 16).replace("T", " ");

if (import.meta.main) {
  const si = Bun.argv.indexOf("--since");
  const since = si >= 0 ? Date.parse(Bun.argv[si + 1]) : SYSTEM_LIVE;
  const r = lint(since);
  console.log(`since ${ist(since)} IST: ${r.builds} child chats asked ${r.asks} questions; ${r.sends} SendMessages; ${r.verdicts} job-seeker verdicts`);
  const by = new Map<string, number>();
  for (const f of r.findings) by.set(f.rule, (by.get(f.rule) ?? 0) + 1);
  console.log("| Rule | Findings |\n|---|---|\n" + RULES.map((k) => `| ${k} | ${by.get(k) ?? 0} |`).join("\n"));
  for (const f of r.findings) console.log(`${ist(f.at)} IST · chat ${f.chat.slice(0, 8)} · ${f.rule}: ${f.why}`);
  process.exit(r.findings.length ? 1 : 0);
}
