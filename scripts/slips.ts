// Counts Claude's failed tool calls in the saved chats, by error text, so slips
// are found from the record instead of Claude's own reports (#220). Free: no
// Claude usage. The weekly /insights run covers what a count can't see
// (unchecked claims, jargon); this covers the exact counts /insights leaves out.
//
// Default output feeds what's-waiting: a `Repeat failure:` line for each of the 5
// kinds of failure seen in the most chats (3 or more) in the last 7 days, then a `Weekly report: overdue` line when the
// last Monday comment on the weekly report issue is 9 or more days old (or none is on record, #1331).
// --all prints every kind, then the costly calls and most-searched chats, for
// the weekly report file.
//
// Run: bun scripts/slips.ts [--all]

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export const PROJECTS = "/home/joy/.claude/projects";
export const REPORTS = join(import.meta.dir, "..", "docs", "slips");
const DAY = 86_400_000;
export const WINDOW_DAYS = 7;
export const MIN_CHATS = 3;
export const DAILY_TOP = 5;
const MAX_KEY = 120;

export interface Failure { chat: string; tool: string; text: string; at: number }
export interface Kind { key: string; count: number; chats: number }

// Failures that are the job seeker's choice, not a slip.
const NOT_SLIPS = [/^The user doesn't want to proceed/, /^\[Request interrupted/, /^User rejected/];
// An ls that finds nothing is a check answering "missing", not an error.
const CHECK_ANSWER = /^ls: cannot access .*No such file or directory$/;
const ERRORISH = /error|fatal|denied|not found|no such|refus|could not|cannot|can't|failed|invalid|unknown|blocked|not permitted|allowed:|usage:/i;

// One short, stable label per failure: the first line that reads like an error,
// with numbers, ids and quoted values blanked, so repeats group together. Null
// when no line does: a grep or test answering "no" exits non-zero by design.
export function kindKey(tool: string, text: string): string | null {
  const lines = text.split("\n").map((l) => l.trim()).filter((l) => l && !/^Exit code \d+$/.test(l));
  const line = lines.find((l) => ERRORISH.test(l) && !CHECK_ANSWER.test(l));
  if (line === undefined) return null;
  const norm = line
    .replace(/(?<![A-Za-z])'[^']*'|"[^"]*"|`[^`]*`/g, "…")
    .replace(/\b[0-9a-f]{7,}\b/gi, "#")
    .replace(/\d+/g, "#")
    .replace(/\s+/g, " ")
    .slice(0, MAX_KEY);
  return `${tool}: ${norm}`;
}

const resultText = (c: unknown): string =>
  typeof c === "string" ? c : Array.isArray(c) ? c.map((x) => (typeof x?.text === "string" ? x.text : "")).join("\n") : "";

// Every failed tool call in one chat file, with the tool that made it.
export function failuresIn(jsonl: string, chat: string): Failure[] {
  const tools = new Map<string, string>();
  const out: Failure[] = [];
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    const content = j?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      if (part?.type === "tool_use") tools.set(part.id, part.name);
      if (part?.type === "tool_result" && part.is_error) {
        const text = resultText(part.content);
        if (NOT_SLIPS.some((r) => r.test(text))) continue;
        out.push({ chat, tool: tools.get(part.tool_use_id) ?? "?", text, at: Date.parse(j.timestamp) || 0 });
      }
    }
  }
  return out;
}

// Two of retro's checks the record can count (#296): tool outputs big enough to
// crowd Claude's context, and how many searches each chat ran. A chat with many
// searches is where Claude may have struggled to find a file; the weekly review
// reads it to judge, since a search finding nothing is often just a check saying "no".
export const COSTLY_CHARS = 20_000;
export const COSTLY_TOP = 10;
export const SEARCH_TOP = 3;
const SEARCH_CMD = /^\s*(find|grep|rg|ugrep|ls)\b/;

export interface Costly { chat: string; chars: number; tool: string; what: string }
export interface ChatCalls { chat: string; path: string; searches: number; costly: Costly[] }

const what = (input: any): string =>
  String(input?.command ?? input?.file_path ?? input?.url ?? input?.pattern ?? JSON.stringify(input ?? {})).trim().replace(/\s+/g, " ").slice(0, 80);

export function callsIn(jsonl: string, chat: string, path: string): ChatCalls {
  const uses = new Map<string, { name: string; input: any }>();
  const out: ChatCalls = { chat, path, searches: 0, costly: [] };
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    const content = j?.message?.content;
    if (!Array.isArray(content)) continue;
    for (const part of content) {
      if (part?.type === "tool_use") {
        uses.set(part.id, { name: part.name, input: part.input });
        if (part.name === "Grep" || part.name === "Glob" || (part.name === "Bash" && SEARCH_CMD.test(part.input?.command ?? ""))) out.searches++;
      }
      if (part?.type === "tool_result") {
        const chars = resultText(part.content).length;
        const u = uses.get(part.tool_use_id);
        if (chars > COSTLY_CHARS) out.costly.push({ chat, chars, tool: u?.name ?? "?", what: what(u?.input) });
      }
    }
  }
  return out;
}

