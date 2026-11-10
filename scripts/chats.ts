// One reader of the saved chats (~/.claude/projects) for the questions that cross
// from chat to chat: who started a chat, and which messages another chat relayed
// into it (#850). waits.ts uses it for the waits; #849 uses it for claim waits.
// Free: no Claude usage. Everything comes from the saved lines, nothing a chat wrote
// about itself: a launch is a Bash command in the parent's file, a relay carries the
// sender's process id that Claude Code read from the socket (`verifiedPeerPid`).
//
// Chat links, by how they show in the files:
//   launch    the parent ran `issue-window.sh open <n> <slug>` or `claude --name X`;
//             the child's file is named X (an `agent-name` line) and starts after it
//   subagent  the file sits in <parent session>/subagents/
//   relay     a `<cross-session-message>` peer line: from-name names the sender chat

import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { chatFiles } from "./slips.ts";

export const textOf = (c: unknown): string =>
  typeof c === "string" ? c : Array.isArray(c) ? c.filter((x) => x?.type === "text").map((x) => x.text).join("\n") : "";

export const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export interface Launch { at: number; name: string }
export interface ChatInfo {
  chat: string;
  path: string;
  names: string[]; // every name the chat held, first one first
  cwd: string | null;
  first: number;
  last: number;
  subagentOf: string | null; // the parent chat's id, for a file under subagents/
  launches: Launch[]; // chats this chat started, by the name it gave them
}

