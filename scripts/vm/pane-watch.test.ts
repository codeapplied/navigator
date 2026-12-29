import { test, expect, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// pane-watch.sh against real tmux on a private server (its own TMUX_TMPDIR), never the job seeker's (#476).
const WATCH = join(import.meta.dir, "pane-watch.sh");
const root = realpathSync(mkdtempSync(join(tmpdir(), "t476-")));
const env: Record<string, string | undefined> = { ...process.env, TMUX_TMPDIR: root, PANE_WATCH_EVERY: "0.3", PANE_WATCH_MAX: "6" };
delete env.TMUX;
delete env.TMUX_PANE;

const tmux = (...a: string[]) => {
  const p = Bun.spawnSync(["tmux", "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
const newPane = (cmd: string) =>
  tmux("new-session", "-d", "-P", "-F", "#{pane_id}", "-x", "100", "-y", "30", `${cmd} bash --norc`);
let claude: string;
let plain: string;
let tagged: string;

beforeAll(() => {
  claude = newPane("CLAUDE_PANE=1");
  plain = newPane("");
  tagged = newPane("");
  tmux("set-option", "-p", "-t", tagged, "@claude", "1");
});
afterAll(() => {
  tmux("kill-server");
  rmSync(root, { recursive: true, force: true });
});

const watch = (pane: string, pattern: string, extra: Record<string, string> = {}) =>
  Bun.spawn(["bash", WATCH, pane, pattern], { env: { ...env, ...extra }, stdout: "pipe", stderr: "pipe" });
const out = async (p: ReturnType<typeof watch>) => ({
  out: (await new Response(p.stdout).text()).trim(),
  err: (await new Response(p.stderr).text()).trim(),
  code: await p.exited,
});
const type = async (pane: string, text: string) => {
  await Bun.sleep(500); // the watch has taken its first snapshot
  tmux("send-keys", "-t", pane, text, "Enter");
};

test("refuses a pane that is not Claude's", async () => {
  const r = await out(watch(plain, "x"));
  expect(r.code).toBe(2);
  expect(r.err).toContain("not Claude's pane");
  expect(r.out).toBe("");
});

test("refuses a bad pane id, an empty pattern and a missing pane", async () => {
  expect((await out(watch("12", "x"))).code).toBe(2);
  expect((await out(watch(claude, ""))).code).toBe(2);
  expect((await out(watch("%9999", "x"))).code).toBe(2);
});

test("a pane tagged @claude=1 passes", async () => {
  const p = watch(tagged, "^tagged-ok$");
  await type(tagged, "echo tagged-ok");
  expect((await out(p)).out).toBe("done: tagged-ok");
});

test("done: a new line matches the pattern", async () => {
  const p = watch(claude, "^built [0-9]+$");
  await type(claude, "echo built 42");
  const r = await out(p);
  expect(r.out).toBe("done: built 42");
  expect(r.code).toBe(0);
});

test("error: a new line shows an error", async () => {
  const p = watch(claude, "^never$");
  await type(claude, "nosuchcmd-476");
  const r = await out(p);
  expect(r.out).toStartWith("error: ");
  expect(r.out).toContain("command not found");
});

test("error: the pane is gone", async () => {
  const gone = newPane("CLAUDE_PANE=1");
  const p = watch(gone, "^never$");
  await Bun.sleep(500);
  tmux("kill-pane", "-t", gone);
  expect((await out(p)).out).toContain("is gone");
});

test("question: a prompt waits in the pane", async () => {
  const p = watch(claude, "^never$");
  await type(claude, 'read -r -p "Go on? " a');
  expect((await out(p)).out).toBe("question: Go on?");
  tmux("send-keys", "-t", claude, "y", "Enter");
});

test("question: a [y/N] prompt", async () => {
  const p = watch(claude, "^never$");
  await type(claude, 'read -r -p "Remove it? [y/N] " a');
  expect((await out(p)).out).toBe("question: Remove it? [y/N]");
  tmux("send-keys", "-t", claude, "n", "Enter");
});

test("lines on the screen at the start are ignored", async () => {
  tmux("send-keys", "-t", claude, "echo old-error: before", "Enter");
  await Bun.sleep(400);
  const r = await out(watch(claude, "^never$", { PANE_WATCH_MAX: "1" }));
  expect(r.out).toStartWith("timeout");
});

test("signal: tmux wait-for -S ends the watch", async () => {
  const p = watch(claude, "^never$");
  await Bun.sleep(500);
  tmux("wait-for", "-S", `claude-pane-${claude.slice(1)}`);
  expect((await out(p)).out).toBe("signal");
});

test("timeout: nothing happens", async () => {
  const r = await out(watch(claude, "^never$", { PANE_WATCH_MAX: "1" }));
  expect(r.out).toBe("timeout: nothing in 0 min");
  expect(r.code).toBe(0);
});

test("a line that repeats an earlier one still counts", async () => {
  tmux("send-keys", "-t", claude, "echo tests passed", "Enter");
  await Bun.sleep(400);
  const p = watch(claude, "^tests passed$");
  await type(claude, "echo tests passed");
  expect((await out(p)).out).toBe("done: tests passed");
});

test("a signal sent while nobody watched does not end the next watch", async () => {
  tmux("wait-for", "-S", `claude-pane-${claude.slice(1)}`);
  const r = await out(watch(claude, "^never$", { PANE_WATCH_MAX: "1" }));
  expect(r.out).toStartWith("timeout");
});

test("question: a lowercase [y/n] prompt", async () => {
  const p = watch(claude, "^never$");
  await type(claude, 'read -r -p "Continue? [y/n] " a');
  expect((await out(p)).out).toBe("question: Continue? [y/n]");
  tmux("send-keys", "-t", claude, "y", "Enter");
});

test("--stream: a question prints and the watch goes on to the done line (#1375)", async () => {
  const p = Bun.spawn(["bash", WATCH, claude, "^finished-stream$", "--stream"], { env: { ...env, PANE_WATCH_MAX: "20" }, stdout: "pipe", stderr: "pipe" });
  await type(claude, 'read -r -p "Keep going? " a; echo finished-stream');
  await Bun.sleep(1500); // the prompt has stood still for two reads
  tmux("send-keys", "-t", claude, "y", "Enter");
  const r = await out(p);
  expect(r.out.split("\n")).toEqual(["question: Keep going?", "done: finished-stream"]);
});

test("--stream: the same prompt asked twice prints twice (#1375)", async () => {
  const p = Bun.spawn(["bash", WATCH, claude, "^finished-twice$", "--stream"], { env: { ...env, PANE_WATCH_MAX: "20" }, stdout: "pipe", stderr: "pipe" });
  await type(claude, 'read -r -p "Again? " a; read -r -p "Again? " b; echo finished-twice');
  await Bun.sleep(1500);
  tmux("send-keys", "-t", claude, "y", "Enter");
  await Bun.sleep(1500);
  tmux("send-keys", "-t", claude, "y", "Enter");
  const r = await out(p);
  expect(r.out.split("\n")).toEqual(["question: Again?", "question: Again?", "done: finished-twice"]);
});

test("--stream: a refusal is an error line on stdout, and --stream as the pattern is refused (#1375)", async () => {
  const r = await out(Bun.spawn(["bash", WATCH, plain, "x", "--stream"], { env, stdout: "pipe", stderr: "pipe" }));
  expect(r.code).toBe(2);
  expect(r.out).toContain("error: pane-watch:");
  const s = await out(watch(claude, "--stream"));
  expect(s.code).toBe(2);
  expect(s.err).toContain("--stream goes last");
  const t = await out(Bun.spawn(["bash", WATCH, claude, "--stream", "--stream"], { env, stdout: "pipe", stderr: "pipe" }));
  expect(t.code).toBe(2);
  expect(t.out).toContain("error: pane-watch: --stream goes last");
  const u = await out(Bun.spawn(["bash", WATCH, claude, "x", "y", "--stream"], { env, stdout: "pipe", stderr: "pipe" }));
  expect(u.out).toContain("error: pane-watch: usage");
});
