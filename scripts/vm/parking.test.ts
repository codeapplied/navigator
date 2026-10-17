import { test, expect, beforeAll, afterAll } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildRows, render, runningFrom, ist, cut, keys, type State, type Issue } from "./parking.ts";

// The drawing on its own, then the box pane opened, sized, hidden and closed by real tmux on a
// private server, never the job seeker's, with GitHub replaced by a script printing a fixed answer (#397).
const now = new Date("2026-10-17T09:00:00Z"); // 14:30 IST
const I = (number: number, title: string, createdAt: string, closedAt: string | null = null, subs: Issue[] = []): Issue => ({
  number, title, state: closedAt ? "CLOSED" : "OPEN", createdAt, closedAt, subs,
});
const plain = (l: string) => l.replace(/\x1b\]8;;[^\x1b]*\x1b\\/g, "").replace(/\x1b\[[0-9;]*m/g, "");
const gh = {
  389: I(389, "Pane location strip: every tmux pane shows main folder or worktree", "2026-10-17T07:34:00Z", "2026-10-17T08:10:00Z"),
  394: I(394, "Side topics go to a parking lot", "2026-10-17T08:02:00Z", null, [I(397, "Parking box", "2026-10-17T08:09:00Z")]),
  397: I(397, "Parking box", "2026-10-17T08:09:00Z"),
  395: I(395, "Older one", "2026-10-15T08:02:00Z"),
};
const items = (...ns: number[]) => ns.map((n) => ({ n, where: "board" as const, added: "" }));

test("IST times: today as HH:MM, another day as its date", () => {
  expect(ist("2026-10-17T07:34:00Z", now)).toBe("13:04");
  expect(ist("2026-10-15T08:02:00Z", now)).toBe("15 Oct");
  expect(ist("2026-10-16T19:00:00Z", now)).toBe("00:30"); // already the 17th in IST
});

test("every line is the pane's width, emoji and arrows counted by display width", () => {
  const s: State = { session: "x", items: [...items(389, 394, 395), { note: "look at copy mode", where: "chat", added: "2026-10-17T08:30:00Z" }] };
  for (const cols of [40, 70, 120]) for (const l of render(buildRows(s, gh, new Set(), now), cols)) expect(Bun.stringWidth(plain(l))).toBe(cols);
});

test("heading, rows oldest first, filed→closed, where, the add row last", () => {
  const s: State = { session: "x", items: [{ n: 389, where: "pane", added: "" }, { n: 394, where: "chat", added: "" }] };
  const lines = render(buildRows(s, gh, new Set([397]), now), 80).map(plain);
  expect(lines[0]).toStartWith("╭─ 📋 Parking lot · 3 parked · 1 done · 1 running ─");
  expect(lines[0]).toEndWith("╮");
  expect(lines[1]).toMatch(/^│ #389 Pane location strip.*pane\s+13:04→13:40 │$/);
  expect(lines[2]).toMatch(/^│ #394 Side topics go to a parking lot\s+this chat\s+13:32→\s+│$/);
  expect(lines[3]).toMatch(/^│ └ #397 Parking box\s+pane\s+13:39→/); // a sub-issue from GitHub, running in a pane
  expect(lines[4]).toMatch(/^│ ＋ add a note\s+│$/);
  expect(lines[5]).toMatch(/^╰─+╯$/);
});

test("done rows crossed out and faded, the running row bold green, waiting plain, #n a link", () => {
  const s: State = { session: "x", items: items(389, 394, 395) };
  const lines = render(buildRows(s, gh, new Set([394]), now), 80);
  expect(lines[1]).toContain("\x1b[9;2m");
  expect(lines[2]).toContain("\x1b[1;32m");
  expect(lines[4]).not.toContain("\x1b[");
  expect(lines[1]).toContain("\x1b]8;;https://github.com/codeapplied/navigator/issues/389\x1b\\#389\x1b]8;;\x1b\\");
});

test("a child parked with --parent sits under its parent; the star shows on the next one", () => {
  const s: State = { session: "x", items: [{ n: 394, where: "chat", added: "" }, { n: 389, where: "board", added: "" }, { n: 395, parent: 394, where: "board", star: true, added: "" }] };
  const lines = render(buildRows(s, gh, new Set(), now), 80).map(plain);
  expect(lines[1]).toContain("#394");
  expect(lines[2]).toContain("└ ★ #395");
  expect(lines[3]).toContain("└ #397");
  expect(lines[4]).toContain("#389");
});

test("past 10 rows, finished groups fold into one line", () => {
  const many: Record<string, Issue> = {};
  for (let n = 1; n <= 12; n++) many[n] = I(n, `Item ${n}`, "2026-10-17T07:00:00Z", n <= 4 ? "2026-10-17T08:00:00Z" : null);
  const lines = render(buildRows({ session: "x", items: items(...Array.from({ length: 12 }, (_, i) => i + 1)) }, many, new Set(), now), 80).map(plain);
  expect(lines[0]).toContain("12 parked · 4 done");
  expect(lines[1]).toMatch(/^│ ✓ 4 done: #1 #2 #3 #4\s+│$/);
  expect(lines[2]).toContain("#5 Item 5");
  expect(lines).toHaveLength(1 + 1 + 8 + 1 + 1);
});

test("the note prompt replaces the add row while typing; a selected row is reversed", () => {
  const s: State = { session: "x", items: items(395) };
  const rows = buildRows(s, gh, new Set(), now);
  expect(plain(render(rows, 60, { prompt: "call bank" })[2])).toMatch(/^│ ✎ call bank▏\s+│$/);
  expect(render(rows, 60, { selected: 0 })[1]).toContain("\x1b[7m");
});

test("running items come from panes whose folder is an issue worktree", () => {
  const r = runningFrom(["%1 /home/joy/navigator", "%2 /home/joy/navigator/.claude/worktrees/issue-397-parking-box/scripts", "%3 /x/worktrees/issue-12-a"]);
  expect([...r]).toEqual([[397, "%2"], [12, "%3"]]);
  expect(cut("abcdef", 4)).toBe("abc…");
});

test("input splits into keys and left clicks; a cut-off sequence waits for the rest", () => {
  expect(keys("n\x1b[<0;5;3M*\x1b[B")).toEqual([{ key: "n" }, { click: 3 }, { key: "*" }, { key: "\x1b[B" }]);
  expect(keys("\x1b[<0;5;3m\x1b[<64;5;3M")).toEqual([]); // a release and the wheel do nothing
  expect(keys("ab\x1b[<0;5")).toEqual([{ key: "a" }, { key: "b" }]);
  expect(keys.rest).toBe("\x1b[<0;5");
  expect(keys("\x1b", true)).toEqual([{ key: "\x1b" }]); // a lone Esc, once the wait is over
  expect(keys("✎é")).toEqual([{ key: "✎" }, { key: "é" }]);
});

// ---- the pane, by real tmux

const root = mkdtempSync(join(tmpdir(), "t397-"));
const sock = join(root, "sock");
const dir = join(root, "parking");
const fakeGh = join(root, "gh");
const SCRIPT = join(import.meta.dir, "parking.ts");
const T = (...a: string[]) => {
  const p = Bun.spawnSync(["tmux", "-S", sock, "-f", "/dev/null", ...a], { stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
let chat = "";
let chatPid = 0;
const park = (session: string, pid: number, ...args: string[]) => {
  const env: Record<string, string | undefined> = { ...process.env, PARKING_DIR: dir, PARKING_GH: fakeGh, CLAUDE_CODE_SESSION_ID: session, TMUX_PANE: chat, CLAUDE_PID: String(pid), TMUX: `${sock},0,0` };
  const p = Bun.spawnSync(["bun", SCRIPT, ...args], { env, stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString() + p.stderr.toString() };
};
const until = async (ok: () => boolean, ms = 6000) => {
  for (const end = Date.now() + ms; Date.now() < end; await Bun.sleep(100)) if (ok()) return true;
  return ok();
};
const panes = () => T("list-panes", "-F", "#{pane_id} #{pane_top} #{pane_height} #{@parking}").split("\n").filter(Boolean);

beforeAll(() => {
  writeFileSync(fakeGh, `#!/bin/sh\necho '${JSON.stringify({ data: { repository: { i394: { ...gh[394], subIssues: { nodes: gh[394].subs } } } } })}'\n`, { mode: 0o755 });
  T("new-session", "-d", "-x", "100", "-y", "40", "sleep 600");
  [chat, chatPid] = (([a, b]) => [a, Number(b)])(T("display", "-p", "#{pane_id} #{pane_pid}").split(" "));
}, 20_000);
afterAll(() => {
  T("kill-server");
  rmSync(root, { recursive: true, force: true });
}, 20_000);

test("add opens the box above the chat, sized to its content, with titles from GitHub", async () => {
  expect(panes()).toHaveLength(1); // nothing parked: no box
  const r = park("s1", chatPid, "add", "394", "--where", "chat");
  expect(r.code).toBe(0);
  const box = () => panes().find((p) => p.endsWith(" s1"));
  expect(await until(() => !!box())).toBe(true);
  expect(await until(() => T("capture-pane", "-p", "-t", box()!.split(" ")[0]).includes("Side topics go to a parking lot"))).toBe(true);
  const [, top, height] = box()!.split(" ");
  expect(Number(top)).toBe(0);
  expect(await until(() => Number(panes().find((p) => p.endsWith(" s1"))!.split(" ")[2]) === 5)).toBe(true); // top, #394, └ #397, ＋, bottom
  expect(T("show", "-p", "-t", box()!.split(" ")[0], "-v", "pane-border-format")).toContain("usage-strip.sh");
  expect(height).toBeDefined();
}, 20_000);

test("Ctrl+b P hides the box and shows it again; hidden survives a new add", async () => {
  park("s1", chatPid, "toggle", chat);
  expect(await until(() => panes().length === 1)).toBe(true);
  expect(JSON.parse(readFileSync(join(dir, "s1.json"), "utf8")).hidden).toBe(true);
  park("s1", chatPid, "add", "395");
  await Bun.sleep(300);
  expect(panes()).toHaveLength(1);
  park("s1", chatPid, "toggle", chat);
  expect(await until(() => panes().length === 2)).toBe(true);
}, 20_000);

test("a click on ＋ opens the note prompt; * on a selected row stars it as next", async () => {
  const box = panes().find((p) => p.endsWith(" s1"))!.split(" ")[0];
  const state = () => JSON.parse(readFileSync(join(dir, "s1.json"), "utf8")) as State;
  const rows = () => T("capture-pane", "-p", "-t", box).split("\n");
  await until(() => rows().some((l) => l.includes("＋ add a note")));
  const addY = rows().findIndex((l) => l.includes("＋ add a note")) + 1;
  T("send-keys", "-t", box, "-l", `\x1b[<0;5;${addY}M`); // what a mouse click sends to the pane
  T("send-keys", "-t", box, "-l", "call the bank");
  T("send-keys", "-t", box, "Enter");
  expect(await until(() => state().items.some((i) => i.note === "call the bank"))).toBe(true);
  T("send-keys", "-t", box, "Down");
  T("send-keys", "-t", box, "-l", "*");
  expect(await until(() => state().items.find((i) => i.n === 394)?.star === true)).toBe(true);
  expect(await until(() => rows().some((l) => l.includes("★ #394")))).toBe(true);
}, 20_000);

test("the box closes with its chat, and `claude --resume` brings it back", async () => {
  const p = Bun.spawn(["sleep", "600"]);
  park("s2", p.pid, "note", "a thought");
  const box = () => panes().find((x) => x.endsWith(" s2"));
  expect(await until(() => !!box())).toBe(true);
  p.kill();
  expect(await until(() => !box())).toBe(true);
  expect(existsSync(join(dir, "s2.json"))).toBe(true); // the list is kept for a resume
  const again = Bun.spawn(["sleep", "600"]);
  const env = { ...process.env, PARKING_DIR: dir, PARKING_GH: fakeGh, TMUX_PANE: chat, CLAUDE_PID: String(again.pid), TMUX: `${sock},0,0` };
  const r = Bun.spawnSync(["bun", SCRIPT, "resume"], { env, stdin: Buffer.from(JSON.stringify({ session_id: "s2", source: "resume" })) });
  expect(r.exitCode).toBe(0);
  expect(await until(() => !!box())).toBe(true);
  again.kill();
}, 20_000);

test("the box strip: 5h and 7d as 5 blocks and a percent, VM ✓/✗ from the bridge port", async () => {
  const usage = join(root, "usage");
  const strip = (port: number) => {
    const p = Bun.spawnSync(["bash", join(import.meta.dir, "usage-strip.sh")], { env: { ...process.env, PARKING_USAGE: usage, PARKING_BRIDGE_PORT: String(port) } });
    return p.stdout.toString().replace(/#\[[^\]]*\]/g, "");
  };
  writeFileSync(usage, "79 31\n");
  const server = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } });
  expect(strip(server.port)).toBe(" 5h ▰▰▰▰▱ 79% · 7d ▰▰▱▱▱ 31% │ VM ✓ ");
  server.stop(true);
  expect(strip(server.port)).toBe(" 5h ▰▰▰▰▱ 79% · 7d ▰▰▱▱▱ 31% │ VM ✗ ");
  rmSync(usage);
  expect(strip(server.port)).toBe(" 5h – · 7d – │ VM ✗ ");
});
