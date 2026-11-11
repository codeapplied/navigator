import { test, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, readChip } from "./family-check.ts";

// An A→B→C→D family and a second one planted on a private tmux server, never the job seeker's: each
// pane's strip drawn by pane-where.sh as tmux runs it, then checked against the launch records (#890).
const WHERE = join(import.meta.dir, "pane-where.sh");
const root = mkdtempSync(join(tmpdir(), "t890-"));
const sock = `t890-${process.pid}`;
const env: Record<string, string | undefined> = { ...process.env };
delete env.TMUX;
delete env.TMUX_PANE;
for (const k of ["FAMILY_SESSIONS", "ISSUE_WINDOW_STATE", "NAVI_WT_CACHE", "CLAUDE_WAITING_DIR"]) env[k] = join(root, "empty-" + k);
env.FAMILY_COLOURS = join(root, "colours.json");
const T = (...a: string[]) => Bun.spawnSync(["tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
afterAll(() => {
  const s = T("display", "-p", "#{socket_path}");
  T("kill-server");
  if (s) rmSync(s, { force: true });
  rmSync(root, { recursive: true, force: true });
});

const build = (parent: string, n: number) => `NAVI_PARENT=${parent} sh -c ': issue-window.sh run ${n} x; exec tail -f /dev/null'`;
function plant() {
  const a = T("new-session", "-d", "-P", "-F", "#{pane_id}", "-s", "f", "-x", "200", "-y", "60", "-c", root, "sh -c 'exec tail -f /dev/null'");
  T("set", "-t", "f", "@line", "848");
  const b = T("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", a, "-c", root, build(a, 890));
  const c = T("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", a, "-c", root, build(b, 898));
  const d = T("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", a, "-c", root, `CLAUDE_FROM=${c} sh -c ': claude --name 899-x "issue 899"; exec tail -f /dev/null'`);
  T("select-layout", "-t", a, "tiled");
  const e = T("new-session", "-d", "-P", "-F", "#{pane_id}", "-s", "g", "-x", "200", "-y", "60", "-c", root, "sh -c 'exec tail -f /dev/null'");
  T("set", "-t", "g", "@line", "741");
  const f = T("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", e, "-c", root, build(e, 755));
  return { a, b, c, d, e, f };
}
const sockEnv = () => ({ ...env, TMUX: `${T("display", "-p", "#{socket_path}")},0,0` });
// A root pane holds no chat here (no session files), so FAMILY_SESSIONS names A and E as chats.
function strips(ids: Record<string, string>) {
  const sess = join(root, "sessions");
  Bun.spawnSync(["mkdir", "-p", sess]);
  for (const [i, p] of [[1, ids.a], [2, ids.e]] as const)
    Bun.write(join(sess, `${process.pid + i}.json`), JSON.stringify({ pid: process.pid, tmux: `x:@0.${p}` }));
  const e = { ...sockEnv(), FAMILY_SESSIONS: sess };
  const rows = T("list-panes", "-a", "-F", "#{pane_id}\t#{pane_start_command}").split("\n").map((l) => {
    const [pane, ...c] = l.split("\t");
    const strip = Bun.spawnSync(["bash", WHERE, root, pane], { env: e, stdout: "pipe" }).stdout.toString();
    return { pane, command: c.join("\t"), strip };
  });
  return rows;
}

test("A→B→C→D: one shape, each generation darker, each label names its opener", () => {
  const ids = plant();
  const rows = strips(ids);
  const chip = (p: string) => readChip(rows.find((r) => r.pane === p)!.strip)!;
  expect([ids.a, ids.b, ids.c, ids.d].map((p) => chip(p).shape)).toEqual(["◆", "◆", "◆", "◆"]);
  expect([ids.a, ids.b, ids.c, ids.d].map((p) => chip(p).bg)).toEqual(["#0072b2", "#00507d", "#003959", "#00283e"]);
  expect([ids.a, ids.b, ids.c, ids.d].map((p) => `${chip(p).who} ← ${chip(p).from}`)).toEqual([
    "#848 ← null", "#890 ← #848", "#898 ← #890", "#899 ← #898",
  ]);
  expect(chip(ids.f).shape).toBe("▲");
  expect(chip(ids.f).from).toBe("#741");
  // The opener's own chip after the arrow (Q-890-4): B's arrow shows A's colour and shape.
  expect([chip(ids.b).fromShape, chip(ids.b).fromBg]).toEqual(["◆", "#0072b2"]);
  expect(check(rows).filter((r) => r.problems.length)).toEqual([]);
}, 15000);

test("the check catches a strip that names the wrong opener or shape", () => {
  const rows = [
    { pane: "%1", command: "", strip: " #[bg=#0072b2,fg=#ffffff,bold] ◆ ##848 main #[default] · 🏠 main folder " },
    { pane: "%2", command: "NAVI_PARENT=%1 x", strip: " #[bg=#954200,fg=#ffffff,bold] ▲ ##890 build #[default] ← #[bg=#d55e00,fg=#000000,bold] ▲ ##741 #[default] · 🌿 worktree " },
    { pane: "%3", command: "NAVI_PARENT=%1 x", strip: " 🌿 worktree " },
  ];
  const out = check(rows);
  expect(out[1].problems.join("; ")).toContain("shape ▲, its opener %1 shows ◆");
  expect(out[1].problems.join("; ")).toContain("says ← #741, its opener %1 is #848");
  expect(out[2].problems).toEqual(["opened by %1 but shows no chip"]);
});
