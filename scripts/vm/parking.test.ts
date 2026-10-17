import { test, expect, beforeAll, afterAll } from "bun:test";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build, render, readEvents, isDone, calm, shouldShow, cut, type Event } from "./parking.ts";

// The trail from 📍 lines and its drawing on their own, then the box pane opened, updated, hidden
// and closed by real tmux on a private server, never the job seeker's, from a made-up record (#397).
const plain = (l: string) => l.replace(/\x1b\]8;;[^\x1b]*\x1b\\/g, "").replace(/\x1b\[[0-9;]*m/g, "");
const ev = (...lines: string[]): Event[] => lines.map((line, i) => ({ line, at: 1000 + i }));
const STORY = [
  "📍 A: #397 Parking box: build",
  "📍 detour 🔧 #398 Ctrl+b j jumps to the wrong pane · from A · paused at: choosing where ◀ sits",
  "📍 done #398",
  "📍 detour ↗ #402 Usage strip colours",
  "📍 detour 🐛 #401 Links don't open",
  "📍 detour ❓ Terminal must reconnect for links · from #401 · paused at: testing Ctrl+click",
];

test("the record: only 📍 lines at a line start in Claude's text, a half-written last line waits", () => {
  const root = mkdtempSync(join(tmpdir(), "t397r-"));
  const f = join(root, "chat.jsonl");
  const msg = (type: string, text: string, kind = "text") =>
    JSON.stringify({ type, timestamp: "2026-10-17T11:00:00Z", message: { content: [{ type: kind, [kind === "text" ? "text" : "input"]: text }] } }) + "\n";
  writeFileSync(f, msg("user", "📍 detour 🔧 from the job seeker") + msg("assistant", "Sure.\n📍 detour 🐛 #5 Real one\nsee `📍 not a line start`") + msg("assistant", "📍 in a tool call", "tool_use"));
  const half = msg("assistant", "📍 done #5");
  appendFileSync(f, half.slice(0, 20));
  const a = readEvents(f);
  expect(a.events.map((e) => e.line)).toEqual(["📍 detour 🐛 #5 Real one"]);
  appendFileSync(f, half.slice(20));
  const b = readEvents(f, a.next);
  expect(b.events.map((e) => e.line)).toEqual(["📍 done #5"]);
  expect(readEvents(join(root, "missing.jsonl")).events).toEqual([]);
  rmSync(root, { recursive: true });
});

test("the trail: detours nest under where they came from; done steps back; ↗ is done once handed off", () => {
  const t = build(ev(...STORY));
  expect(t.root!.name).toBe("Parking box: build");
  expect(t.root!.kids.map((k) => k.num)).toEqual([398, 402, 401]);
  expect(t.current!.name).toBe("Terminal must reconnect for links");
  expect(t.root!.paused).toBe("choosing where ◀ sits");
  expect(isDone(t.root!.kids[1])).toBe(true); // ↗
  const t2 = build(ev(...STORY, "📍 done Terminal must", "📍 done #401"));
  expect(t2.current).toBe(t2.root);
});

test("a parent stays open until all its children are done", () => {
  const t = build(ev("📍 A: Resume layout", "📍 detour 🐛 #8 B", "📍 detour 🔧 B1 thing", "📍 back to #8", "📍 done #8"));
  const b = t.root!.kids[0];
  expect(b.marked).toBe(true);
  expect(isDone(b)).toBe(false);
  expect(isDone(build(ev("📍 A: x", "📍 detour 🐛 #8 B", "📍 detour 🔧 B1 thing", "📍 done B1", "📍 done #8")).root!.kids[0])).toBe(true);
});

test("no A line: the first detour's 'from' names A, else A is just 'A'", () => {
  expect(build(ev("📍 detour 🐛 #9 X · from #397 Parking box")).root!.num).toBe(397);
  expect(build(ev("📍 detour 🐛 #9 X")).root!.name).toBe("A");
});

test("drawn: ◀ on the current line's right border, paused at under lines left, the way back on the bottom edge", () => {
  const lines = render(build(ev(...STORY)), 90);
  const p = lines.map(plain);
  for (const l of p) expect(Bun.stringWidth(l)).toBe(90);
  expect(p[0]).toStartWith("╭─ 📋 Parking lot · 4 detours · 2 done ─");
  expect(p[1]).toMatch(/^│ A  #397 Parking box: build\s+│$/);
  expect(p[2]).toMatch(/^│    ⏸ paused at: choosing where ◀ sits\s+│$/);
  expect(p[3]).toMatch(/^│ └ 🔧 #398 Ctrl\+b j jumps/);
  expect(p[5]).toMatch(/^│ └ 🐛 #401 Links don't open\s+│$/);
  expect(p[6]).toMatch(/⏸ paused at: testing Ctrl\+click/);
  expect(p[7]).toMatch(/^│   └ ❓ Terminal must reconnect for links\s+◀$/);
  expect(p[8]).toStartWith("╰─ ↩ when done: #401 → A #397 ─");
  expect(lines[3]).toContain("\x1b[9;2m"); // done: crossed out and faded
  expect(lines[5]).not.toContain("\x1b[9;2m");
  expect(lines[5]).toContain("\x1b]8;;https://github.com/codeapplied/navigator/issues/401\x1b\\#401\x1b]8;;\x1b\\");
});

test("every detour done and back on A: one calm line, hidden after 10 minutes", () => {
  const t = build(ev("📍 A: #397 Parking box", "📍 detour 🔧 Fix X", "📍 done Fix X"));
  expect(calm(t)).toBe(true);
  const p = render(t, 70).map(plain);
  expect(p).toHaveLength(3);
  expect(p[0]).toContain("✓ 1 detour done, back on A");
  expect(p[1]).toMatch(/A  #397 Parking box\s+◀$/);
  expect(shouldShow(t, t.last + 60_000)).toBe(true);
  expect(shouldShow(t, t.last + 11 * 60_000)).toBe(false);
  expect(shouldShow(build(ev("📍 A: only the purpose")))).toBe(false); // no detour: no box
});

test("past 10 rows, finished groups fold into one line", () => {
  const lines = ["📍 A: Big chat"];
  for (let i = 1; i <= 11; i++) lines.push(`📍 detour 🔧 #${i} Fix ${i}`, ...(i <= 6 ? [`📍 done #${i}`] : []));
  const p = render(build(ev(...lines)), 80).map(plain);
  expect(p[2]).toMatch(/^│ └ ✓ 6 done: #1 #2 #3 #4 #5 #6\s+│$/);
  expect(p[3]).toContain("#7 Fix 7");
  expect(cut("abcdef", 4)).toBe("abc…");
});

// ---- the pane, by real tmux

const root = mkdtempSync(join(tmpdir(), "t397-"));
const sock = join(root, "sock");
const record = join(root, "chat.jsonl");
const SCRIPT = join(import.meta.dir, "parking.ts");
const T = (...a: string[]) => Bun.spawnSync(["tmux", "-S", sock, "-f", "/dev/null", ...a], { stdout: "pipe", stderr: "pipe" }).stdout.toString().trim();
const say = (...lines: string[]) =>
  appendFileSync(record, JSON.stringify({ type: "assistant", timestamp: new Date().toISOString(), message: { content: [{ type: "text", text: "Done.\n" + lines.join("\n") }] } }) + "\n");
let chat = "";
const run = (pid: number, cmd: string, ...args: string[]) =>
  Bun.spawnSync(["bun", SCRIPT, cmd, ...args], {
    env: { ...process.env, TMUX_PANE: chat, CLAUDE_PID: String(pid), TMUX: `${sock},0,0` },
    stdin: Buffer.from(JSON.stringify({ session_id: "s1", transcript_path: record })),
  }).exitCode;
const until = async (ok: () => boolean, ms = 6000) => {
  for (const end = Date.now() + ms; Date.now() < end; await Bun.sleep(100)) if (ok()) return true;
  return ok();
};
const panes = () => T("list-panes", "-F", "#{pane_id} #{pane_top} #{pane_height} #{@parking-chat}").split("\n").filter(Boolean);
const boxPane = () => panes().find((p) => p.endsWith(` ${chat}`))?.split(" ")[0];
const screen = () => T("capture-pane", "-p", "-t", boxPane() ?? "none");
let fake: ReturnType<typeof Bun.spawn>;

beforeAll(() => {
  T("new-session", "-d", "-x", "100", "-y", "40", "sleep 600");
  chat = T("display", "-p", "#{pane_id}");
  fake = Bun.spawn(["sleep", "600"]); // stands in for the chat's Claude process
  writeFileSync(record, "");
});
afterAll(() => {
  fake.kill();
  T("kill-server");
  rmSync(root, { recursive: true, force: true });
});

test("no detour: no box; the first detour opens it above the chat, sized to its content", async () => {
  say("📍 A: #397 Parking box: build");
  expect(run(fake.pid, "check")).toBe(0);
  await Bun.sleep(300);
  expect(panes()).toHaveLength(1);
  say("📍 detour 🐛 #401 Links don't open · paused at: testing Ctrl+click");
  run(fake.pid, "check");
  expect(await until(() => screen().includes("#401 Links don't open"))).toBe(true);
  const [, top, height] = panes().find((p) => p.endsWith(` ${chat}`))!.split(" ");
  expect(Number(top)).toBe(0);
  expect(await until(() => Number(panes().find((p) => p.endsWith(` ${chat}`))!.split(" ")[2]) === 5)).toBe(true); // top, A, paused, #401, bottom
  expect(height).toBeDefined();
  expect(T("show", "-p", "-t", boxPane()!, "-v", "pane-border-format")).toContain("usage-strip.sh");
  run(fake.pid, "check"); // a second check while open: still one box
  expect(panes()).toHaveLength(2);
});

test("new 📍 lines show up by themselves", async () => {
  say("📍 done #401");
  expect(await until(() => screen().includes("✓ 1 detour done, back on A"))).toBe(true);
});

test("Ctrl+b P hides the box and shows it again", async () => {
  run(fake.pid, "toggle", chat);
  expect(await until(() => panes().length === 1)).toBe(true);
  say("📍 detour 🔧 Another fix");
  run(fake.pid, "check");
  await Bun.sleep(300);
  expect(panes()).toHaveLength(1); // hidden stays hidden
  run(fake.pid, "toggle", chat);
  expect(await until(() => screen().includes("Another fix"))).toBe(true);
});

test("the box closes with its chat", async () => {
  fake.kill();
  expect(await until(() => panes().length === 1)).toBe(true);
});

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
