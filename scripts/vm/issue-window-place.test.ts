import { test, expect, beforeAll, afterAll, beforeEach } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// Where `issue-window.sh open` puts a build pane (#920), on a real tmux server of its own (`-L`), never the
// job seeker's: beside the chat that opened it, in that chat's window, whatever the line of work; the line's
// tab only when the opener has no pane (a background chat), and then the opener is recorded as the parent.
// Ways of opening (the issue's table): W1 opener already in the line's tab, W3 no line tab and the opener's
// tab holds another line's build, W4 the line's tab is elsewhere, W5 opener with no pane.
const SCRIPT = join(import.meta.dir, "issue-window.sh");
const dir = mkdtempSync(join(tmpdir(), "navigator-iw-place-test-"));
const sock = `t920-${process.pid}`;
const root = join(dir, "repo"), bin = join(dir, "bin"), recs = join(dir, "family"), proc = join(dir, "proc"), sess = join(dir, "sessions");
const baseEnv = { ...process.env } as Record<string, string>;
delete baseEnv.TMUX;
delete baseEnv.TMUX_PANE;
const env = { ...baseEnv, PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin` };

const T = (...a: string[]) => {
  const p = Bun.spawnSync(["/usr/bin/tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
const fake = (body: string) => `#!/bin/bash\n${body}\n`;
mkdirSync(bin, { recursive: true });
// Every tmux call of the script under test goes to the private server; a fake claude and gh-app keep it offline.
writeFileSync(join(bin, "tmux"), fake(`exec /usr/bin/tmux -L ${sock} -f /dev/null "$@"`));
writeFileSync(join(bin, "claude"), fake("exec sleep 300"));
writeFileSync(join(bin, "gh-app"), fake("exit 1"));
for (const f of ["tmux", "claude", "gh-app"]) chmodSync(join(bin, f), 0o755);

const git = (...a: string[]) => Bun.spawnSync(["git", "-C", root, ...a], { stderr: "pipe" });
beforeAll(() => {
  mkdirSync(root, { recursive: true });
  for (const a of [["init", "-q", "-b", "main"], ["-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "start"],
    ["update-ref", "refs/remotes/origin/main", "HEAD"]]) git(...a);
  T("new-session", "-d", "-s", "boot", "-x", "200", "-y", "50", "sleep 300");
  // The pane's own `run` reads these from the server's environment, not from the open call's.
  T("set-environment", "-g", "ISSUE_WINDOW_ROOT", root);
  T("set-environment", "-g", "ISSUE_WINDOW_STATE", join(dir, "state"));
});
afterAll(() => {
  const s = T("display", "-p", "#{socket_path}");
  T("kill-server");
  if (s) rmSync(s, { force: true });
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  for (const s of T("list-sessions", "-F", "#{session_name}").split("\n")) if (s && s !== "boot") T("kill-session", "-t", `=${s}`);
  for (const d of [recs, proc, sess]) { rmSync(d, { recursive: true, force: true }); mkdirSync(d, { recursive: true }); }
  rmSync(join(dir, "tabs"), { recursive: true, force: true });
  rmSync(join(root, ".claude"), { recursive: true, force: true });
  git("worktree", "prune");
  git("branch", "-D", "issue-7-demo");
});

// A tab (tmux session) with one pane; line tags it @line, build names an `issue-window.sh run` pane inside it.
function tab(name: string, line?: number, buildOf?: number) {
  const p = T("new-session", "-d", "-s", name, "-P", "-F", "#{pane_id}", "-x", "200", "-y", "50", "sleep 300");
  if (line) T("set-option", "-t", p, "@line", String(line));
  if (buildOf) T("split-window", "-d", "-h", "-t", p, `CLAUDE_PANE=1 bash -lc '${SCRIPT} run ${buildOf} other sonnet'; sleep 300`);
  return p;
}
const open = (extra: Record<string, string> = {}) => {
  const p = Bun.spawnSync(["bash", SCRIPT, "open", "7", "demo"], {
    env: { ...env, HOME: dir, ISSUE_WINDOW_ROOT: root, ISSUE_WINDOW_SHIP: "/bin/echo", ISSUE_WINDOW_LINE: "514", ISSUE_WINDOW_STATE: join(dir, "state"), NAVI_TABS_DIR: join(dir, "tabs"),
      FAMILY_DIR: recs, FAMILY_PROC: proc, FAMILY_SESSIONS: sess, GIT_CONFIG_GLOBAL: "/dev/null", ...extra },
    stdout: "pipe", stderr: "pipe",
  });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};
const buildPane = () => { const l = T("list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}").split("\n"); return l.find((x) => x.includes("run 7 demo"))?.split(" ")[0] ?? ""; };
const where = (pane: string) => T("display-message", "-p", "-t", pane, "#{session_name}:#{window_index}");
const startCmd = (pane: string) => T("display-message", "-p", "-t", pane, "#{pane_start_command}");

test("W1 (control): the opener sits in the line's tab: the build splits beside it", () => {
  const me = tab("514-work-tabs", 514);
  const r = open({ TMUX_PANE: me });
  expect(r.code).toBe(0);
  expect(buildPane()).not.toBe("");
  expect(where(buildPane())).toBe(where(me));
  expect(T("list-sessions", "-F", "#{session_name}").split("\n").sort()).toEqual(["514-work-tabs", "boot"]);
});

test("W3: no tab for the line, the opener's tab holds another line's build: the build still opens beside the opener", () => {
  const me = tab("600-other", 600, 600);
  const before = T("list-sessions", "-F", "#{session_name}").split("\n").sort();
  const r = open({ TMUX_PANE: me });
  expect(r.code).toBe(0);
  expect(buildPane()).not.toBe("");
  expect(where(buildPane())).toBe(where(me));
  expect(T("list-sessions", "-F", "#{session_name}").split("\n").sort()).toEqual(before);
  expect(startCmd(buildPane())).toContain(`NAVI_PARENT=${me}`);
});

test("W4: the line's tab is elsewhere: the build opens beside the opener, not in that tab", () => {
  const line = tab("514-work-tabs", 514);
  const me = tab("main-chat");
  const r = open({ TMUX_PANE: me });
  expect(r.code).toBe(0);
  expect(buildPane()).not.toBe("");
  expect(where(buildPane())).toBe(where(me));
  expect(T("list-panes", "-s", "-t", "=514-work-tabs", "-F", "#{pane_id}")).toBe(line);
});

test("W5: an opener with no pane opens the build in the line's tab, and is recorded as its parent", () => {
  const line = tab("514-work-tabs", 514);
  // A fake /proc and session file for the background chat (Claude pid 4000, no tmux pane).
  mkdirSync(join(proc, "4000"), { recursive: true });
  writeFileSync(join(proc, "4000", "comm"), "claude\n");
  writeFileSync(join(proc, "4000", "stat"), ["4000 (claude) S 1", ...Array(17).fill(0), 77, 0].join(" ") + "\n");
  writeFileSync(join(sess, "4000.json"), JSON.stringify({ pid: 4000, procStart: "77", status: "busy", name: "tooling-chat", sessionId: "sess-bg-1" }));
  const r = open({ FAMILY_SELF_PID: "4000" });
  expect(r.code).toBe(0);
  const b = buildPane();
  expect(b).not.toBe("");
  expect(where(b).split(":")[0]).toBe("514-work-tabs");
  expect(T("list-panes", "-s", "-t", "=514-work-tabs", "-F", "#{pane_id}").split("\n")).toContain(line);
  const id = startCmd(b).match(/NAVI_LAUNCH=([a-f0-9]{12})/)?.[1];
  expect(id).toBeDefined();
  const rec = JSON.parse(readFileSync(join(recs, `${id}.json`), "utf8"));
  expect(rec.parent).toMatchObject({ pane: "", pid: 4000, start: "77", session: "sess-bg-1", name: "tooling-chat" });
  expect(readdirSync(recs).length).toBe(1);
});