export function costLines(costly: Costly[], chats: ChatCalls[]): string[] {
  const big = [...costly].sort((a, b) => b.chars - a.chars).slice(0, COSTLY_TOP)
    .map((c) => `${Math.round(c.chars / 1000)}k chars: ${c.tool} ${c.what} (chat ${c.chat})`);
  const searched = chats.filter((c) => c.searches > 0).sort((a, b) => b.searches - a.searches).slice(0, SEARCH_TOP)
    .map((c) => `${c.searches} searches: ${c.path}`);
  return ["", "Costly calls (outputs over 20,000 characters, biggest first):", ...big,
    "", "Most searches (the chats to read for slow finds):", ...searched];
}

// Most chats first, then most failures: a kind repeated across chats is one
// no single chat's memory can fix.
export function groupKinds(failures: Failure[], since: number): Kind[] {
  const byKey = new Map<string, { count: number; chats: Set<string> }>();
  for (const f of failures) {
    if (f.at < since) continue;
    const key = kindKey(f.tool, f.text);
    if (key === null) continue;
    const k =byKey.get(key) ?? { count: 0, chats: new Set() };
    k.count++;
    k.chats.add(f.chat);
    byKey.set(key, k);
  }
  return [...byKey].map(([key, k]) => ({ key, count: k.count, chats: k.chats.size }))
    .sort((a, b) => b.chats - a.chats || b.count - a.count || a.key.localeCompare(b.key));
}

// Chat files, subagent chats counted under their parent chat.
export function chatFiles(root: string, since: number): { path: string; chat: string }[] {
  const out: { path: string; chat: string }[] = [];
  const walk = (dir: string, chat: string | null) => {
    let names: string[];
    try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name);
      let s;
      try { s = statSync(p); } catch { continue; }
      if (s.isDirectory()) walk(p, chat ?? (/^[0-9a-f-]{36}$/.test(name) ? name : null));
      else if (name.endsWith(".jsonl") && s.mtimeMs >= since) out.push({ path: p, chat: chat ?? name.replace(/\.jsonl$/, "") });
    }
  };
  walk(root, null);
  return out;
}

// Days since the newest docs/slips/<YYYY-MM-DD>.md, or null when there is none.
export function daysSinceReport(dir: string, now: number): number | null {
  let names: string[];
  try { names = readdirSync(dir); } catch { return null; }
  const dates = names.map((n) => /^(\d{4}-\d{2}-\d{2})\.md$/.exec(n)?.[1]).filter(Boolean).sort() as string[];
  if (dates.length === 0) return null;
  return Math.floor((now - Date.parse(`${dates.at(-1)}T00:00:00+05:30`)) / DAY);
}

// The weekly report's state file (#1331): scripts/weekly-report.ts writes it after a Monday comment is posted.
export const WEEKLY_STATE = join(process.env.HOME ?? "/home/joy", ".cache", "weekly-report", "last.json");
export const WEEKLY_DUE_DAYS = WINDOW_DAYS + 2; // the timer fires on Mondays; two days of slack before it counts as stopped

// Days since the last Monday comment was posted, or null when none is on record.
export function daysSinceWeekly(file: string, now: number): number | null {
  try {
    const at = Date.parse(JSON.parse(readFileSync(file, "utf8")).postedAt);
    return Number.isNaN(at) ? null : Math.floor((now - at) / DAY);
  } catch { return null; }
}

export function report(kinds: Kind[], reportAge: number | null, all: boolean): string[] {
  // A repeat is a slip (Claude used a tool wrong) or a tool problem (a guard
  // blocking harmless work); Claude sorts which when it reads the line.
  const shown = all ? kinds : kinds.filter((k) => k.chats >= MIN_CHATS).slice(0, DAILY_TOP);
  const out = shown.map((k) => all
    ? `${k.count}× in ${k.chats} chats: ${k.key}`
    : `Repeat failure: ${k.count}× in ${k.chats} chats this week: ${k.key} → Claude checks whether it's a slip or a tool problem, then proposes a fix, on the job seeker's yes`);
  if (!all && (reportAge === null || reportAge >= WEEKLY_DUE_DAYS)) {
    const when = reportAge === null ? "none on record" : `last one ${reportAge}d ago`;
    out.push(`Weekly report: overdue (${when}) → the Monday timer may have stopped: check systemctl --user status weekly-report.timer (#1331)`);
  }
  return out;
}

if (import.meta.main) {
  const now = Date.now();
  const since = now - WINDOW_DAYS * DAY;
  const all = process.argv.includes("--all");
  const files = chatFiles(PROJECTS, since);
  const failures = files.flatMap((f) => failuresIn(readFileSync(f.path, "utf8"), f.chat));
  for (const line of report(groupKinds(failures, since), daysSinceWeekly(WEEKLY_STATE, now), all)) console.log(line);
  if (all) {
    const calls = files.map((f) => callsIn(readFileSync(f.path, "utf8"), f.chat, f.path));
    // Subagent files count under their parent chat; their searches are listed per file.
    for (const line of costLines(calls.flatMap((c) => c.costly), calls)) console.log(line);
  }
}
