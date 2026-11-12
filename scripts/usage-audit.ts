// Usage audit (#945): tokens per issue, chat, model and subagent, and the cache hit rate, counted from the raw
// saved chats (~/.claude/projects/**/*.jsonl, subagent files included) since a date. Lists only; changes nothing.
//
// Run: bun scripts/usage-audit.ts [--since YYYY-MM-DD] [--by issue|chat|model|agent|day] [--top N] [--md]   (adds each row's cost at API list price)
// USAGE_AUDIT_ROOT overrides the projects folder. The default start is 2026-10-01 (the issue's window).
//
// One API call is written as several entries (one per content block), all with the same message id: each id
// counts once, from its last entry (the one holding the final output count).

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export interface Call {
  id: string;
  at: number;
  chat: string;
  issue: string;
  model: string;
  agent: "main" | "subagent";
  input: number;
  create: number;
  read: number;
  output: number;
}

export interface Tally {
  calls: number;
  input: number;
  create: number;
  read: number;
  output: number;
}

const blank = (): Tally => ({ calls: 0, input: 0, create: 0, read: 0, output: 0 });

// The issue a chat worked on: the number in its worktree folder or branch (issue-945-...), else "none".
export function issueOf(cwd = "", branch = ""): string {
  const m = (cwd + " " + branch).match(/issue-(\d+)/);
  return m ? `#${m[1]}` : "none";
}

// Calls in one saved chat file's lines. `agent` comes from the file's place (a subagents/ folder), not a flag.
export function callsIn(lines: string[], chat: string, agent: Call["agent"], since = 0): Call[] {
  const byId = new Map<string, Call>();
  for (const line of lines) {
    let x: any;
    try { x = JSON.parse(line); } catch { continue; }
    const u = x?.message?.usage;
    const id = x?.message?.id;
    if (x?.type !== "assistant" || !u || !id || x.isApiErrorMessage) continue;
    const at = Date.parse(x.timestamp);
    if (!(at >= since)) continue;
    byId.set(id, {
      id, at, chat, agent,
      issue: issueOf(x.cwd, x.gitBranch),
      model: x.message.model ?? "unknown",
      input: u.input_tokens ?? 0,
      create: u.cache_creation_input_tokens ?? 0,
      read: u.cache_read_input_tokens ?? 0,
      output: u.output_tokens ?? 0,
    });
  }
  return [...byId.values()];
}

export function tally(calls: Call[], key: (c: Call) => string): Map<string, Tally> {
  const out = new Map<string, Tally>();
  for (const c of calls) {
    const t = out.get(key(c)) ?? blank();
    t.calls++; t.input += c.input; t.create += c.create; t.read += c.read; t.output += c.output;
    out.set(key(c), t);
  }
  return out;
}

// Share of the prompt tokens served from cache: read / (read + create + uncached input).
export const hitRate = (t: Tally): number => {
  const all = t.read + t.create + t.input;
  return all ? t.read / all : 0;
};

export function walk(root: string): { path: string; chat: string; agent: Call["agent"] }[] {
  const files: { path: string; chat: string; agent: Call["agent"] }[] = [];
  const visit = (dir: string, chat: string, agent: Call["agent"]) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) visit(p, name === "subagents" ? chat : chat || name, name === "subagents" ? "subagent" : agent);
      else if (name.endsWith(".jsonl")) files.push({ path: p, chat: agent === "subagent" || !chat ? chat : name.replace(/\.jsonl$/, ""), agent });
    }
  };
  for (const proj of readdirSync(root)) {
    const pd = join(root, proj);
    if (!statSync(pd).isDirectory()) continue;
    for (const name of readdirSync(pd)) {
      const p = join(pd, name);
      if (statSync(p).isDirectory()) visit(p, name, "main");
      else if (name.endsWith(".jsonl")) files.push({ path: p, chat: name.replace(/\.jsonl$/, ""), agent: "main" });
    }
  }
  return files;
}

