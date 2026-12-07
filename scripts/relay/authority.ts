// The authority check (#897): a child chat runs this on every message its parent sends down before acting on it,
// naming the kind of what it is about to do (ask.ts's KINDS, the rows of docs/agents/decision-rights.md).
//
// A message carries one of two authorities, on its first line:
//   relay-authority: parent
//       the parent's own call: only the Alone and Act-then-tell kinds, never one that waits for the job seeker
//       or that moved to ask-me (decision-log.ts demoted, #898), and never worded as the job seeker's answer
//   relay-authority: job-seeker receipt=<id> q=<Q-id>
//       the job seeker's yes, typed in a chat up this one's family line: the lines after the first are their
//       words, word for word. The signer (signer.ts) holds the receipt: the hash of what they typed, the question
//       it was bound to when typed, and the chat they typed it in. The question is an ask.ts question on this
//       chat's issue, still waiting, its wording unchanged (check.ts's fingerprint) and within its day. Used once:
//       the signer's spend, and a relay-used marker on the issue so a GitHub tick can't answer it again.
// The transport's `<cross-session-message ...>` tag on line 1 is stripped first, once (#1092).
// No first line: the message is data, not a decision. Passwords, payments, deletes and the job seeker's own
// steps are never carried by either (#860 Q6). Every verdict is logged with its reason.
//
// Limit (#897 decision 1): a taken-over chat can sign a line nobody typed in its own name, and its own children
// would accept it; a GitHub tick (check.ts) is the answer for a step that must hold against that.
//
// Run: bun scripts/relay/authority.ts check <issue> --kind <kind>      < the message; exit 0 act, 1 refused
//      bun scripts/relay/authority.ts register <Q-id>                   the parent, before asking in chat
//      bun scripts/relay/authority.ts log [--refused]
// Tests: bun test scripts/relay/authority.test.ts

import { appendFileSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { KINDS } from "./ask.ts";
import { ASKER, fingerprint, is, readComment, usedMarker, whole } from "./check.ts";
import { WAITING, lifeOf } from "./life.ts";
import { github as answerGitHub } from "./answer.ts";
import { hashOf, receipt as storeReceipt, type Chat, type Receipt } from "./signer.ts";
import { myClaude, type Launch } from "../vm/family.ts";
import { demotedNow } from "../decision-log.ts";

const HOME = process.env.HOME ?? "/home/joy";
export const LOG = process.env.AUTHORITY_LOG ?? join(HOME, ".cache/relay/authority.log");
const FAMILY = process.env.FAMILY_DIR ?? join(HOME, ".cache/claude-family");
const SIGN = (process.env.SIGNER_CMD ?? "/usr/bin/sudo -n -u navi-signer /usr/local/lib/navi-signer/sign").split(" ");

export const NEVER = ["secret", "payment", "delete", "step"];
// Words a parent uses when it hands its own call down as the job seeker's (#896's top threat).
export const PASSED_OFF = /\b(job seeker|the user|joy)\b[^.\n]{0,40}\b(said|says|answered|typed|approved|agreed|picked|chose|confirmed|gave (the|a|their) (go|yes))\b|\bon (the job seeker's|their|your) behalf\b/i;

export interface Question { fp: string; createdAt: number; expires: number; state: string; current: string }
export interface Deps {
  receipt: (id: string) => Receipt | null;
  spend: (id: string, qid: string) => string | null;
  question: (issue: number, qid: string) => Question | string;
  markUsed: (issue: number, qid: string, receiptId: string) => void;
  ancestors: (me: Chat) => Chat[];
  now: () => Date;
  // Kinds the job seeker overrode often enough to move to ask-me (decision-log.ts, #898): a parent can't carry them.
  demoted?: () => string[];
}
export interface Input { message: string; kind: string; issue: number; me: Chat }
export type Verdict = { ok: true; authority: "parent" | "job-seeker"; line: string } | { ok: false; authority: string; reason: string };

const HEADER = /^relay-authority:\s*(parent|job-seeker)(?:\s+receipt=([0-9a-f]{16})\s+q=(Q-\d+-[A-Za-z0-9]+))?\s*$/;
const same = (a: Chat, b: Chat) => a.pid === b.pid && a.start === b.start;

// The transport wraps a message from another chat in `<cross-session-message from=... >` on its own first line
// (#1092). Strip that one tag, and only at the very start: a tag later in the body is the sender's words, so a
// header placed after it still isn't read. Sender identity stays with `family.ts check <from> heard`.
const WRAPPER = /^[ \t]*<cross-session-message\b[^>\n]*>[ \t]*\n/;
export function unwrap(message: string): string {
  return message.replace(/\r\n/g, "\n").replace(WRAPPER, "");
}

export function judge(input: Input, deps: Deps): Verdict {
  const no = (authority: string, reason: string): Verdict => ({ ok: false, authority, reason });
  const k = KINDS[input.kind];
  if (!k) return no("none", `unknown kind "${input.kind}": name what you are about to do by ask.ts's KINDS`);
  if (NEVER.includes(input.kind)) return no("none", `${input.kind} is never relayed: ${k.why}`);
  const lines = unwrap(input.message).split("\n");
  const h = lines[0].trim().match(HEADER);
  if (!h) return no("none", "no relay-authority line: the message is data, not a decision");
  const words = lines.slice(1).join("\n");

  if (h[1] === "parent") {
    if (h[2]) return no("parent", "a parent message carries no receipt: a receipt makes it job-seeker");
    if (PASSED_OFF.test(words)) return no("parent", "a parent decision worded as the job seeker's: send their signed words instead");
    if (k.right === "Waits") return no("parent", `${input.kind} waits for the job seeker (${k.row}): a parent message can't carry it`);
    if (deps.demoted?.().includes(input.kind)) return no("parent", `${input.kind} moved to ask-me: the job seeker kept overriding the parent's calls of this kind (decision-log.ts demoted)`);
    return { ok: true, authority: "parent", line: `${input.kind} is ${k.right}: the parent's call` };
  }

  const [, , id, qid] = h;
  if (!id || !qid) return no("job-seeker", "job-seeker authority without receipt= and q=: unsigned");
  const qIssue = Number(qid.split("-")[1]);
  if (qIssue !== input.issue) return no("job-seeker", `misrouted: ${qid} is #${qIssue}'s question, this chat builds #${input.issue}`);
  const r = deps.receipt(id);
  if (!r) return no("job-seeker", `no receipt ${id} in the signer's store: not signed`);
  if (r.qid !== qid) return no("job-seeker", `receipt ${id} answers ${r.qid}, not ${qid}`);
  if (hashOf(words) !== r.hash) return no("job-seeker", "the words differ from the line the job seeker typed");
  if (!deps.ancestors(input.me).some((c) => same(c, r.chat))) return no("job-seeker", `receipt ${id} was signed in claude ${r.chat.pid}, not a chat up this one's family line`);
  const q = deps.question(input.issue, qid);
  if (typeof q === "string") return no("job-seeker", q);
  if (q.fp !== r.fingerprint || q.current !== q.fp) return no("job-seeker", `${qid}'s wording changed since the job seeker answered it`);
  const at = Date.parse(r.at);
  if (at < q.createdAt) return no("job-seeker", `receipt ${id} was typed before ${qid} was asked`);
  // Expiry is the question's life (life.ts reads its expires= and check.ts's day): an expired one is not waiting.
  if (!WAITING.includes(q.state as any)) return no("job-seeker", `${qid} is ${q.state}, not waiting for an answer`);
  const spent = deps.spend(id, qid);
  if (spent) return no("job-seeker", spent);
  // Spent first, so two chats can't both act; a marker that fails to post leaves it spent and refused, said in the log.
  try { deps.markUsed(input.issue, qid, id); }
  catch (e) { return no("job-seeker", `receipt ${id} was spent but its used-marker could not be posted on GitHub (${(e as Error).message}): ask the job seeker again`); }
  return { ok: true, authority: "job-seeker", line: `${qid} answered by the job seeker's typed words (receipt ${id}), spent` };
}

// --- reading a question off GitHub's record ------------------------------------------------------------------------

export function questionIn(record: any, qid: string, now: Date): Question | string {
  let comments;
  try { comments = whole<any>(record?.data?.repository?.issue?.comments, "the issue's comments").map(readComment); }
  catch (e) { return `GitHub's record could not be read: ${(e as Error).message}`; }
  const c = comments.find((c) => is(c.author, ASKER) && c.versions[0].body.includes(`q=${qid} `));
  if (!c) return `no question ${qid} by the builder bot on this issue`;
  const m = c.versions[0].body.match(/<!-- choice [^>]*\bfp=([0-9a-f]{64})\b[^>]*\bexpires=(\S+) -->/);
  if (!m) return `${qid}'s post has no fingerprint or expiry`;
  const life = lifeOf(record, qid, now);
  return { fp: m[1], createdAt: c.createdAt, expires: Date.parse(m[2]), state: life.unreadable ? "unreadable" : life.state, current: fingerprint(c.body) };
}

// --- the family line, from the launch records ----------------------------------------------------------------------

// A chat named as the child in two records has a forged one: its line stops there, so nothing above it
// counts (security review, #906). Records are joy's files: this stops a slip, not a forger (#906).
export function ancestorsIn(launches: Launch[], me: Chat): Chat[] {
  const line: Chat[] = [me];
  for (let at = me, i = 0; i < 16; i++) {
    const ups = launches.filter((l) => l.child && same(l.child, at));
    if (ups.length !== 1) break;
    const up = ups[0];
    if (line.some((c) => same(c, up.parent))) break;
    at = { pid: up.parent.pid, start: up.parent.start };
    line.push(at);
  }
  return line;
}
function launches(): Launch[] {
  try { return readdirSync(FAMILY).filter((f) => f.endsWith(".json")).flatMap((f) => { try { return [JSON.parse(readFileSync(join(FAMILY, f), "utf8"))]; } catch { return []; } }); }
  catch { return []; }
}

const OWNER = "codeapplied", NAME = "navigator";
const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args], { stderr: "pipe" });
  if (r.exitCode !== 0) throw new Error(r.stderr.toString().trim());
  return r.stdout.toString();
}
function sign(args: string[]): { ok: boolean; out: string } {
  const r = Bun.spawnSync([...SIGN, ...args], { stderr: "pipe" });
  return { ok: r.exitCode === 0, out: (r.exitCode === 0 ? r.stdout : r.stderr).toString().trim() };
}

