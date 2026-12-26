import { test, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { alive, barText, beforeBoot, closedChats, liveChats, readLast, record, sessionName, type Chat } from "./shutdown-chats";

const dir = mkdtempSync(join(tmpdir(), "shutdown-chats-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const chat = (id: string, name = id): Chat => ({ sessionId: id, name, cwd: "/x", kind: "interactive" });

test("live chats: a session file whose process runs; a dead one, a broken file and a .key file are skipped", () => {
  const s = join(dir, "sessions");
  mkdirSync(s);
  writeFileSync(join(s, "1.json"), JSON.stringify({ pid: 1, sessionId: "aaaa1111", name: "main·185153", cwd: "/n", kind: "interactive" }));
  writeFileSync(join(s, "2.json"), JSON.stringify({ pid: 2, sessionId: "bbbb2222", name: "dead", cwd: "/n" }));
  writeFileSync(join(s, "3.json"), "{not json");
  writeFileSync(join(s, "1.abc.key"), "k");
  writeFileSync(join(s, "4.json"), JSON.stringify({ pid: 4, sessionId: "cccc3333", cwd: "/n", kind: "bg" }));
  writeFileSync(join(s, "5.json"), JSON.stringify({ pid: 5, procStart: "99", sessionId: "dddd4444", cwd: "/n" }));
  const live = liveChats(s, (pid, start) => pid !== 2 && start !== "99"); // 5: its number reused by another process
  expect(live.map((c) => c.name)).toEqual(["main·185153"]); // 4 is a background job: no chat
});

test("alive: this test's own process with its real start passes; a wrong start or a dead number does not", () => {
  const stat = require("node:fs").readFileSync(`/proc/${process.pid}/stat`, "utf8");
  const start = stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19];
  expect(alive(process.pid, start)).toBe(true);
  expect(alive(process.pid, "1")).toBe(false);
  expect(alive(process.pid)).toBe(true);
  expect(alive(2 ** 22 + 7, start)).toBe(false);
});

test("a shutdown: the record from before the boot is kept apart, so the 5-min record never loses it", () => {
  const d = join(dir, "flow");
  const boot = 1_000_000;
  record(boot - 5_000_000, [chat("old")], d, 10); // a boot ago
  record(boot - 5_000_000, [chat("a"), chat("b")], d, boot - 60_000); // the last record, a minute before the shutdown
  expect(beforeBoot(boot, d)!.chats.map((c) => c.sessionId)).toEqual(["a", "b"]); // not yet moved: read in place
  record(boot, [chat("a")], d, boot + 60_000); // the first record after the boot: a was reopened by hand
  record(boot, [chat("a")], d, boot + 360_000); // and the next: last-shutdown.json stays
  const before = beforeBoot(boot, d);
  expect(before!.chats.map((c) => c.sessionId)).toEqual(["a", "b"]);
  expect(closedChats(before, boot, [chat("a")]).map((c) => c.sessionId)).toEqual(["b"]);
  expect(readLast(d)!.boot).toBe(boot);
  // the next shutdown and boot: the newest record is what that shutdown left, not the older kept one
  expect(beforeBoot(boot + 10_000_000, d)!.chats.map((c) => c.sessionId)).toEqual(["a"]);
});

test("closed chats: none when the record is from this boot, or missing", () => {
  expect(closedChats(null, 5, [])).toEqual([]);
  expect(closedChats({ at: 9, chats: [chat("a")] }, 5, [])).toEqual([]);
  expect(closedChats({ at: 1, chats: [chat("a"), chat("b")] }, 5, [chat("b")]).map((c) => c.sessionId)).toEqual(["a"]);
});

test("the bar: empty when none, one or many", () => {
  expect(barText([])).toBe("");
  expect(barText([chat("a")])).toBe("♻ 1 chat closed at shutdown: reopen chats · ");
  expect(barText([chat("a"), chat("b"), chat("c")])).toBe("♻ 3 chats closed at shutdown: reopen chats · ");
});

test("tmux session names: no : or ., never one already taken", () => {
  expect(sessionName("main·185153", new Set())).toBe("♻ main·185153");
  expect(sessionName("a.b:c", new Set())).toBe("♻ a-b-c");
  expect(sessionName("x", new Set(["♻ x", "♻ x-2"]))).toBe("♻ x-3");
  // tmux reads a session name as a format: #{…} and #(…) must never reach it (security review of PR #1342)
  expect(sessionName("evil #(touch /tmp/x) #{host}", new Set())).toBe("♻ evil --touch -tmp-x- --host-");
  expect(sessionName("evil #(x)", new Set())).not.toContain("#");
});

test("reopen: each chat in a detached tmux session of its own, on a private tmux server", () => {
  const sock = `sdc-${process.pid}`;
  const env = { ...process.env, TMUX_CMD: `tmux -L ${sock} -f /dev/null` } as Record<string, string>;
  delete env.TMUX;
  const t = (...a: string[]) => Bun.spawnSync(["tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe" }).stdout.toString().trim();
  t("new-session", "-d", "-s", "♻ one", "sleep 60"); // a name already taken
  // run reopen in a child, with a stub claude on PATH that only sleeps, so no real chat starts
  const bin = join(dir, "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "claude"), "#!/bin/sh\necho \"claude $*\"; sleep 60\n", { mode: 0o755 });
  const code = `import { reopen } from ${JSON.stringify(join(import.meta.dir, "shutdown-chats.ts"))};
    console.log(reopen([{ sessionId: "aaaa1111", name: "one", cwd: "/tmp", kind: "interactive" }, { sessionId: "bbbb2222", name: "two.x", cwd: "/tmp/a#{host}b", kind: "bg" }]).join("|"));`;
  const p = Bun.spawnSync(["bun", "-e", code], { env: { ...env, PATH: `${bin}:${env.PATH}` }, stdout: "pipe", stderr: "pipe" });
  try {
    expect(p.stderr.toString()).toBe("");
    expect(p.stdout.toString().trim()).toBe("♻ one-2|♻ two-x");
    expect(t("list-sessions", "-F", "#{session_name} #{session_attached}").split("\n").sort()).toEqual(["♻ one 0", "♻ one-2 0", "♻ two-x 0"]);
  } finally {
    t("kill-server");
  }
});
