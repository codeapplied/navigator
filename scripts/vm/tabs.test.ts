import { test, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { barText, crowded, notices } from "./tabs";
import type { Pane } from "./worktrees";

const dir = mkdtempSync(join(tmpdir(), "navigator-tabs-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const pane = (id: string, session: string, shown = false): Pane =>
  ({ id, where: `${session}:0.${id.slice(1)}`, session, shown, created: 0, dir: "/x", title: "" });

test("a notice stays while no client shows its tab, and goes once one does", () => {
  writeFileSync(join(dir, "line-514"), "#514");
  const away = [pane("%1", "0", true), pane("%2", "line-514")];
  expect(barText(away, new Set(), new Set(), dir)).toBe("🆕 #514 ready: press + · ");
  expect(barText(away, new Set(), new Set(), dir)).toBe("🆕 #514 ready: press + · ");
  const visited = [pane("%1", "0"), pane("%2", "line-514", true)];
  expect(barText(visited, new Set(), new Set(), dir)).toBe("");
  expect(existsSync(join(dir, "line-514"))).toBe(false);
});

test("a notice for a tab that no longer exists is dropped; the oldest waiting comes first", () => {
  writeFileSync(join(dir, "line-9"), "#9");
  expect(notices(dir, [pane("%1", "0", true)])).toEqual([]);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "line-2"), "#2");
  Bun.sleepSync(20);
  writeFileSync(join(dir, "line-1"), "#1");
  expect(notices(dir, [pane("%1", "line-1"), pane("%2", "line-2")]).map((n) => n.label)).toEqual(["#2", "#1"]);
  rmSync(join(dir, "line-1"));
  rmSync(join(dir, "line-2"));
});

test("past 4 Claude panes the oldest waiting pane is suggested; 4 or fewer, nothing; never closed by code", () => {
  const ps = ["%5", "%3", "%9", "%4", "%7"].map((id) => pane(id, "line-514"));
  const chats = new Set(ps.map((p) => p.id));
  const c = crowded(ps, chats, new Set(["%9", "%4", "%7"]));
  expect(c).toHaveLength(1);
  expect(c[0].count).toBe(5);
  expect(c[0].close?.id).toBe("%4");
  expect(c[0].finished).toBe(false);
  // only a pane whose work is done is called finished, and preferred
  const f = crowded(ps, chats, new Set(["%9", "%4", "%7"]), new Set(["%7"]));
  expect(f[0].close?.id).toBe("%7");
  expect(f[0].finished).toBe(true);
  expect(crowded(ps, chats, new Set())[0].close).toBeNull();
  expect(crowded(ps.slice(1), chats, new Set())).toEqual([]);
  expect(barText(ps, chats, new Set(["%9"]), join(dir, "none"))).toContain("✂ 5 panes in line-514: close %9 (line-514:0.9, waiting on you, check first)");
});

test("navi-tab.sh attaches to the oldest waiting tab, else starts a fresh main tab with Claude", () => {
  const bin = join(dir, "bin");
  mkdirSync(bin, { recursive: true });
  const log = join(dir, "tmux.log");
  writeFileSync(join(bin, "tmux"), `#!/bin/bash\necho "tmux $*" >> "${log}"\nif [ "$1" = list-sessions ]; then printf '$7\\t\\tline-514\\n'; fi\nexit 0\n`, { mode: 0o755 });
  const notes = join(dir, "n");
  mkdirSync(notes);
  const run = () => Bun.spawnSync(["bash", join(import.meta.dir, "navi-tab.sh")], { env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, NAVI_TABS_DIR: notes }, stderr: "pipe" });
  run();
  expect(Bun.file(log).size).toBeGreaterThan(0);
  const logged = require("node:fs").readFileSync(log, "utf8");
  expect(logged).toContain("new-session -s main·");
  expect(logged).toMatch(new RegExp(`-s main·(\\d{6}) -n chat -c ${dir}/navigator claude --name main·\\d{4}; exec bash -l`)); // each own chat a name of its own, the time it opened (2026-12-25) // /exit ends Claude only; the tab keeps a shell in ~/navigator (#608)
  rmSync(log);
  writeFileSync(join(notes, "line-gone"), "#1");
  Bun.sleepSync(20);
  writeFileSync(join(notes, "line-514"), "#514");
  run();
  expect(require("node:fs").readFileSync(log, "utf8")).toContain("attach -t $7");
});
