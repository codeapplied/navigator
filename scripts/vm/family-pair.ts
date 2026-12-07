// Approved pairs of top-level chats (#1101): two chats the job seeker opened themselves (no launcher) may
// SendMessage each other once the job seeker approves that pair, messages only, never keys typed.
//
// The approval: the job seeker types `pair <pane>` (or `pair <name>`) in one of the two chats, and that chat runs
// `family.ts pair <pane>`. The proof is the chat's own saved transcript: its newest line marked as typed by a human
// (`origin.kind: "human"`; a relayed chat message is marked `peer`, a background notice `task-notification`)
// must read exactly `pair <target>`, have been typed in the last 10 minutes, and never have approved a pair before. The record names both chats by process
// id, start time and conversation, so it ends when either chat ends, restarts, or switches conversation (/clear,
// /resume), and either chat may revoke it with `family.ts unpair <pane>`, no proof needed.
//
// The limits on each message (D6, the issue's Done when): 2 KB, 10 per pair per hour (both ways together), no
// `relay-authority:` line (no authority travels between peers) and no wording that passes a decision off as the
// job seeker's. Counted at `family.ts check <pane> message --stdin`, the one point a chat passes before SendMessage.
//
// Limit (D4, #883): every chat runs as the same Linux user and can write the transcript, the record or the send
// log, and a chat could check once and send many times. This stops accidents and an injected "the job seeker
// said yes", not a hijacked chat.
//
// Pure functions: family.ts reads the live facts and passes them in. Tests: bun test scripts/vm/family-pair.test.ts

import { appendFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { NOT_TYPED } from "../relay/signer.ts";

export const CAP_BYTES = 2048;
export const CAP_PER_HOUR = 10;
// authority.ts's PASSED_OFF, copied (authority.ts imports family.ts): words that hand a call off as the job seeker's.
export const PASSED_OFF = /\b(job seeker|the user|joy)\b[^.\n]{0,40}\b(said|says|answered|typed|approved|agreed|picked|chose|confirmed|gave (the|a|their) (go|yes))\b|\bon (the job seeker's|their|your) behalf\b/i;

export interface End { pane: string; pid: number; start: string; session: string; name?: string }
export interface Pair { id: string; at: string; prompt: string; a: End; b: End; revoked?: string }

const key = (e: { pid: number; start: string }) => `${e.pid}-${e.start}`;
export const pairId = (x: End, y: End) => [key(x), key(y)].sort().join("_");
const pairsDir = (dir: string) => join(dir, "pairs");
const sendsPath = (dir: string, id: string) => join(pairsDir(dir), `${id}.sends`);

// How a line reached the prompt when someone typed it: the only sources seen on human lines in the saved chats
// (2026-12-04: 1673 typed, 166 suggestion_accepted, 82 queued). A prompt handed to `claude` at its start, or any
// new source, is not counted as typed (review of #1101).
export const TYPED_SOURCES = ["typed", "queued", "suggestion_accepted"];
// An approving line counts for this long after it was typed: a `pair` line that failed is not a standing yes.
export const FRESH_MS = 10 * 60_000;

// The newest line the job seeker typed in a saved chat (a .jsonl transcript): its text, its entry's uuid and when.
// Anything Claude Code wraps in a tag (a relay, a notice) is never a typed line (signer.ts's NOT_TYPED).
export function lastTyped(jsonl: string): { text: string; uuid: string; at: number } | null {
  const lines = jsonl.trim().split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    let j: any;
    try { j = JSON.parse(lines[i]); } catch { continue; }
    if (j.type !== "user" || j.isMeta || j.origin?.kind !== "human" || !TYPED_SOURCES.includes(j.promptSource)) continue;
    const c = j.message?.content;
    const text = typeof c === "string" ? c : Array.isArray(c) ? c.filter((x: any) => x?.type === "text").map((x: any) => x.text).join("\n") : "";
    if (!text || NOT_TYPED.test(text)) continue;
    return { text: text.trim(), uuid: String(j.uuid ?? ""), at: Date.parse(j.timestamp ?? "") };
  }
  return null;
}

// Every typed line that ever approved a pair, kept apart from the pair records, which a re-approval overwrites.
const usedPath = (dir: string) => join(pairsDir(dir), "used");
export const usedLines = (dir: string) => { try { return readFileSync(usedPath(dir), "utf8").split("\n").filter(Boolean); } catch { return []; } };
export function markUsed(dir: string, uuid: string) {
  mkdirSync(pairsDir(dir), { recursive: true });
  appendFileSync(usedPath(dir), uuid + "\n");
}

// Does the typed line approve a pair with `target`, as the command names it (a pane id or a chat's name)?
export const approves = (line: string, target: string) => {
  const m = line.match(/^pair\s+(\S+)$/i);
  return !!m && m[1] === target;
};

export function readPairs(dir: string): Pair[] {
  let files: string[] = [];
  try { files = readdirSync(pairsDir(dir)).filter((f) => /^[0-9_-]+\.json$/.test(f)); } catch { return []; }
  const out: Pair[] = [];
  for (const f of files) { try { out.push(JSON.parse(readFileSync(join(pairsDir(dir), f), "utf8"))); } catch { /* half-written */ } }
  return out;
}

export function writePair(dir: string, p: Pair) {
  mkdirSync(pairsDir(dir), { recursive: true });
  writeFileSync(join(pairsDir(dir), `${p.id}.json`), JSON.stringify(p) + "\n");
}

const same = (e: End, live: End) => e.pid === live.pid && e.start === live.start && e.session === live.session;

// The approved, unrevoked pair joining these two chats as they run now, or why there is none.
export function pairOf(pairs: Pair[], me: End, other: End | null): { ok: true; pair: Pair } | { ok: false; why: string } {
  const mine = pairs.filter((p) => !p.revoked && (key(p.a) === key(me) || key(p.b) === key(me)));
  const hit = mine.find((p) => other && (key(p.a) === key(other) || key(p.b) === key(other)));
  if (!other) return { ok: false, why: "no Claude runs there now" };
  if (!hit) {
    // The pane a pair names, now holding another chat: the swapped-chat case.
    const swapped = mine.find((p) => (key(p.a) === key(me) ? p.b : p.a).pane === other.pane);
    if (swapped) return { ok: false, why: `the chat in ${other.pane} (claude ${other.pid}) is not the one the job seeker paired (claude ${(key(swapped.a) === key(me) ? swapped.b : swapped.a).pid})` };
    const gone = pairs.find((p) => p.revoked && [key(p.a), key(p.b)].includes(key(me)) && [key(p.a), key(p.b)].includes(key(other)));
    return { ok: false, why: gone ? `the job seeker's pair was revoked at ${gone.revoked}` : "no pair the job seeker approved" };
  }
  const [rMe, rOther] = key(hit.a) === key(me) ? [hit.a, hit.b] : [hit.b, hit.a];
  if (!same(rMe, me)) return { ok: false, why: "this chat switched to another conversation since the pair was approved" };
  if (!same(rOther, other)) return { ok: false, why: `the chat in ${other.pane} switched to another conversation since the pair was approved` };
  return { ok: true, pair: hit };
}

// Why this message may not go, or null: size, the hourly count, and no authority or passed-off decision in it.
export function messageRefusal(body: string, sentAt: number[], now: number): string | null {
  const bytes = Buffer.byteLength(body, "utf8");
  if (!body.trim()) return "an empty message: pipe the message in with --stdin";
  if (bytes > CAP_BYTES) return `the message is ${bytes} bytes, over the ${CAP_BYTES}-byte cap: shorten it, or put the detail on the issue and send its link`;
  const hour = sentAt.filter((t) => t > now - 3600_000).length;
  if (hour >= CAP_PER_HOUR) return `${hour} messages in the last hour, the cap for a pair is ${CAP_PER_HOUR}: wait, or write it on the issue`;
  if (/^\s*relay-authority:/im.test(body)) return "a relay-authority line: no authority travels between paired chats, only information";
  if (PASSED_OFF.test(body)) return "it words a decision as the job seeker's: a paired chat informs or asks, and the job seeker gives their yes in their own chat";
  return null;
}

export function sendsOf(dir: string, id: string): number[] {
  try { return readFileSync(sendsPath(dir, id), "utf8").split("\n").map((l) => Date.parse(l.split(" ")[0])).filter((t) => !isNaN(t)); } catch { return []; }
}
export function logSend(dir: string, id: string, bytes: number, from: End, now: number) {
  mkdirSync(pairsDir(dir), { recursive: true });
  appendFileSync(sendsPath(dir, id), `${new Date(now).toISOString()} ${bytes} ${from.pane} ${from.pid}\n`);
}
