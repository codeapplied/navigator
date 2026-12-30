// How lean each navigator agent starts (#1426, #1425 D4). Two checks:
//   - flag: every `.claude/agents/*.md` sets `omitClaudeMd: true` in its frontmatter, so it starts without the
//     always-read files (~/.claude/CLAUDE.md, the rules, navigator CLAUDE.md, AGENTS.md: about 10K tokens it
//     doesn't use). agent-start.test.ts fails on a file without it.
//   - size: the newest saved run of each agent, its first turn's context (new + cache write + cache read) against
//     WARN_TOKENS. Only ever a warning, never a failure (#1311 D1, the job seeker: "no hard limit").
// Run: bun scripts/agent-start.ts   prints one line per agent: flag, newest run's first-turn tokens, ⚠ above the mark.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const WARN_TOKENS = 12_000;
export const AGENTS_DIR = join(import.meta.dir, "../.claude/agents");

export function agentNames(dir = AGENTS_DIR): string[] {
  return readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort();
}

// The frontmatter between the first two `---` lines; a file without one has no flag.
export function hasOmitFlag(text: string): boolean {
  const m = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---\n/);
  return !!m && /^omitClaudeMd:\s*true\s*$/m.test(m[1]);
}

// First assistant turn's whole context in a saved run file (jsonl), or null when it holds none yet.
export function firstTurnTokens(jsonl: string): number | null {
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    let o: any;
    try { o = JSON.parse(line); } catch { continue; } // a half-written last line
    const u = o?.type === "assistant" ? o.message?.usage : null;
    if (u) return (u.input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  }
  return null;
}

// The newest saved run per agent type, from every chat's subagents folder.
export function newestRuns(names: string[], root = join(homedir(), ".claude/projects")): Map<string, { file: string; mtime: number }> {
  const out = new Map<string, { file: string; mtime: number }>();
  if (!existsSync(root)) return out;
  for (const p of readdirSync(root)) {
    const pd = join(root, p);
    let sessions: string[];
    try { sessions = readdirSync(pd); } catch { continue; }
    for (const s of sessions) {
      const sd = join(pd, s, "subagents");
      if (!existsSync(sd)) continue;
      for (const f of readdirSync(sd)) {
        if (!f.endsWith(".meta.json")) continue;
        let meta: any;
        try { meta = JSON.parse(readFileSync(join(sd, f), "utf8")); } catch { continue; }
        if (!names.includes(meta?.agentType)) continue;
        const file = join(sd, f.replace(/\.meta\.json$/, ".jsonl"));
        if (!existsSync(file)) continue;
        const mtime = Bun.file(file).lastModified;
        const had = out.get(meta.agentType);
        if (!had || mtime > had.mtime) out.set(meta.agentType, { file, mtime });
      }
    }
  }
  return out;
}

if (import.meta.main) {
  const names = agentNames();
  const runs = newestRuns(names);
  for (const n of names) {
    const flag = hasOmitFlag(readFileSync(join(AGENTS_DIR, `${n}.md`), "utf8")) ? "flag ok" : "NO omitClaudeMd";
    const run = runs.get(n);
    const t = run ? firstTurnTokens(readFileSync(run.file, "utf8")) : null;
    const size = t == null ? "no saved run" : `${t} tokens at start${t > WARN_TOKENS ? ` ⚠ above ${WARN_TOKENS}` : ""}`;
    console.log(`${n}: ${flag} · ${size}`);
  }
}
