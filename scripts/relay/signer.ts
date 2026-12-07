// The signer (#897, decisions 1-5): turns a line the job seeker typed into a receipt a child chat can check, so
// their yes in the top chat can travel down the family. It runs as its own account, navi-signer, the only one
// that can write its store (/var/lib/navi-signer): a receipt in the store is the signature. Every chat can read it.
//
//   register  the parent, before it asks the job seeker in chat: "the next yes in this chat answers Q-<n>-<k>"
//   hook      the root-owned UserPromptSubmit hook, on every typed line: binds it to the one registered
//             question (or the one it names) and stores a receipt holding the line's hash, never its text
//   spend     the child, once: a receipt answers one question, one time
//
// The chat is the nearest process named claude (or a version, for a background job's chat) above this one (pid and start time, as family.ts reads it),
// found here from /proc, never from what the caller says. A relayed line, a background job's notice or any
// line Claude Code wraps in a tag (NOT_TYPED) is never signed. The hook never blocks a typed line: any failure means no receipt,
// and the prompt goes through.
//
// Limit (#897 decision 1, issuecomment-6779545421): every chat runs as joy, and joy may run this through sudo,
// so a chat's own Bash can call `hook` with a line nobody typed. It stops a chat passing its call off as the
// job seeker's by mistake, not a taken-over chat; a GitHub tick (check.ts) stays the answer for that.
//
// Installed as /usr/local/lib/navi-signer/signer.ts with no imports outside node's own, so nothing joy can
// write runs inside it (docs/vm-setup.md, The signer account).
// Run: sign hook                         < the hook's JSON
//      sign register <Q-id> <fingerprint>
//      sign spend <receipt> <Q-id>
// Tests: bun test scripts/relay/signer.test.ts

