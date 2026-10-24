// Work tabs (#520): one tmux session (a VS Code tab) per line of work, named line-<n> after the top
// issue. claude-pane-place.sh leaves a notice file per new tab in ~/.cache/navi-tabs; the bar shows
// "🆕 #514 ready: press +" until a client shows that session (navi-tab.sh, the + profile, attaches to
// the oldest). Past CAP Claude panes in one tab the bar and the Work map suggest closing the oldest
// finished one; Claude never closes it (decision 5).
//
//   bun tabs.ts bar    tmux bar segment: notices and crowded tabs, empty when none
//
// Tests: bun test scripts/vm/tabs.test.ts
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmuxPanes, sessions, savedRows, type Pane, type Row } from "./worktrees";
import { waitingPanes } from "./workmap";

export const CAP = 4;
export const NOTICES = process.env.NAVI_TABS_DIR ?? `${process.env.HOME}/.cache/navi-tabs`;

export interface Notice { session: string; label: string; since: number }

// The notice files (line-<n>, the line's top issue), oldest first. A tab is found by its @line option,
// else by its name. A file is deleted once a client shows its tab or the tab is gone (#583).
export function notices(dir: string, panes: Pane[]): Notice[] {
  if (!existsSync(dir)) return [];
  const keys = (p: Pane) => [p.session, ...(p.line ? [`line-${p.line}`] : [])];
  const shown = new Set(panes.filter((p) => p.shown).flatMap(keys));
  const alive = new Set(panes.flatMap(keys));
  const out: Notice[] = [];
  for (const session of readdirSync(dir)) {
    const f = `${dir}/${session}`;
    if (shown.has(session) || !alive.has(session)) { rmSync(f, { force: true }); continue; }
    out.push({ session: panes.find((p) => keys(p).includes(session))?.session ?? session, label: readFileSync(f, "utf8").trim() || session, since: statSync(f).mtimeMs });
  }
  return out.sort((a, b) => a.since - b.since);
}

export interface Crowd { session: string; count: number; close: Pane | null; finished: boolean }

// Panes whose worktree's work is done: its issue is closed or its PR merged. A chat waiting on the
// job seeker is not enough: it may be waiting on an answer.
export function finishedPanes(rows: Row[]): Set<string> {
  return new Set(rows.filter((r) => !r.main && (r.issueState === "closed" || r.pr?.state === "merged")).flatMap((r) => r.panes.map((p) => p.id)));
}

// Tabs with more than CAP Claude panes. close: the oldest (lowest id) pane whose work is finished and
// whose chat waits; else the oldest waiting one, flagged finished: false.
export function crowded(panes: Pane[], chats: Set<string>, waiting: Set<string>, done: Set<string> = new Set(), cap = CAP): Crowd[] {
  const by = new Map<string, Pane[]>();
  for (const p of panes) if (chats.has(p.id)) by.set(p.session, [...(by.get(p.session) ?? []), p]);
  const oldest = (ps: Pane[]) => ps.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))[0] ?? null;
  return [...by].filter(([, ps]) => ps.length > cap).map(([session, ps]) => {
    const fin = oldest(ps.filter((p) => waiting.has(p.id) && done.has(p.id)));
    const wait = fin ?? oldest(ps.filter((p) => waiting.has(p.id)));
    return { session, count: ps.length, close: wait, finished: !!fin };
  });
}

export const noticeText = (ns: Notice[]) => ns.map((n) => `🆕 ${n.label} ready: press +`).join(" ");
export const crowdText = (c: Crowd) =>
  `${c.count} panes in ${c.session}${c.close ? `: close ${c.close.id} (${c.close.where}, ${c.finished ? "finished" : "waiting on you, check first"})` : ": none waiting yet"}`;

export function barText(panes: Pane[], chats: Set<string>, waiting: Set<string>, dir = NOTICES, done: Set<string> = new Set()): string {
  const parts = [noticeText(notices(dir, panes)), ...crowded(panes, chats, waiting, done).map((c) => `✂ ${crowdText(c)}`)].filter(Boolean);
  return parts.length ? parts.join(" · ") + " · " : "";
}

if (import.meta.main) {
  if (process.argv[2] === "bar") {
    mkdirSync(NOTICES, { recursive: true });
    const chats = new Set(sessions().map((s) => s.pane).filter((p): p is string => !!p));
    process.stdout.write(barText(await tmuxPanes(), chats, waitingPanes(), NOTICES, finishedPanes(savedRows())));
  } else {
    console.error("usage: tabs.ts bar");
    process.exit(2);
  }
}
