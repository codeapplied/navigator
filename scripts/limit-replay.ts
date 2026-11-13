// Limit replay (#887): every usage-limit line Claude Code wrote in the saved chats since a date, with the chat's
// state at the hit, the reset time, the next line, who wrote it (the job seeker, Claude Code's auto-continue, a
// background job, another chat, or nobody yet) and the minutes from reset to it. Its Check line: after a hit with
// auto-continue on, the next line is "auto-continue" within minutes of the reset. Lists only; changes nothing.
//
// Run: bun scripts/limit-replay.ts [--since YYYY-MM-DD] [--md]   (default: the last 14 days)
// Reads ~/.claude/projects/**/*.jsonl (LIMIT_REPLAY_ROOT overrides it).

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// The two prompts Claude Code 2.1.311 sends at reset (its quota auto-resume module).
export const AUTO = /usage limit has reset\. Continue the task|usage is available again before the usage-limit reset/;
const IST = 330 * 60000;

export interface Hit {
  chat: string;
  hitAt: number;
  reset: string;
  resetAt: number;
  state: string;
  nextAt: number | null;
  who: "job seeker" | "auto-continue" | "background job" | "another chat" | "nobody yet";
}

const text = (c: any): string =>
  typeof c === "string" ? c : Array.isArray(c) ? c.map((b: any) => b.text ?? (typeof b.content === "string" ? b.content : "")).join(" ") : "";
const isToolResult = (x: any) => Array.isArray(x?.message?.content) && x.message.content.some((b: any) => b.type === "tool_result");
const sender = (t: string) => (/task-notification|SYSTEM NOTIFICATION/.test(t) ? "background job" : /cross-session-message/.test(t) ? "another chat" : null);

// The reset time a limit line names ("resets 2:30pm"), in IST, on the hit's day or the next.
export function resetAt(hitAt: number, reset: string): number {
  const [, hh, mm = "0", ap] = reset.match(/^(\d+)(?::(\d+))?(am|pm)$/)!;
  const d = new Date(hitAt + IST);
  let at = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), (+hh % 12) + (ap === "pm" ? 12 : 0), +mm) - IST;
  if (at < hitAt) at += 86400000;
  return at;
}

// The hits in one saved chat's entries. A real limit line is Claude Code's own error entry, not Claude quoting one.
export function hitsIn(chat: string, entries: any[], since = 0): Hit[] {
  const lines = entries.filter((x) => x && (x.type === "user" || x.type === "assistant") && x.timestamp && !x.isSidechain);
  const hits: Hit[] = [];
  lines.forEach((x, i) => {
    if (x.type !== "assistant" || x.isApiErrorMessage !== true || x.error !== "rate_limit") return;
    const m = text(x.message?.content).match(/limit · resets ([0-9:apm]+)/);
    const hitAt = Date.parse(x.timestamp);
    if (!m || hitAt < since) return;
    const before = lines.slice(0, i);
    const prev = [...before].reverse().find((y) => y.type === "user");
    const ptext = text(prev?.message?.content);
    const started = new Set<string>(), ended = new Set<string>();
    for (const y of before) {
      const all = JSON.stringify(y.message?.content ?? "");
      for (const id of all.matchAll(/running in background with ID: (\w+)/g)) started.add(id[1]);
      for (const id of all.matchAll(/<task-id>(\w+)<\\?\/task-id>/g)) ended.add(id[1]);
    }
    const bg = [...started].filter((id) => !ended.has(id)).length;
    const opening = AUTO.test(ptext) ? "right after an auto-continue" : isToolResult(prev) ? "mid-turn (after a tool result)"
      : `turn start (after ${({ "background job": "a background job's notice", "another chat": "another chat's message" } as any)[sender(ptext) ?? ""] ?? "the job seeker's prompt"})`;
    const next = lines.slice(i + 1).find((y) => y.type === "user" && !isToolResult(y));
    const ntext = text(next?.message?.content);
    hits.push({
      chat, hitAt, reset: m[1], resetAt: resetAt(hitAt, m[1]),
      state: bg ? `${opening}, ${bg} background job${bg > 1 ? "s" : ""} running` : opening,
      nextAt: next ? Date.parse(next.timestamp) : null,
      who: !next ? "nobody yet" : AUTO.test(ntext) ? "auto-continue" : (sender(ntext) ?? "job seeker") as Hit["who"],
    });
  });
  return hits;
}