import { createHash, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const STORE = process.env.SIGNER_DIR ?? "/var/lib/navi-signer";
const PROC = process.env.SIGNER_PROC ?? "/proc";
export const LIFETIME_MS = 24 * 60 * 60 * 1000; // check.ts's: a question lives a day, so does what answers it
export const WRAPPER = "<cross-session-message";
// What Claude Code hands the hook that nobody typed: a relay (WRAPPER), a background job's end, a reminder, a
// subagent's report. The hook input has no field that tells them from a typed line (#896's live test), so any
// line opening with "<" or holding one of these tags is never signed. Found live on 2026-11-11: a finished
// background wait's <task-notification> was signed as the job seeker's answer (#897).
export const NOT_TYPED = /^\s*<|<\/?(cross-session-message|task-notification|system-reminder|agent-message|command-name|local-command-stdout)\b/;
const QID = /^Q-\d+-[A-Za-z0-9]+$/;

export interface Chat { pid: number; start: string }
export interface Receipt { id: string; chat: Chat; session: string; promptId: string; at: string; hash: string; qid: string; fingerprint: string }
interface Registered { qid: string; fingerprint: string; at: string }

export const hashOf = (text: string) => createHash("sha256").update(text.replace(/\r\n/g, "\n").trim()).digest("hex");
const chatKey = (c: Chat) => `${c.pid}-${c.start}`;

// --- the chat, from /proc ---------------------------------------------------------------------------------------

function stat(pid: number): { ppid: number; start: string } | null {
  try {
    const s = readFileSync(join(PROC, String(pid), "stat"), "utf8");
    const f = s.slice(s.lastIndexOf(")") + 2).split(" ");
    return { ppid: Number(f[1]), start: f[19] };
  } catch { return null; }
}
const comm = (pid: number) => { try { return readFileSync(join(PROC, String(pid), "comm"), "utf8").trim(); } catch { return ""; } };

// A chat's comm is `claude`, or the version (`2.1.311`) for a background job's chat (#993). The daemon that
// starts those jobs is also comm `claude`, with `daemon` as its first argument: never a chat. Read from
// /proc/<pid>/cmdline, which navi-signer can read; Claude Code's session record it cannot.
const isDaemon = (pid: number) => {
  try { return readFileSync(join(PROC, String(pid), "cmdline"), "utf8").split("\0")[1] === "daemon"; } catch { return false; }
};
const isChatComm = (c: string) => c === "claude" || /^\d+\.\d+\.\d+$/.test(c);

export function chatOf(from = process.pid): Chat | null {
  for (let pid = from, i = 0; pid > 1 && i < 64; i++) {
    const s = stat(pid);
    if (!s) return null;
    if (isChatComm(comm(pid)) && !isDaemon(pid)) return { pid, start: s.start };
    pid = s.ppid;
  }
  return null;
}

// --- the store ----------------------------------------------------------------------------------------------------

const dir = (store: string, d: string) => { const p = join(store, d); mkdirSync(p, { recursive: true, mode: 0o755 }); return p; };
function put(path: string, data: unknown) {
  const tmp = `${path}.${randomBytes(4).toString("hex")}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), { mode: 0o644 });
  renameSync(tmp, path);
}
const get = <T>(path: string): T | null => { try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; } };
const fresh = (at: string, now: Date) => now.getTime() - Date.parse(at) < LIFETIME_MS;

export function registered(chat: Chat, now: Date, store = STORE): Registered[] {
  return (get<Registered[]>(join(dir(store, "questions"), `${chatKey(chat)}.json`)) ?? []).filter((r) => fresh(r.at, now));
}

export function register(chat: Chat, qid: string, fingerprint: string, now: Date, store = STORE): string {
  if (!QID.test(qid)) throw new Error(`not a question ID: ${qid}`);
  if (!/^[0-9a-f]{64}$/.test(fingerprint)) throw new Error("the fingerprint must be check.ts's sha256");
  const list = registered(chat, now, store).filter((r) => r.qid !== qid);
  list.push({ qid, fingerprint, at: now.toISOString() });
  put(join(dir(store, "questions"), `${chatKey(chat)}.json`), list);
  return list.length === 1 ? `registered ${qid}: the next line the job seeker types in this chat answers it`
    : `registered ${qid}: ${list.length} questions wait in this chat, so a typed line binds only when it names one (${list.map((r) => r.qid).join(", ")})`;
}

// The question a typed line answers: the one it names, else the only one waiting. A line naming any other
// question ID, or two, or two waiting and none named: no question, so no receipt.
export function bindingOf(prompt: string, waiting: Registered[]): Registered | null {
  const ids = new Set([...prompt.matchAll(/(?<![\w-])Q-\d+-[A-Za-z0-9]+(?![\w-])/g)].map((m) => m[0]));
  if (ids.size > 1) return null;
  if (ids.size === 1) return waiting.find((r) => ids.has(r.qid)) ?? null;
  return waiting.length === 1 ? waiting[0] : null;
}

export function hook(input: any, chat: Chat | null, now: Date, store = STORE): Receipt | null {
  const prompt = input?.prompt;
  if (!chat || typeof prompt !== "string" || !prompt.trim() || NOT_TYPED.test(prompt)) return null;
  prune(now, store);
  const waiting = registered(chat, now, store);
  const bound = bindingOf(prompt, waiting);
  if (!bound) return null;
  const r: Receipt = {
    id: randomBytes(8).toString("hex"), chat, session: String(input.session_id ?? ""), promptId: String(input.prompt_id ?? ""),
    at: now.toISOString(), hash: hashOf(prompt), qid: bound.qid, fingerprint: bound.fingerprint,
  };
  put(join(dir(store, "receipts"), `${r.id}.json`), r);
  put(join(dir(store, "questions"), `${chatKey(chat)}.json`), waiting.filter((w) => w !== bound));
  return r;
}

export const receipt = (id: string, store = STORE): Receipt | null => (/^[0-9a-f]{16}$/.test(id) ? get<Receipt>(join(store, "receipts", `${id}.json`)) : null);

// Once: the spent file is created exclusively, so a second spend, by any chat, fails.
export function spend(id: string, qid: string, now: Date, store = STORE): string | null {
  const r = receipt(id, store);
  if (!r) return `no receipt ${id}: not signed`;
  if (r.qid !== qid) return `receipt ${id} answers ${r.qid}, not ${qid}`;
  if (!fresh(r.at, now)) return `receipt ${id} expired (signed ${r.at})`;
  try { writeFileSync(join(dir(store, "spent"), id), `${qid} ${now.toISOString()}\n`, { flag: "wx", mode: 0o644 }); }
  catch { return `receipt ${id} was already used`; }
  return null;
}
export function spent(id: string, store = STORE): boolean { try { statSync(join(store, "spent", id)); return true; } catch { return false; } }

// Receipts and spent marks past a day answer nothing: drop them. Registrations expire on read.
function prune(now: Date, store: string) {
  for (const d of ["receipts", "spent"]) {
    for (const f of readdirSync(dir(store, d))) {
      try { if (now.getTime() - statSync(join(store, d, f)).mtimeMs > 2 * LIFETIME_MS) unlinkSync(join(store, d, f)); } catch {}
    }
  }
}

// --- the commands -------------------------------------------------------------------------------------------------

if (import.meta.main) {
  const [cmd, a, b] = process.argv.slice(2);
  const now = new Date();
  if (cmd === "hook") {
    // Never blocks: exit 0 whatever happens; one line on stdout only when a receipt was made (the chat sees it).
    try {
      const r = hook(JSON.parse(await Bun.stdin.text()), chatOf(), now);
      if (r) console.log(`signed: the job seeker's line answers ${r.qid} (receipt ${r.id}); relay it word for word with authority.ts`);
    } catch {}
    process.exit(0);
  }
  try {
    if (cmd === "register" && a && b) {
      const chat = chatOf();
      if (!chat) throw new Error("no claude process above this one");
      console.log(register(chat, a, b, now));
    } else if (cmd === "spend" && a && b) {
      const why = spend(a, b, now);
      if (why) { console.error(why); process.exit(1); }
      console.log(`spent ${a} on ${b}`);
    } else {
      console.error("usage: sign hook < json | sign register <Q-id> <fingerprint> | sign spend <receipt> <Q-id>");
      process.exit(2);
    }
  } catch (e) { console.error((e as Error).message); process.exit(1); }
}
