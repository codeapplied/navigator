import { test, expect, beforeEach, afterAll } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Real tmux on two private servers, never the job seeker's: "user" holds the chats, "outer" holds two
// clients attached to it, standing in for two VS Code tabs (as claude-pane-place.test.ts does).
const MENU = join(import.meta.dir, "open-menu.sh");
const base = `tom-${process.pid}`;
let run = 0;
let tag = base; // a fresh pair of servers per test
const dir = mkdtempSync(join(tmpdir(), "open-menu-test-"));
const NEXT = join(dir, "next");
const env: Record<string, string> = { ...process.env } as Record<string, string>;
delete env.TMUX;
delete env.TMUX_PANE;

const tmux = (sock: string, ...a: string[]) => {
  const p = Bun.spawnSync(["tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
const U = (...a: string[]) => tmux(`${tag}-user`, ...a);
const O = (...a: string[]) => tmux(`${tag}-outer`, ...a);
const settle = () => Bun.sleepSync(600);
const menu = (...a: string[]) => {
  const p = Bun.spawnSync(["bash", MENU, ...a], { env: { ...env, TMUX_CMD: `tmux -L ${tag}-user`, OPEN_NEXT: NEXT }, stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
};
// client name -> session name, for every client of the user server
const clients = () => Object.fromEntries(U("list-clients", "-F", "#{client_name} #{session_name}").split("\n").filter(Boolean).map((l) => l.split(" ")));
const paneOf = (s: string) => U("display", "-p", "-t", `=${s}:`, "#{pane_id}");
const tabs = () => U("list-sessions", "-F", "#{session_name}").split("\n").filter(Boolean).sort();

let A = "", B = ""; // the two "VS Code tabs"
// End this test's pair of servers and delete their socket files, so no run leaves any behind.
const endServers = () => {
  const sockets = [U("display", "-p", "#{socket_path}"), O("display", "-p", "#{socket_path}")];
  U("kill-server");
  O("kill-server");
  for (const s of sockets) if (s) rmSync(s, { force: true });
};
beforeEach(() => {
  endServers();
  tag = `${base}-${++run}`;
  rmSync(NEXT, { force: true });
  for (const s of ["a", "b", "c"]) U("new-session", "-d", "-s", s, "-x", "200", "-y", "50", "sleep 600");
  U("split-window", "-t", "=b:", "sleep 600");
  O("new-session", "-d", "-s", "ta", "-x", "200", "-y", "50", `env -u TMUX tmux -L ${tag}-user attach -t =a`);
  O("new-session", "-d", "-s", "tc", "-x", "200", "-y", "50", `env -u TMUX tmux -L ${tag}-user attach -t =c`);
  // wait until both clients are attached, then name each by the tab it shows
  for (let i = 0; i < 50 && Object.keys(clients()).length < 2; i++) Bun.sleepSync(100);
  const cs = Object.entries(clients());
  A = cs.find(([, s]) => s === "a")?.[0] ?? "";
  B = cs.find(([, s]) => s === "c")?.[0] ?? "";
  expect(A && B).toBeTruthy();
});
afterAll(() => {
  endServers();
  rmSync(dir, { recursive: true, force: true });
});

test("t: this tab shows the pick, and the other tab showing it is let go, the chat kept", () => {
  expect(clients()).toEqual({ [A]: "a", [B]: "c" });
  expect(menu("do", "t", "=c:", A).code).toBe(0);
  settle();
  expect(clients()).toEqual({ [A]: "c" }); // one place only: B closed, never moved to another chat
  expect(tabs()).toEqual(["a", "b", "c"]); // nothing killed
});

test("h: a chat alone in its tab splits in beside mine; its tab's other viewer is let go first, never bounced", () => {
  const pc = paneOf("c");
  expect(menu("do", "h", pc, A).code).toBe(0);
  settle();
  expect(U("display", "-p", "-t", pc, "#{session_name}")).toBe("a");
  expect(U("display", "-p", "-t", pc, "#{window_panes}")).toBe("2");
  expect(tabs()).toEqual(["a", "b"]);
  expect(clients()).toEqual({ [A]: "a" }); // B was let go, not moved onto b
  expect(U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1]).not.toBe(pc); // my cursor stays on my pane
});

test("h: one pane of a tab with two comes beside me; the tab keeps its other pane", () => {
  const pb = U("list-panes", "-t", "=b:", "-F", "#{pane_id}").split("\n")[1];
  menu("do", "h", pb, A);
  settle();
  expect(U("display", "-p", "-t", pb, "#{session_name}")).toBe("a");
  expect(U("list-panes", "-t", "=b:").split("\n")).toHaveLength(1);
});

test("s: my pane and the picked one trade places; no tab closes", () => {
  const mine = U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1];
  const pc = paneOf("c");
  menu("do", "s", pc, A);
  settle();
  expect(U("display", "-p", "-t", pc, "#{session_name}")).toBe("a");
  expect(U("display", "-p", "-t", mine, "#{session_name}")).toBe("c");
  expect(clients()).toEqual({ [A]: "a", [B]: "c" });
});

test("n on a tab: the hand-off names it for the next +, and the tab showing it now is let go", () => {
  const sid = U("display", "-p", "-t", "=c:", "#{session_id}");
  menu("do", "n", "=c:", A);
  settle();
  expect(readFileSync(NEXT, "utf8").trim()).toBe(sid);
  expect(clients()).toEqual({ [A]: "a" });
});

test("n on one pane of a tab with two: it gets a hidden tab of its own, named for the +", () => {
  const pb = U("list-panes", "-t", "=b:", "-F", "#{pane_id}").split("\n")[1];
  menu("do", "n", pb, A);
  settle();
  expect(U("display", "-p", "-t", pb, "#{session_name}")).toBe("b-moved");
  expect(U("list-panes", "-s", "-t", "=b-moved").split("\n")).toHaveLength(1); // the holder is gone
  expect(readFileSync(NEXT, "utf8").trim()).toBe(U("display", "-p", "-t", pb, "#{session_id}"));
});

test("n on my own tab, or h and s on my own pane, change nothing", () => {
  menu("do", "n", "=a:", A);
  const mine = U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1];
  menu("do", "h", mine, A);
  menu("do", "s", mine, A);
  settle();
  expect(existsSync(NEXT)).toBe(false);
  expect(clients()).toEqual({ [A]: "a", [B]: "c" });
  expect(tabs()).toEqual(["a", "b", "c"]);
});

test("the menu warns when the pick is open in another tab, and when h would empty its tab", () => {
  const r = Bun.spawnSync(["bash", MENU, "pick", "=c:", A], { env: { ...env, TMUX_CMD: `tmux -L ${tag}-user`, OPEN_MENU_DRY: "1" }, stdout: "pipe" });
  const out = r.stdout.toString();
  expect(out).toContain("⚠ open in another VS Code tab: it moves from there");
  expect(out).toContain("⚠ h leaves its VS Code tab empty: that tab closes");
  expect(out.split("\n").some((l) => l.startsWith("-"))).toBe(false); // no line tmux would read as a flag
  const quiet = Bun.spawnSync(["bash", MENU, "pick", "=b:", A], { env: { ...env, TMUX_CMD: `tmux -L ${tag}-user`, OPEN_MENU_DRY: "1" }, stdout: "pipe" });
  // b is shown nowhere, but t from A replaces a, which only A shows: that one warning (2026-12-26)
  expect(quiet.stdout.toString().trim()).toBe("⚠ t: a goes to no VS Code tab (keeps running)");
  // a pane of A's own tab: t replaces nothing, so no warning
  const own = Bun.spawnSync(["bash", MENU, "pick", paneOf("a"), A], { env: { ...env, TMUX_CMD: `tmux -L ${tag}-user`, OPEN_MENU_DRY: "1" }, stdout: "pipe" });
  expect(own.stdout.toString().trim()).toBe("");
});

test("a gone pick, or a wrong action, stops loudly", () => {
  expect(menu("do", "x", "=a:", A).code).toBe(2);
  expect(menu("pick").code).toBe(2);
  expect(menu("do", "t", "%999", A).code).toBe(0); // gone: a bar message, no change
  expect(clients()).toEqual({ [A]: "a", [B]: "c" });
});

test("choose-tree hands the pick and the client to the template, as tmux.conf's w binding uses", () => {
  const f = join(dir, "picked");
  const mine = U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1];
  U("choose-tree", "-Zw", "-t", mine, `run-shell "echo '%%' '#{client_name}' > ${f}"`);
  settle();
  O("send-keys", "-t", "=ta:", "Enter"); // typed through tab A, as the job seeker would
  settle();
  const [picked, client] = readFileSync(f, "utf8").trim().split(" ");
  expect(picked.replaceAll("'", "")).toMatch(/^=[abc]:/);
  expect(client.replaceAll("'", "")).toBe(A);
});

test("tmux.conf binds w to choose-tree with the open menu, and the work map calls the same menu", () => {
  const conf = readFileSync(join(import.meta.dir, "tmux.conf"), "utf8");
  expect(conf).toMatch(/^bind w choose-tree -Zw -F "[^\n]*VS Code tab · on screen/m);
  expect(conf).toContain(`\" "run-shell \\"~/.config/tmux/open-menu.sh pick '%%' '#{client_name}'\\""`);
  expect(readFileSync(join(import.meta.dir, "workmap.ts"), "utf8")).toContain("open-menu.sh");
});

test("end to end: Enter in the list draws the menu on that tab; t then shows the pick there", () => {
  U("set-environment", "-g", "TMUX_CMD", `tmux -L ${tag}-user`);
  U("set-environment", "-g", "OPEN_NEXT", NEXT);
  const mine = U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1];
  U("choose-tree", "-Zw", "-t", mine, `run-shell "${MENU} pick '%%' '#{client_name}'"`);
  settle();
  O("send-keys", "-t", "=ta:", "Down"); // from a (the tab's own row) down to b's row
  O("send-keys", "-t", "=ta:", "Enter");
  settle();
  const screen = O("capture-pane", "-p", "-t", "=ta:");
  expect(screen).toContain("This VS Code tab");
  expect(screen).toContain("Swap places");
  O("send-keys", "-t", "=ta:", "t");
  settle();
  expect(clients()[A]).not.toBe("a");
});

test("end to end: a plain Enter in the menu still picks This VS Code tab, past the moves line and warnings (PR #1323 review)", () => {
  U("set-environment", "-g", "TMUX_CMD", `tmux -L ${tag}-user`);
  const mine = U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1];
  U("choose-tree", "-Zs", "-f", "#{==:#{session_name},b}", "-t", mine, `run-shell "${MENU} pick '%%' '#{client_name}'"`);
  settle();
  O("send-keys", "-t", "=ta:", "Enter");
  settle();
  expect(O("capture-pane", "-p", "-t", "=ta:")).toContain("⚠ t: a goes to no VS Code tab (keeps running)");
  O("send-keys", "-t", "=ta:", "Enter");
  settle();
  expect(clients()[A]).toBe("b");
});

