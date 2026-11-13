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

// Beside the asking chat (#615): the pane joins CLAUDE_FROM's window, not the job seeker's.
test("a pane naming CLAUDE_FROM joins that chat's window, not the job seeker's; no bar notice", () => {
  const chat = T("new-window", "-d", "-P", "-F", "#{pane_id}", "-n", "tab3", "bash");
  const mineBefore = userWindow().length;
  T("new-window", "-d", "-n", "from-tab3", `CLAUDE_PANE=1 CLAUDE_FROM=${chat} bash`);
  settle();
  expect(panes().filter((p) => p.window === "tab3").length).toBe(2);
  expect(panes().some((p) => p.window === "from-tab3")).toBe(false);
  expect(userWindow().length).toBe(mineBefore);
  expect(O("capture-pane", "-p")).not.toContain("Claude pane opened: from-tab3");
});

// An issue's build names its opener as NAVI_PARENT (#873) and sits beside it the same way (#920).
test("a pane naming NAVI_PARENT joins that chat's window, not the job seeker's; NAVI_PARENT=none falls back", () => {
  const chat = T("new-window", "-d", "-P", "-F", "#{pane_id}", "-n", "tab4", "bash");
  const mineBefore = userWindow().length;
  T("new-window", "-d", "-n", "build-of-tab4", `CLAUDE_PANE=1 NAVI_PARENT=${chat} bash`);
  settle();
  expect(panes().filter((p) => p.window === "tab4").length).toBe(2);
  expect(panes().some((p) => p.window === "build-of-tab4")).toBe(false);
  expect(userWindow().length).toBe(mineBefore);
  expect(O("capture-pane", "-p")).not.toContain("Claude pane opened: build-of-tab4");
  T("new-window", "-d", "-n", "no-opener", "CLAUDE_PANE=1 NAVI_PARENT=none bash");
  settle();
  expect(userWindow().length).toBe(mineBefore + 1);
});

test("CLAUDE_FROM naming a pane that is gone falls back to beside the job seeker's pane", () => {
  const before = userWindow().length;
  T("new-window", "-d", "-n", "orphan", "CLAUDE_PANE=1 CLAUDE_FROM=%9999 bash");
  settle();
  expect(userWindow().length).toBe(before + 1);
});

// Line of work (#520): the pane joins session line-<n>, a background tab, never beside the job seeker.
const notices = join(import.meta.dir, `.t520-${process.pid}`);
afterAll(() => rmSync(notices, { recursive: true, force: true }));
const place = (pane: string, label: string, line: string) => {
  const sock = T("display", "-p", "#{socket_path}");
  const pid = T("display", "-p", "#{pid}");
  return Bun.spawnSync(["bash", PLACE, pane, label, line], { env: { ...env, TMUX: `${sock},${pid},0`, NAVI_TABS_DIR: notices }, stderr: "pipe" });
};
const inTab = (name: string) => T("list-panes", "-s", "-t", `=${name}`, "-F", "#{pane_id}").split("\n").filter(Boolean);

test("a pane of a new line of work opens a background tab with a notice; the job seeker's pane does not change", () => {
  const before = userWindow().length;
  // new-session fires no after-new-window hook, so the pane is alone in a session of its own
  const p = T("new-session", "-d", "-s", "scratch", "-P", "-F", "#{pane_id}", "CLAUDE_PANE=1 bash");
  expect(place(p, "issue-520", "514").exitCode).toBe(0);
  expect(inTab("line-514")).toContain(p);
  expect(inTab("line-514").length).toBe(1);
  expect(userWindow().length).toBe(before);
  expect(Bun.file(join(notices, "line-514")).size).toBeGreaterThan(0);
});

test("a second pane of the same line joins its tab and keeps the first notice", () => {
  const first = T("display", "-p", "-t", "=line-514:", "#{pane_id}");
  const q = T("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", "=line-514:", "CLAUDE_PANE=1 bash");
  place(q, "issue-519", "514");
  expect(inTab("line-514").length).toBe(2);
  expect(inTab("line-514")).toContain(first);
});

test("a renamed tab is still the line's tab: panes find it by @line, not by name (#583)", () => {
  T("rename-session", "-t", "=line-514", "514-work-tabs");
  const q = T("new-session", "-d", "-s", "scratch2", "-P", "-F", "#{pane_id}", "CLAUDE_PANE=1 bash");
  place(q, "issue-583", "514");
  expect(inTab("514-work-tabs")).toContain(q);
  expect(inTab("514-work-tabs").length).toBe(3);
  expect(T("list-sessions", "-F", "#{session_name}").split("\n").filter((n) => n.includes("514"))).toEqual(["514-work-tabs"]);
});

test("a legacy line-<n> tab with no @line is still found by its name", () => {
  const first = T("new-session", "-d", "-s", "line-700", "-P", "-F", "#{pane_id}", "sleep 30");
  const q = T("new-session", "-d", "-s", "scratch4", "-P", "-F", "#{pane_id}", "CLAUDE_PANE=1 bash");
  place(q, "x", "700");
  expect(inTab("line-700")).toContain(q);
  expect(first).toBeTruthy();
  expect(T("list-sessions", "-F", "#{session_name}")).not.toContain("line-700-700");
});

test("a new line named by its caller gets that name and its @line", () => {
  const p = T("new-session", "-d", "-s", "scratch3", "-P", "-F", "#{pane_id}", "CLAUDE_PANE=1 bash");
  const sock = T("display", "-p", "#{socket_path}");
  const pid = T("display", "-p", "#{pid}");
  Bun.spawnSync(["bash", PLACE, p, "x", "600", "600-demo"], { env: { ...env, TMUX: `${sock},${pid},0`, NAVI_TABS_DIR: notices }, stderr: "pipe" });
  expect(T("list-sessions", "-F", "#{session_name} #{@line}")).toContain("600-demo 600");
});

test("a line argument that is not an issue number is refused", () => {
  expect(place("%1", "x", "abc").exitCode).toBe(2);
});