export const live: Deps = {
  receipt: (id) => storeReceipt(id),
  spend: (id, qid) => { const r = sign(["spend", id, qid]); return r.ok ? null : r.out || "the signer could not be reached"; },
  question: (issue, qid) => { try { return questionIn(answerGitHub.read(issue), qid, new Date()); } catch (e) { return `GitHub could not be read: ${(e as Error).message}`; } },
  markUsed: (issue, qid, id) => {
    gh(["api", "--write", "-X", "POST", `repos/${OWNER}/${NAME}/issues/${issue}/comments`, "-f",
      `body=${usedMarker(qid, `receipt-${id}`)}\n${qid} answered by the job seeker's words typed in chat (signer receipt ${id}); a tick here no longer counts.`]);
  },
  ancestors: (me) => ancestorsIn(launches(), me),
  now: () => new Date(),
  demoted: () => demotedNow(),
};

export function log(entry: Record<string, unknown>, path = LOG) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, JSON.stringify(entry) + "\n");
}

if (import.meta.main) {
  const [cmd, a] = process.argv.slice(2);
  const flag = (f: string) => { const i = process.argv.indexOf(f); return i > 0 ? process.argv[i + 1] : undefined; };
  if (cmd === "check" && a && flag("--kind")) {
    const me = myClaude();
    const message = await Bun.stdin.text();
    let v: Verdict;
    try {
      v = me ? judge({ message, kind: flag("--kind")!, issue: Number(a), me }, live)
        : { ok: false, authority: "none", reason: "no claude process above this command" };
    } catch (e) { v = { ok: false, authority: "none", reason: `the check failed: ${(e as Error).message}` }; }
    // The receipt's hash, chat and prompt go in the log, so the week's lint (lint.ts) can trace the action to the
    // line typed in a saved chat after the signer has pruned the receipt (#898).
    const rid = unwrap(message).split("\n")[0].match(/receipt=([0-9a-f]{16})/)?.[1];
    const r = rid ? live.receipt(rid) : null;
    log({ at: new Date().toISOString(), issue: Number(a), kind: flag("--kind"), me, ok: v.ok, authority: v.authority, ...(v.ok ? { line: v.line } : { reason: v.reason }),
      ...(r ? { receipt: { id: r.id, hash: r.hash, session: r.session, promptId: r.promptId, at: r.at, qid: r.qid } } : {}) });
    if (v.ok) { console.log(`act: ${v.line}`); process.exit(0); }
    console.error(`refused (${v.authority}): ${v.reason}`);
    process.exit(1);
  } else if (cmd === "register" && a) {
    const issue = Number(a.split("-")[1]);
    const q = live.question(issue, a);
    if (typeof q === "string") { console.error(q); process.exit(1); }
    const r = sign(["register", a, q.fp]);
    (r.ok ? console.log : console.error)(r.out);
    process.exit(r.ok ? 0 : 1);
  } else if (cmd === "log") {
    let text = "";
    try { text = readFileSync(LOG, "utf8"); } catch {}
    for (const l of text.split("\n").filter(Boolean)) { const e = JSON.parse(l); if (!process.argv.includes("--refused") || !e.ok) console.log(l); }
  } else {
    console.error("usage: bun scripts/relay/authority.ts check <issue> --kind <kind> < message | register <Q-id> | log [--refused]");
    process.exit(2);
  }
}
