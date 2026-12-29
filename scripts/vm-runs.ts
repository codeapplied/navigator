// The runs column of the VM map (#1365, D18, D23): how often each part actually ran, a count, never a verdict.
// Scripts and helpers: Bash calls in the saved chats over the last 30 days (tooling-audit/usage.ts reads them).
// Hook files: hook records in the saved chats over the same days whose command names the file; a record that
//   only says "command hook 1" names no file, so this undercounts.
// Skills: Claude Code's own `/skill-doctor` table, run headless (all-time uses and when last used, not 30 days).
import { readFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import { scanChats, walk, type Target } from "./tooling-audit/usage.ts";

export const DAYS = 30;

export interface RunTarget { path: string; kind: "script" | "helper" | "hook" }

// Runs per path since `since` (an ISO time). Every target gets a number, 0 included.
export function countRuns(projectsDir: string, since: string, targets: RunTarget[]): Map<string, number> {
  const out = new Map<string, number>(targets.map((t) => [t.path, 0]));
  const bashTargets: Target[] = targets.filter((t) => t.kind !== "hook").map((t) => ({ name: basename(t.path), kind: t.kind as "script" | "helper", path: t.path }));
  const { calls } = scanChats(projectsDir, bashTargets, since);
  bashTargets.forEach((t, i) => out.set(t.path, calls[i].calls));

  const hooks = targets.filter((t) => t.kind === "hook");
  if (!hooks.length) return out;
  const seen = new Set<string>();
  for (const f of walk(projectsDir, []).filter((f) => f.endsWith(".jsonl") && statSync(f).mtime.toISOString() >= since)) {
    for (const line of readFileSync(f, "utf8").split("\n")) {
      if (!line.includes('"type":"hook_')) continue;
      let o: any; try { o = JSON.parse(line); } catch { continue; }
      const a = o.attachment;
      if (!a || typeof a.command !== "string" || !String(a.type).startsWith("hook_") || (o.timestamp ?? "") < since) continue;
      const key = `${a.toolUseID ?? o.uuid ?? o.timestamp}|${a.command}`;
      if (seen.has(key)) continue;
      seen.add(key);
      for (const t of hooks) if (a.command.split(/\s+/).some((w: string) => basename(w) === basename(t.path))) out.set(t.path, out.get(t.path)! + 1);
    }
  }
  return out;
}

// `/skill-doctor`'s table. It stops loudly when the table's header is not the one this reads (D23): a changed
// shape must fail here, not fill the column with wrong numbers.
export function parseSkillDoctor(text: string): Map<string, string> {
  const lines = text.split("\n");
  const head = lines.findIndex((l) => /^\s*skill\s+source\s+context\s+7d tokens\s+uses\s+last used\s*$/.test(l));
  if (head < 0) throw new Error("/skill-doctor's table has changed: no header `skill source context 7d tokens uses last used`");
  const out = new Map<string, string>();
  for (const l of lines.slice(head + 1)) {
    if (!l.trim()) break;
    const m = l.match(/^\s+(\S+)\s+\S+\s+.+?\s+([\d.,]+k?)×\s+(.+?)\s*$/);
    if (!m) throw new Error(`/skill-doctor row not understood: ${l.trim().slice(0, 80)}`);
    out.set(m[1], m[2] === "0" ? "0" : `${m[2]}, last ${m[3]}`); // a count past 999 may read "1,234" or "1.2k": kept as printed
  }
  if (!out.size) throw new Error("/skill-doctor's table has no rows");
  return out;
}

// The window's start as an ISO time.
export const sinceIso = (now = Date.now(), days = DAYS) => new Date(now - days * 86_400_000).toISOString();