export function loadCalls(root: string, since: number): Call[] {
  const all: Call[] = [];
  for (const f of walk(root)) {
    if (statSync(f.path).mtimeMs < since) continue;
    all.push(...callsIn(readFileSync(f.path, "utf8").split("\n").filter(Boolean), f.chat, f.agent, since));
  }
  // A subagent's calls can be copied into its parent chat's file: count each message id once.
  const seen = new Map<string, Call>();
  for (const c of all) if (!seen.has(c.id) || c.agent === "subagent") seen.set(c.id, c);
  return [...seen.values()];
}

// List prices, USD per million tokens: input, 1h cache write, cache read, output. Source: platform.claude.com/docs/en/about-claude/pricing,
// read 2026-11-12. Every cache write is priced as 1h (an upper bound: the chats' own breakdown shows 1h writes). Haiku 5.5 is not on the
// fetched page's visible rows, so it is priced at Haiku 4.5's $1/$5 with 0.1x reads, marked unverified.
export const PRICE: Record<string, [number, number, number, number]> = {
  "claude-opus-5-5": [4, 8, 0.2, 20],
  "claude-sonnet-5-5": [2, 4, 0.1, 10],
  "claude-sonnet-5": [2, 4, 0.2, 10],
  "claude-haiku-5-5": [1, 2, 0.1, 5],
  "claude-haiku-4-5-20251001": [1, 2, 0.1, 5],
};
export function cost(t: Tally, model: string): number {
  const p = PRICE[model];
  return p ? (t.input * p[0] + t.create * p[1] + t.read * p[2] + t.output * p[3]) / 1e6 : 0;
}

const IST = 330 * 60000;
const KEYS: Record<string, (c: Call) => string> = {
  issue: (c) => c.issue,
  chat: (c) => c.chat.slice(0, 8),
  model: (c) => c.model,
  agent: (c) => c.agent,
  day: (c) => new Date(c.at + IST).toISOString().slice(0, 10),
};
const fmt = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(0) + "k" : String(n));

export function table(rows: Map<string, Tally>, top: number, md: boolean, usd?: Map<string, number>): string {
  const sorted = [...rows].sort((a, b) => b[1].create + b[1].input + b[1].output - (a[1].create + a[1].input + a[1].output)).slice(0, top);
  const head = ["name", "calls", "uncached in", "cache write", "cache read", "output", "hit rate", ...(usd ? ["API-rate cost"] : [])];
  const body = sorted.map(([k, t]) => [k, String(t.calls), fmt(t.input), fmt(t.create), fmt(t.read), fmt(t.output), (hitRate(t) * 100).toFixed(1) + "%", ...(usd ? ["$" + (usd.get(k) ?? 0).toFixed(0)] : [])]);
  return md
    ? [head, head.map(() => "---"), ...body].map((r) => `| ${r.join(" | ")} |`).join("\n")
    : [head, ...body].map((r) => r.join("\t")).join("\n");
}

if (import.meta.main) {
  const a = process.argv.slice(2);
  const opt = (n: string, d: string) => (a.includes(n) ? a[a.indexOf(n) + 1] : d);
  const since = Date.parse(opt("--since", "2026-10-01") + "T00:00:00+05:30");
  const by = opt("--by", "issue");
  if (!KEYS[by]) throw new Error(`--by must be one of ${Object.keys(KEYS).join(", ")}`);
  const root = process.env.USAGE_AUDIT_ROOT ?? join(process.env.HOME!, ".claude/projects");
  const calls = loadCalls(root, since);
  const total = tally(calls, () => "all").get("all") ?? blank();
  console.log(`# ${calls.length} calls since ${opt("--since", "2026-10-01")}, hit rate ${(hitRate(total) * 100).toFixed(1)}%\n`);
  const usd = new Map<string, number>();
  for (const c of calls) usd.set(KEYS[by](c), (usd.get(KEYS[by](c)) ?? 0) + cost({ calls: 1, input: c.input, create: c.create, read: c.read, output: c.output }, c.model));
  const sum = [...usd.values()].reduce((x, y) => x + y, 0);
  console.log(`API-rate cost of all calls (list price, 1h writes): ${sum.toFixed(0)}\n`);
  console.log(table(tally(calls, KEYS[by]), +opt("--top", "15"), a.includes("--md"), usd));
}