// A read-only look at a launch command (grep, cat…) starts nothing.
const READS = /^\s*(grep|ugrep|rg|cat|head|tail|echo|printf|less|sed|awk|bun -e|git\b)/;
export function launchesIn(command: string, at: number): Launch[] {
  if (READS.test(command)) return [];
  const out: Launch[] = [];
  for (const m of command.matchAll(/issue-window\.sh\s+open\s+(\d+)\s+([\w.-]+)/g)) out.push({ at, name: `${m[1]}-${m[2]}` });
  for (const m of command.matchAll(/--name\s+\\?["']?([^\s"'\\]+)/g)) out.push({ at, name: m[1] });
  return out;
}

export function chatInfo(jsonl: string, chat: string, path: string): ChatInfo {
  const names: string[] = [];
  const launches: Launch[] = [];
  let cwd: string | null = null;
  let first = Infinity, last = 0;
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    const n = j.type === "agent-name" ? j.agentName : j.type === "custom-title" ? j.customTitle : null;
    if (typeof n === "string" && !names.includes(n)) names.push(n);
    // The peer list tells a chat its own messaging name ("This session is main-838
    // [d906d8]"), the name other chats address it by; a rename elsewhere may differ.
    if (j.type === "user" && line.includes("This session is ")) {
      const self = line.match(/This session is ([^\s\[\\"]+) \[/)?.[1];
      if (self && !names.includes(self)) names.push(self);
    }
    const at = Date.parse(j.timestamp);
    if (Number.isNaN(at)) continue;
    first = Math.min(first, at);
    last = Math.max(last, at);
    if (!cwd && typeof j.cwd === "string") cwd = j.cwd;
    if (j.type !== "assistant" || !Array.isArray(j.message?.content)) continue;
    for (const p of j.message.content)
      if (p?.type === "tool_use" && p.name === "Bash" && typeof p.input?.command === "string")
        launches.push(...launchesIn(p.input.command, at));
  }
  const sub = path.match(/\/([^/]+)\/subagents\/[^/]+$/);
  return { chat, path, names, cwd, first: first === Infinity ? 0 : first, last, subagentOf: sub ? sub[1] : null, launches };
}

export interface Link { chat: string; name: string | null; via: "launch" | "subagent" }

// Who started each chat. A launch counts when the child's name matches the name
// the parent gave and the parent ran it before the child's first line (the latest
// such launch wins when a name was used twice). The newest name wins on a tie.
// `${n}-` alone matches when issue-window.sh picked up a pushed branch under
// another slug (#579) and no exact name fits.
export function startedBy(chats: ChatInfo[]): Map<string, Link> {
  const out = new Map<string, Link>();
  const byId = new Map(chats.map((c) => [c.chat, c]));
  for (const c of chats) {
    if (c.subagentOf) {
      out.set(c.chat, { chat: c.subagentOf, name: byId.get(c.subagentOf)?.names[0] ?? null, via: "subagent" });
      continue;
    }
    let best: { at: number; parent: ChatInfo } | null = null;
    for (const p of chats) {
      if (p.chat === c.chat || p.subagentOf) continue;
      for (const l of p.launches) {
        if (l.at > c.first) continue;
        if (!c.names.includes(l.name)) continue;
        if (!best || l.at > best.at) best = { at: l.at, parent: p };
      }
    }
    if (best) out.set(c.chat, { chat: best.parent.chat, name: best.parent.names[0] ?? null, via: "launch" });
  }
  return out;
}

export interface Typed { at: number; text: string }
// Lines the job seeker typed (or accepted as a suggestion, or queued while Claude worked).
export function typedIn(jsonl: string): Typed[] {
  const out: Typed[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.type !== "user" || j.isMeta || j.isSidechain) continue;
    if (j.origin?.kind !== "human" || !["typed", "queued", "suggestion_accepted", undefined].includes(j.promptSource)) continue;
    if (Array.isArray(j.message?.content) && j.message.content.some((p: any) => p?.type === "tool_result")) continue;
    const text = textOf(j.message?.content).trim();
    const at = Date.parse(j.timestamp);
    if (text && !Number.isNaN(at)) out.push({ at, text });
  }
  return out;
}

export interface Relay {
  chat: string; // the chat that received it
  at: number;
  kind: "session" | "subagent"; // another chat's message, or a subagent's hand-back
  fromName: string | null;
  from: string | null;
  verifiedPeerPid: number | null;
  body: string;
  quoted: string[]; // the words between quotation marks in the body
}

// A peer line is a relay when another chat sent it: `<cross-session-message>`.
// A subagent's hand-back (`<agent-message>`) is also a peer line, kept apart.
export function relayOf(j: any, chat: string): Relay | null {
  if (j?.type !== "user" || j.origin?.kind !== "peer") return null;
  const at = Date.parse(j.timestamp);
  if (Number.isNaN(at)) return null;
  const raw = textOf(j.message?.content);
  const kind = /<cross-session-message/.test(raw) ? "session" : /<agent-message/.test(raw) ? "subagent" : null;
  if (!kind) return null;
  const body = String(j.origin.body ?? raw);
  return {
    chat, at, kind,
    fromName: j.origin.name ?? raw.match(/from-name="([^"]*)"/)?.[1] ?? null,
    from: j.origin.from ?? null,
    verifiedPeerPid: typeof j.origin.verifiedPeerPid === "number" ? j.origin.verifiedPeerPid : null,
    body,
    quoted: [...body.matchAll(/["“]([^"”\n]{1,200})["”]/g)].map((m) => m[1]),
  };
}

export function relaysIn(jsonl: string, chat: string): Relay[] {
  const out: Relay[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim() || !line.includes('"peer"')) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    const r = relayOf(j, chat);
    if (r) out.push(r);
  }
  return out;
}

// The chats that could have sent a relay: those holding the sender's name whose
// lines span the relay's time, newest first. A name like "main" can be held by
// several chats at once; the typed-line match then says which one it was.
export function sendersOf(r: Relay, chats: ChatInfo[]): ChatInfo[] {
  if (!r.fromName) return [];
  return chats
    .filter((c) => !c.subagentOf && c.chat !== r.chat && c.names.includes(r.fromName!) && c.first <= r.at && c.last >= r.at - 60_000)
    .sort((a, b) => b.first - a.first);
}

const SPAN_MS = 30 * 60_000;
// The line the job seeker typed in the sender chat that a relay repeats: a typed
// line before the relay (within 30 min) whose words, case and punctuation aside,
// are the whole of a quoted phrase, or stand as whole words inside the body.
export function matchTyped(r: Relay, typed: Typed[]): Typed | null {
  const body = ` ${norm(r.body)} `;
  const quoted = r.quoted.map(norm);
  const hits = typed.filter((t) => {
    if (t.at > r.at || r.at - t.at > SPAN_MS) return false;
    const n = norm(t.text);
    return n.length > 0 && (quoted.includes(n) || (n.length >= 8 && body.includes(` ${n} `)));
  });
  return hits.sort((a, b) => b.at - a.at)[0] ?? null;
}

export interface ChatIndex {
  chats: ChatInfo[];
  links: Map<string, Link>;
}

// A chat's saved text, read from its file each time it is asked for. Holding every
// chat's text at once took 2.5 GB over 14 days and the kernel killed the run (#896).
export interface ChatText { get(chat: string): string | undefined }

// Reads every saved chat modified since `since`, one file at a time; callers pass a
// wider start than their window, so a parent that began before it still links to a
// child inside it.
export function readChats(root: string, since: number): { index: ChatIndex; text: ChatText } {
  const paths = new Map<string, string>();
  const chats = chatFiles(root, since).map((f) => {
    // chatFiles gives a subagent file its parent's id; its own id adds the file name.
    const id = f.path.includes("/subagents/") ? `${f.chat}/${basename(f.path, ".jsonl")}` : f.chat;
    paths.set(id, f.path);
    return chatInfo(readFileSync(f.path, "utf8"), id, f.path);
  });
  const text: ChatText = {
    get: (chat) => {
      const p = paths.get(chat);
      if (!p) return undefined;
      try { return readFileSync(p, "utf8"); } catch { return undefined; }
    },
  };
  return { index: { chats, links: startedBy(chats) }, text };
}
