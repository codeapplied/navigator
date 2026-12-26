// Tab notices (#520, changed by PR #1308): a chat Claude opens out of the job seeker's sight leaves a
// notice file in ~/.cache/navi-tabs, its text the bar's words, shown in the bar and the Work map:
//   <tab name> or line-<n>   "#514 ready: Ctrl+b w": a background tab no VS Code tab shows yet; gone
//                            once one shows it (+ opens a bare terminal since PR #1308, so the list does it)
//   beside-<tab name>        "#514 opened beside main·desk": a chat that split in beside its asker in a
//                            tab the job seeker wasn't looking at; gone once that tab is the one they use
// No limit on chats in a tab (PR #1308, reversing #520's crowd note past 4).
//
//   bun tabs.ts bar    tmux bar segment: the notices, empty when none
//
// Tests: bun test scripts/vm/tabs.test.ts
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmuxPanes, TMUX, type Pane } from "./worktrees";
import { barText as shutdownBar, beforeBoot, bootTime, closedChats, liveChats } from "./shutdown-chats";

export const NOTICES = process.env.NAVI_TABS_DIR ?? `${process.env.HOME}/.cache/navi-tabs`;

export interface Notice { session: string; label: string; since: number }

// The tab the job seeker is using: the session of the client they typed in last.
export function focusedTab(): string | null {
  const p = Bun.spawnSync([...TMUX, "list-clients", "-F", "#{client_activity} #{session_name}"], { stdout: "pipe", stderr: "ignore" });
  const rows = p.stdout.toString().split("\n").filter(Boolean).map((l) => l.split(" "));
  rows.sort((a, b) => Number(b[0]) - Number(a[0]));
  return rows[0] ? rows[0].slice(1).join(" ") : null;
}

// The notice files, oldest first. A ready tab is found by its @line option, else by its name; a file is
// deleted once a client shows its tab, a beside notice once its tab is the focused one, either once the
// tab is gone (#583).
export function notices(dir: string, panes: Pane[], focused: string | null = null): Notice[] {
  if (!existsSync(dir)) return [];
  const keys = (p: Pane) => [p.session, ...(p.line ? [`line-${p.line}`] : [])];
  const shown = new Set(panes.filter((p) => p.shown).flatMap(keys));
  const alive = new Set(panes.flatMap(keys));
  const out: Notice[] = [];
  for (const file of readdirSync(dir)) {
    const f = `${dir}/${file}`;
    const beside = file.startsWith("beside-");
    const session = beside ? file.slice(7) : file;
    if (!alive.has(session) || (beside ? focused === session : shown.has(session))) { rmSync(f, { force: true }); continue; }
    const label = readFileSync(f, "utf8").trim() || `${session} ready: Ctrl+b w`;
    out.push({ session: panes.find((p) => keys(p).includes(session))?.session ?? session, label, since: statSync(f).mtimeMs });
  }
  return out.sort((a, b) => a.since - b.since);
}

export const noticeText = (ns: Notice[]) => ns.map((n) => `🆕 ${n.label}`).join(" ");

// Tmux sessions no VS Code tab shows and no notice names (2026-12-26): t in the open menu leaves the
// session it replaced running unseen, so the bar counts them; Ctrl+b w lists them.
export function unseen(panes: Pane[], ns: Notice[]): string[] {
  const named = new Set(ns.map((n) => n.session));
  const shown = new Set(panes.filter((p) => p.shown).map((p) => p.session));
  return [...new Set(panes.map((p) => p.session))].filter((s) => !shown.has(s) && !named.has(s));
}

export function barText(panes: Pane[], dir = NOTICES, focused: string | null = null): string {
  const ns = notices(dir, panes, focused);
  const n = unseen(panes, ns).length;
  const t = [noticeText(ns), n ? `🙈 ${n} in no VS Code tab: Ctrl+b w` : ""].filter(Boolean).join(" ");
  return t ? t + " · " : "";
}

if (import.meta.main) {
  if (process.argv[2] === "bar") {
    mkdirSync(NOTICES, { recursive: true });
    // The chats the last shutdown closed lead the bar until reopened (shutdown-chats.ts, 2026-12-26).
    const boot = bootTime();
    process.stdout.write(shutdownBar(closedChats(beforeBoot(boot), boot, liveChats())) + barText(await tmuxPanes(), NOTICES, focusedTab()));
  } else {
    console.error("usage: tabs.ts bar");
    process.exit(2);
  }
}
