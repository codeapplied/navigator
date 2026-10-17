import { test, expect, beforeAll, afterAll } from "bun:test";
import { rmSync } from "node:fs";
import { join } from "node:path";

// Real tmux on two private servers, never the job seeker's: "user" holds the session, "outer" holds
// the client attached to it, so nothing attaches from the pane running the tests (#335 comment).
const PLACE = join(import.meta.dir, "claude-pane-place.sh");
const tag = `t335-${process.pid}`;
const env = { ...process.env };
delete env.TMUX;
delete env.TMUX_PANE;

const tmux = (sock: string, ...a: string[]) => {
  const p = Bun.spawnSync(["tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
const T = (...a: string[]) => tmux(`${tag}-user`, ...a);
const O = (...a: string[]) => tmux(`${tag}-outer`, ...a);
const settle = () => Bun.sleepSync(800);

type Pane = { window: string; id: string; active: boolean; width: number; claude: boolean };
const panes = (): Pane[] =>
  T("list-panes", "-a", "-F", "#{window_name} #{pane_id} #{pane_active}#{window_active} #{pane_width} #{?#{m:*CLAUDE_PANE=1*,#{pane_start_command}},1,0}")
    .split("\n").map((l) => {
      const [window, id, act, width, claude] = l.split(" ");
      return { window, id, active: act === "11", width: Number(width), claude: claude === "1" };
    });
const userWindow = () => panes().filter((p) => p.window === "home");

beforeAll(() => {
  T("new-session", "-d", "-s", "u", "-n", "home", "-x", "200", "-y", "50", "bash");
  T("set-option", "-g", "allow-rename", "off");
  T("set-option", "-g", "automatic-rename", "off");
  T("new-window", "-d", "-n", "mine", "bash");
  O("new-session", "-d", "-x", "200", "-y", "50", `env -u TMUX tmux -L ${tag}-user attach -t u`);
  settle();
  T("set-hook", "-g", "after-new-window", `run-shell -b "${PLACE} #{pane_id} #{q:window_name}"`);
});
afterAll(() => {
  const sockets = [T("display", "-p", "#{socket_path}"), O("display", "-p", "#{socket_path}")];
  T("kill-server");
  O("kill-server");
  for (const s of sockets) if (s) rmSync(s, { force: true });
});

test("a Claude window opened with -d becomes a split beside the job seeker's pane; their cursor stays", () => {
  T("new-window", "-d", "-n", "issue-9", "CLAUDE_PANE=1 bash");
  settle();
  const w = userWindow();
  expect(w.length).toBe(2);
  expect(w.filter((p) => p.claude).length).toBe(1);
  expect(w.find((p) => p.active)?.claude).toBe(false);
  expect(panes().some((p) => p.window === "issue-9")).toBe(false);
});

test("the bar names the new pane", () => {
  T("new-window", "-d", "-n", "named-one", "CLAUDE_PANE=1 bash");
  settle();
  expect(O("capture-pane", "-p")).toContain("Claude pane opened: named-one");
});

test("a window the job seeker opens stays a window", () => {
  T("new-window", "-d", "-n", "plain", "bash");
  settle();
  expect(panes().filter((p) => p.window === "plain").length).toBe(1);
});

test("a Claude window opened without -d moves back beside the pane the job seeker was on", () => {
  T("new-window", "-n", "helper", "CLAUDE_PANE=1 bash");
  settle();
  expect(panes().some((p) => p.window === "helper")).toBe(false);
  const active = panes().find((p) => p.active)!;
  expect(active.window).toBe("home");
  expect(active.claude).toBe(false);
});

test("3 or more Claude panes are spread evenly", () => {
  const w = userWindow();
  expect(w.filter((p) => p.claude).length).toBeGreaterThanOrEqual(3);
  const widths = w.map((p) => p.width);
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1);
});

test("a bad pane id is refused", () => {
  const p = Bun.spawnSync(["bash", PLACE, "nope"], { env, stderr: "pipe" });
  expect(p.exitCode).toBe(2);
});
