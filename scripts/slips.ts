// Counts Claude's failed tool calls in the saved chats, by error text, so slips
// are found from the record instead of Claude's own reports (#220). Free: no
// Claude usage. The weekly /insights run covers what a count can't see
// (unchecked claims, jargon); this covers the exact counts /insights leaves out.
//
// Default output feeds what's-waiting: a `Repeat failure:` line for each of the 5
// kinds of failure seen in the most chats (3 or more) in the last 7 days, then a `Slips review:` line when the
// newest weekly report in docs/slips/ is 7 or more days old (or missing).
// --all prints every kind, for the weekly report file.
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

export function report(kinds: Kind[], reportAge: number | null, all: boolean): string[] {
  // A repeat is a slip (Claude used a tool wrong) or a tool problem (a guard
  // blocking harmless work); Claude sorts which when it reads the line.
  const shown = all ? kinds : kinds.filter((k) => k.chats >= MIN_CHATS).slice(0, DAILY_TOP);
  const out = shown.map((k) => all
    ? `${k.count}× in ${k.chats} chats: ${k.key}`
    : `Repeat failure: ${k.count}× in ${k.chats} chats this week: ${k.key} → Claude checks whether it's a slip or a tool problem, then proposes a fix, on the job seeker's yes`);
  if (!all && (reportAge === null || reportAge >= WINDOW_DAYS)) {
    const when = reportAge === null ? "none yet" : `last one ${reportAge}d ago`;
    out.push(`Slips review: weekly report due (${when}) → on the job seeker's yes, Claude runs /insights in a new window and writes docs/slips/<date>.md`);
  }
  return out;
}

if (import.meta.main) {
  const now = Date.now();
  const since = now - WINDOW_DAYS * DAY;
  const failures = chatFiles(PROJECTS, since).flatMap((f) => failuresIn(readFileSync(f.path, "utf8"), f.chat));
  for (const line of report(groupKinds(failures, since), daysSinceReport(REPORTS, now), process.argv.includes("--all"))) console.log(line);
}
