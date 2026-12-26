import { test, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync, readFileSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { barText, notices } from "./tabs";
import type { Pane } from "./worktrees";

const dir = mkdtempSync(join(tmpdir(), "navigator-tabs-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const nd = join(dir, "nd"); // the notice tests own folder
mkdirSync(nd, { recursive: true });
const pane = (id: string, session: string, shown = false): Pane =>
  ({ id, where: `${session}:0.${id.slice(1)}`, session, shown, created: 0, nd: "/x", title: "" });

test("a ready notice stays while no client shows its tab, and goes once one does; its words come from the file", () => {
  writeFileSync(join(nd, "line-514"), "#514 ready: Ctrl+b w");
  const away = [pane("%1", "0", true), pane("%2", "line-514")];
  expect(barText(away, nd)).toBe("🆕 #514 ready: Ctrl+b w · ");
  expect(barText(away, nd)).toBe("🆕 #514 ready: Ctrl+b w · ");
  const visited = [pane("%1", "0"), pane("%2", "line-514", true)];
  expect(barText(visited, nd)).toBe("🙈 1 in no VS Code tab: Ctrl+b w · "); // "0" is now shown nowhere
  expect(existsSync(join(nd, "line-514"))).toBe(false);
});

test("a beside notice stays until its tab is the one in use, even while shown in a tab (PR #1308, Q16)", () => {
  writeFileSync(join(nd, "beside-main·desk"), "issue-514 opened beside main·desk");
  const ps = [pane("%1", "main·desk", true), pane("%2", "other", true)];
  expect(barText(ps, nd, "other")).toBe("🆕 issue-514 opened beside main·desk · ");
  expect(barText(ps, nd, "main·desk")).toBe("");
  expect(existsSync(join(nd, "beside-main·desk"))).toBe(false);
  writeFileSync(join(nd, "beside-gone"), "x opened beside gone");
  expect(barText(ps, nd, "other")).toBe("");
});

test("an empty notice file still reads; a notice for a tab that no longer exists is dropped; the oldest comes first", () => {
  writeFileSync(join(nd, "job·x"), "");
  expect(notices(nd, [pane("%1", "job·x")]).map((n) => n.label)).toEqual(["job·x ready: Ctrl+b w"]);
  rmSync(join(nd, "job·x"));
  writeFileSync(join(nd, "line-9"), "#9");
  expect(notices(nd, [pane("%1", "0", true)])).toEqual([]);
  mkdirSync(nd, { recursive: true });
  writeFileSync(join(nd, "line-2"), "#2");
  Bun.sleepSync(20);
  writeFileSync(join(nd, "line-1"), "#1");
  expect(notices(nd, [pane("%1", "line-1"), pane("%2", "line-2")]).map((n) => n.label)).toEqual(["#2", "#1"]);
  rmSync(join(nd, "line-1"));
  rmSync(join(nd, "line-2"));
});

test("no limit on chats in a tab: many panes give no note (PR #1308, reversing #520's crowd note)", () => {
  const ps = ["%5", "%3", "%9", "%4", "%7", "%8"].map((id) => pane(id, "line-514", true));
  expect(barText(ps, join(nd, "none"))).toBe("");
});

test("the bar counts tmux sessions no VS Code tab shows, except one a notice already names (2026-12-26)", () => {
  const ps = [pane("%1", "main·desk", true), pane("%2", "left"), pane("%3", "left"), pane("%4", "also")];
  expect(barText(ps, join(nd, "none"))).toBe("🙈 2 in no VS Code tab: Ctrl+b w · ");
  writeFileSync(join(nd, "also"), "also ready: Ctrl+b w");
  expect(barText(ps, nd)).toBe("🆕 also ready: Ctrl+b w 🙈 1 in no VS Code tab: Ctrl+b w · ");
  rmSync(join(nd, "also"));
  expect(barText([pane("%1", "main·desk", true)], join(nd, "none"))).toBe("");
});

// navi-tab.sh, the + button, against a fake tmux that logs its calls
const bin = join(dir, "bin");
const log = join(dir, "tmux.log");
const next = join(dir, "next");
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "tmux"), `#!/bin/bash\necho "tmux $*" >> "${log}"\n[ "$1" = has-session ] && [ "$3" = '$gone' ] && exit 1\nexit 0\n`, { mode: 0o755 });
const notes = join(dir, "n");
mkdirSync(notes, { recursive: true });
const plus = () => {
  rmSync(log, { force: true });
  Bun.spawnSync(["bash", join(import.meta.dir, "navi-tab.sh")], { env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, NAVI_TABS_DIR: notes, OPEN_NEXT: next }, stderr: "pipe" });
  return readFileSync(log, "utf8");
};

test("+ opens a bare terminal in ~/navigator, no Claude, even with a chat waiting for a tab (PR #1308)", () => {
  writeFileSync(join(notes, "line-514"), "#514 ready: Ctrl+b w");
  const l = plus();
  expect(l).toMatch(new RegExp(`new-session -s shell·\\d{6} -c ${dir}/navigator\\n$`));
  expect(l).not.toContain("claude");
  expect(l).not.toContain("attach");
});

test("+ within 2 minutes of n opens the pick, once; an old or gone hand-off gives a bare terminal", () => {
  writeFileSync(next, "$7\n");
  expect(plus()).toContain("attach -t $7");
  expect(existsSync(next)).toBe(false);
  expect(plus()).toContain("new-session -s shell·");
  writeFileSync(next, "$7\n");
  const old = Date.now() / 1000 - 180;
  utimesSync(next, old, old);
  expect(plus()).not.toContain("attach");
  writeFileSync(next, "$gone\n");
  expect(plus()).not.toContain("attach");
});
