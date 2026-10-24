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
import { tmuxPanes, sessions, type Pane } from "./worktrees";
import { waitingPanes } from "./workmap";

export const CAP = 4;
export const NOTICES = process.env.NAVI_TABS_DIR ?? `${process.env.HOME}/.cache/navi-tabs`;

export interface Notice { session: string; label: string; since: number }

// The notice files, oldest first. A file is deleted once a client shows its session or the session is gone.
export function notices(dir: string, panes: Pane[]): Notice[] {
  if (!existsSync(dir)) return [];
  const shown = new Set(panes.filter((p) => p.shown).map((p) => p.session));
  const alive = new Set(panes.map((p) => p.session));
  const out: Notice[] = [];
  for (const session of readdirSync(dir)) {
    const f = `${dir}/${session}`;
    if (shown.has(session) || !alive.has(session)) { rmSync(f, { force: true }); continue; }
    out.push({ session, label: readFileSync(f, "utf8").trim() || session, since: statSync(f).mtimeMs });
  }
  return out.sort((a, b) => a.since - b.since);
}

export interface Crowd { session: string; count: number; close: Pane | null }

// Tabs with more than CAP Claude panes; close: the oldest pane (lowest id) whose chat waits on the
// job seeker, the nearest thing to finished.
export function crowded(panes: Pane[], chats: Set<string>, waiting: Set<string>, cap = CAP): Crowd[] {
  const by = new Map<string, Pane[]>();
  for (const p of panes) if (chats.has(p.id)) by.set(p.session, [...(by.get(p.session) ?? []), p]);
  return [...by].filter(([, ps]) => ps.length > cap).map(([session, ps]) => ({
    session,
    count: ps.length,
    close: ps.filter((p) => waiting.has(p.id)).sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)))[0] ?? null,
  }));
}

export const noticeText = (ns: Notice[]) => ns.map((n) => `🆕 ${n.label} ready: press +`).join(" ");
export const crowdText = (c: Crowd) =>
  `${c.count} panes in ${c.session}${c.close ? `: close ${c.close.id} (${c.close.where}, finished)` : ": none finished yet"}`;

export function barText(panes: Pane[], chats: Set<string>, waiting: Set<string>, dir = NOTICES): string {
  const parts = [noticeText(notices(dir, panes)), ...crowded(panes, chats, waiting).map((c) => `✂ ${crowdText(c)}`)].filter(Boolean);
  return parts.length ? parts.join(" · ") + " · " : "";
}

if (import.meta.main) {
  if (process.argv[2] === "bar") {
    mkdirSync(NOTICES, { recursive: true });
    const chats = new Set(sessions().map((s) => s.pane).filter((p): p is string => !!p));
    process.stdout.write(barText(await tmuxPanes(), chats, waitingPanes()));
  } else {
    console.error("usage: tabs.ts bar");
    process.exit(2);
  }
}