export function report(hits: Hit[], md: boolean): string {
  const ist = (ms: number) => new Date(ms + IST).toISOString().slice(5, 16).replace("T", " ");
  const wait = (h: Hit) => (h.nextAt === null ? null : Math.round((h.nextAt - h.resetAt) / 60000));
  const sorted = [...hits].sort((a, b) => a.hitAt - b.hitAt);
  const out = md
    ? ["| Hit (IST) | Chat | Resets | State at the hit | Next line, min after reset | Who wrote it |", "|---|---|---|---|---|---|",
       ...sorted.map((h) => `| ${ist(h.hitAt)} | \`${h.chat}\` | ${h.reset} | ${h.state} | ${wait(h) ?? "none"} | ${h.who} |`)]
    : sorted.map((h) => [ist(h.hitAt), h.chat, h.reset, h.state, wait(h) ?? "-", h.who].join("\t"));
  const w = sorted.map(wait).filter((x): x is number => x !== null).sort((a, b) => a - b);
  const by = (k: Hit["who"]) => sorted.filter((h) => h.who === k).length;
  out.push("", `hits ${sorted.length}; next line by: job seeker ${by("job seeker")}, auto-continue ${by("auto-continue")}, background job ${by("background job")}, another chat ${by("another chat")}, nobody yet ${by("nobody yet")}; median ${w[Math.floor(w.length / 2)] ?? "-"} min after reset`);
  return out.join("\n");
}

// The watch's question (issue-window.sh, #887): is this chat waiting out a usage limit right now? Yes when its last
// turn line is the limit error and the reset, plus the 30-90 s Claude Code waits and a little slack, is still ahead.
export function atLimit(entries: any[], now = Date.now(), slackMs = 5 * 60000): { reset: string; passed: boolean } | null {
  const lines = entries.filter((x) => x && (x.type === "user" || x.type === "assistant") && x.timestamp && !x.isSidechain);
  const x = lines.at(-1);
  if (!x || x.type !== "assistant" || x.isApiErrorMessage !== true || x.error !== "rate_limit") return null;
  const m = text(x.message?.content).match(/limit · resets ([0-9:apm]+)(\s*\([^)]*\))?/);
  if (!m) return null;
  return { reset: m[1] + (m[2] ?? ""), passed: now > resetAt(Date.parse(x.timestamp), m[1]) + slackMs };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  // bun scripts/limit-replay.ts --at-limit <chat.jsonl>: prints the reset; exit 0 still waiting, 2 reset passed, 1 not at the limit
  if (args[0] === "--at-limit") {
    let entries: any[] = [];
    try { entries = readFileSync(args[1], "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }); } catch {}
    const a = atLimit(entries);
    if (!a) process.exit(1);
    console.log(a.reset);
    process.exit(a.passed ? 2 : 0);
  }
  const i = args.indexOf("--since");
  const since = i >= 0 ? Date.parse(args[i + 1] + "T00:00:00+05:30") : Date.now() - 14 * 86400000;
  const root = process.env.LIMIT_REPLAY_ROOT ?? join(process.env.HOME ?? "/home/joy", ".claude/projects");
  const hits: Hit[] = [];
  for (const d of readdirSync(root)) {
    const dir = join(root, d);
    if (!statSync(dir).isDirectory()) continue;
    for (const f of readdirSync(dir)) {
      const p = join(dir, f);
      if (!f.endsWith(".jsonl") || statSync(p).mtimeMs < since) continue;
      const entries = readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } });
      hits.push(...hitsIn(f.slice(0, 8), entries, since));
    }
  }
  console.log(report(hits, args.includes("--md")));
}
