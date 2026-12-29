// Tooling audit (#962): which scripts, helpers and hooks the saved chats actually run, and who calls each from code.
// Each saved chat is read once; each Bash call counts once, by its tool_use id (a resumed chat repeats earlier calls);
// "code callers" (imports, spawns, hooks, timers, workflows) are kept apart from "doc mentions" (docs, skills, rules).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export interface Target { name: string; kind: "script" | "helper" | "hook" | "laptop"; path: string }
export interface UsageRow { path: string; kind: Target["kind"]; calls: number; chats: number; last: string; codeCallers: number; docCallers: number }

const SKIP = ["node_modules", "projects", "plugins", "cache", "file-history", "shell-snapshots", "todos", "statsig", "state", ".venv", "backups"];
export function walk(d: string, skip = SKIP, out: string[] = []): string[] {
  if (!existsSync(d)) return out;
  for (const e of readdirSync(d)) {
    const p = join(d, e);
    let s;
    try { s = statSync(p); } catch { continue; }
    if (s.isDirectory()) { if (!skip.includes(e) && !e.startsWith(".git")) walk(p, skip, out); } else out.push(p);
  }
  return out;
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The pattern that finds a target in a command or file: a name shared by two files needs its folder too.
export function patternFor(t: Target, shared: boolean): RegExp {
  return new RegExp(shared ? `${esc(basename(dirname(t.path)))}/${esc(t.name)}` : `(?:^|[^A-Za-z0-9_.-])${esc(t.name)}(?![A-Za-z0-9_-])`);
}

export function findTargets(home: string): Target[] {
  const targets: Target[] = [];
  for (const p of walk(`${home}/navigator/scripts`)) {
    const e = basename(p);
    if (/\.test\.(ts|sh)$/.test(e) || /\.(md|json|html|txt|yml|svg|png)$/.test(e)) continue;
    if (/\.(ts|sh|ps1|py)$/.test(e) || statSync(p).mode & 0o100) targets.push({ name: e, kind: p.includes("/laptop/") ? "laptop" : "script", path: p });
  }
  if (existsSync(`${home}/.local/bin`)) for (const e of readdirSync(`${home}/.local/bin`)) targets.push({ name: e, kind: "helper", path: `${home}/.local/bin/${e}` });
  if (existsSync(`${home}/.claude/hooks`)) for (const e of readdirSync(`${home}/.claude/hooks`)) if (!/\.test\./.test(e) && !/\.md$/.test(e)) targets.push({ name: e, kind: "hook", path: `${home}/.claude/hooks/${e}` });
  return targets;
}

// Every distinct Bash command in one saved chat's text. `seen` is shared across chats, so a call repeated in a
// resumed chat counts once.
export function bashCommands(text: string, seen: Set<string>): { cmd: string; at: string }[] {
  const out: { cmd: string; at: string }[] = [];
  if (!text.includes('"Bash"')) return out;
  for (const line of text.split("\n")) {
    if (!line.includes('"tool_use"') || !line.includes('"Bash"')) continue;
    let o: any;
    try { o = JSON.parse(line); } catch { continue; }
    const content = o.message?.content;
    if (!Array.isArray(content)) continue;
    for (const c of content) {
      if (c?.type !== "tool_use" || c.name !== "Bash" || !c.input?.command || seen.has(c.id)) continue;
      seen.add(c.id);
      out.push({ cmd: c.input.command, at: o.timestamp ?? "" });
    }
  }
  return out;
}

// `since` (an ISO time) counts only calls from then on; a chat file untouched since then is skipped (#1365).
export function scanChats(projectsDir: string, targets: Target[], since = "") {
  const dup = new Map<string, number>();
  for (const t of targets) dup.set(t.name, (dup.get(t.name) ?? 0) + 1);
  const pats = targets.map((t) => patternFor(t, dup.get(t.name)! > 1));
  const files = walk(projectsDir, []).filter((f) => f.endsWith(".jsonl") && (!since || statSync(f).mtime.toISOString() >= since));
  const seen = new Set<string>();
  const calls = targets.map(() => ({ calls: 0, chats: new Set<string>(), last: "" }));
  let bash = 0;
  for (const f of files) {
    for (const { cmd, at } of bashCommands(readFileSync(f, "utf8"), seen)) {
      if (since && at < since) continue;
      bash++;
      targets.forEach((t, i) => {
        if (!cmd.includes(t.name) || !pats[i].test(cmd)) return;
        calls[i].calls++; calls[i].chats.add(f);
        if (at > calls[i].last) calls[i].last = at;
      });
    }
  }
  return { chatFiles: files.length, bash, calls, pats };
}

const readAll = (roots: string[], extra: string[], skip = SKIP) => {
  const m = new Map<string, string>();
  for (const r of roots) for (const p of walk(r, skip)) {
    if (/\.test\.(ts|sh)$/.test(p)) continue;
    try { if (statSync(p).size < 400_000) m.set(p, readFileSync(p, "utf8")); } catch { /* unreadable: skip */ }
  }
  for (const p of extra) if (existsSync(p)) m.set(p, readFileSync(p, "utf8"));
  return m;
};

export function usageRows(home: string, projectsDir = `${home}/.claude/projects`) {
  const targets = findTargets(home);
  const { chatFiles, bash, calls, pats } = scanChats(projectsDir, targets);
  const codeRoots = ["navigator/scripts", "navigator/resume", "navigator/tools", "navigator/.github", "navigator/plugins", ".claude/hooks", ".claude/plugins/local", ".config/systemd/user", ".config/tmux", ".local/bin"].map((r) => `${home}/${r}`);
  const docRoots = ["navigator/docs", "navigator/.claude", ".claude/skills", ".claude/rules", ".claude/agents"].map((r) => `${home}/${r}`);
  const code = readAll(codeRoots, [".claude/settings.json", "navigator/package.json", "navigator/.claude/settings.json", ".tmux.conf", ".bashrc", ".profile"].map((r) => `${home}/${r}`));
  const docs = readAll(docRoots, ["navigator/AGENTS.md", "navigator/CLAUDE.md", ".claude/CLAUDE.md"].map((r) => `${home}/${r}`));
  const rows: UsageRow[] = targets.map((t, i) => {
    const stem = t.name.replace(/\.(ts|sh)$/, "");
    const imp = new RegExp(`from ["'][^"']*/${esc(stem)}(\\.ts)?["']|import\\(["'][^"']*/${esc(stem)}`);
    const by = (m: Map<string, string>) => [...m].filter(([p, s]) => p !== t.path && (s.includes(t.name) ? pats[i].test(s) : imp.test(s))).length;
    return { path: t.path.replace(home + "/", "~/"), kind: t.kind, calls: calls[i].calls, chats: calls[i].chats.size, last: calls[i].last, codeCallers: by(code), docCallers: by(docs) };
  });
  return { chatFiles, bash, rows };
}