test("end to end: a pick open in another tab draws the menu with both warnings (PR #1309)", () => {
  U("set-environment", "-g", "TMUX_CMD", `tmux -L ${tag}-user`);
  const mine = U("list-clients", "-F", "#{client_name} #{pane_id}").split("\n").find((l) => l.startsWith(A + " "))!.split(" ")[1];
  // the list filtered to c (which tab B shows), so Enter picks it
  U("choose-tree", "-Zs", "-f", "#{==:#{session_name},c}", "-t", mine, `run-shell "${MENU} pick '%%' '#{client_name}'"`);
  settle();
  O("send-keys", "-t", "=ta:", "Enter");
  settle();
  const screen = O("capture-pane", "-p", "-t", "=ta:");
  expect(screen).toContain("Open VS Code tab c · shell"); // a plain shell reads "shell", not the machine name
  expect(screen).toContain("t, n: the whole VS Code tab · h, s: its active pane");
  expect(screen).toContain("⚠ t: a goes to no VS Code tab (keeps running)");
  expect(screen).toContain("⚠ open in another VS Code tab: it moves from there");
  expect(screen).toContain("⚠ h leaves its VS Code tab empty: that tab closes");
  expect(screen).toContain("Swap places");
  O("send-keys", "-t", "=ta:", "c");
  settle();
  expect(clients()).toEqual({ [A]: "a", [B]: "c" }); // cancel changes nothing
});
