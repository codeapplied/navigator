import { test, expect, beforeAll, afterAll } from "bun:test";
import { join } from "node:path";
import { rmSync } from "node:fs";

// exit-picker.sh on a private tmux server, never the job seeker's (#781). A client attached through
// `script` gives tmux a terminal; the hook is wired as tmux.conf wires it.
const PICKER = join(import.meta.dir, "exit-picker.sh");
const sock = `t781-${process.pid}`;
const env: Record<string, string | undefined> = { ...process.env };
delete env.TMUX;
delete env.TMUX_PANE;
const T = (...a: string[]) =>
  Bun.spawnSync(["tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let client = "";
let attach: ReturnType<typeof Bun.spawn>;
const until = async <V>(get: () => V, ok: (v: V) => boolean, ms = 8000) => {
  let v = get();
  for (const end = Date.now() + ms; !ok(v) && Date.now() < end; v = get()) await sleep(100);
  return v;
};
const state = () => T("display", "-p", "-c", client, "#{session_name} #{pane_mode}");

beforeAll(async () => {
  for (const s of ["keep", "other", "gone"]) T("new-session", "-d", "-s", s, "-x", "80", "-y", "24");
  T("set", "-g", "detach-on-destroy", "off");
  const run = `TMUX_CMD="tmux -L ${sock}" bash ${PICKER}`;
  T("set-hook", "-g", "client-session-changed", `run-shell '${run} #{q:client_name} #{client_pid} #{q:session_id}'`);
  T("set-hook", "-g", "client-detached", `run-shell '${run} clear'`);
  attach = Bun.spawn(["script", "-qfc", `tmux -L ${sock} attach -t other`, "/dev/null"], { env, stdout: "ignore", stderr: "ignore", stdin: "pipe" });
  client = await until(() => T("list-clients", "-F", "#{client_name}"), (v) => v !== "");
});
afterAll(() => {
  const path = T("display", "-p", "#{socket_path}");
  T("kill-server");
  attach?.kill();
  if (path) rmSync(path, { force: true });
});

test("first attach opens no list", () => {
  expect(client).not.toBe("");
  expect(state()).toBe("other");
});

test("a manual switch opens no list", async () => {
  T("switch-client", "-c", client, "-t", "gone");
  await until(state, (v) => v === "gone");
  await sleep(500);
  expect(state()).toBe("gone");
});

test("exit in the session's last shell moves the client and opens the list", async () => {
  T("send-keys", "-t", "gone", "exit", "Enter");
  await until(state, (v) => / tree-mode$/.test(v));
  expect(state()).toMatch(/ tree-mode$/);
  expect(T("has-session", "-t", "gone")).toBe("");
});

test("the stored session id is removed when the client detaches", async () => {
  expect(T("show", "-g")).toContain("@prev-session-");
  T("detach-client", "-a");
  T("detach-client", "-t", client);
  await until(() => T("show", "-g"), (v) => !v.includes("@prev-session-"));
  expect(T("show", "-g")).not.toContain("@prev-session-");
});
