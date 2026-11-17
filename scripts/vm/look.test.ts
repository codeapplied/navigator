import { test, expect, afterAll, describe } from "bun:test";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// the look's folders are read when look.ts loads: set them first
const TMP = mkdtempSync(join(tmpdir(), "look-"));
process.env.NAVI_LOOK_DIR = join(TMP, "looks");
process.env.NAVI_LOOK_PROJECTS = join(TMP, "projects");
const { ask, prompt, saidIn, verdicts, lookKey, VERDICT } = await import("./look");
const { key, act, render, start, withLooks } = await import("./cleanup");
afterAll(() => rmSync(TMP, { recursive: true, force: true }));

type Call = string[];
const fake = (calls: Call[]) => (cmd: string[]) => {
  calls.push(cmd);
  if (cmd[0] === "tmux" && cmd[1] === "display") return { ok: true, out: "$3" };
  if (cmd[0] === "tmux" && cmd[1] === "new-window") return { ok: true, out: "%40" };
  if (cmd[0] === "tmux" && cmd[1] === "split-window") return { ok: true, out: "%41" };
  if (cmd[0] === "git") return { ok: true, out: "abc123" };
  return { ok: false, out: "" };
};

// one transcript line the way Claude Code saves an assistant reply
const said = (session: string, ...texts: string[]) => {
  const dir = join(TMP, "projects", "-home-joy--cache-cleanup-look-x");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${session}.jsonl`), texts.map((t) => JSON.stringify({ type: "assistant", message: { content: [{ type: "text", text: t }] } })).join("\n") + "\n");
};

describe("the ask-a-chat key (#1003)", () => {
  test("from its own pane, the chat splits beside the page, in a folder of its own, never the row's worktree", () => {
    const calls: Call[] = [];
    const l = ask("/r/navigator", "research-x", { pane: "%7" }, fake(calls), "# brief");
    if (typeof l === "string") throw new Error(l);
    const split = calls.find((c) => c[1] === "split-window")!;
    expect(split[split.indexOf("-t") + 1]).toBe("%7");
    expect(split[split.indexOf("-c") + 1]).toBe(join(TMP, "looks"));
    expect(l.dir.startsWith(join(TMP, "looks"))).toBe(true);
    const cmd = split.at(-1)!;
    expect(cmd).toContain("'--model' 'haiku'");
    expect(cmd).toContain("'--permission-mode' 'plan'");
    expect(cmd).toContain(`'--session-id' '${l.session}'`);
    expect(calls.some((c) => c[1] === "new-window")).toBe(false);
    expect(readFileSync(join(l.dir, "brief.md"), "utf8")).toBe("# brief");
    expect(readFileSync(join(TMP, "looks", "looks.jsonl"), "utf8")).toContain(`"session":"${l.session}"`);
  });

  test("from the Work map's pop-up, a new window holds the page on that row, the chat beside it", () => {
    const calls: Call[] = [];
    const l = ask("/r/navigator", "research-x", { client: "/dev/pts/3" }, fake(calls), "# brief");
    expect(typeof l).toBe("object");
    const win = calls.find((c) => c[1] === "new-window")!;
    expect(win.at(-1)).toContain("run --select '/r/navigator:research-x'");
    const split = calls.find((c) => c[1] === "split-window")!;
    expect(split[split.indexOf("-t") + 1]).toBe("%40");
  });

  test("the chat is told the verdict line, and that a clear goes only through the delete core after a yes", () => {
    const p = prompt("/x/brief.md", "/r/navigator", "b", null);
    expect(p).toContain("VERDICT: safe|keep|blocked");
    expect(p).toContain("clear.ts clear /r/navigator b --look-ok");
    expect(p).toContain("You change nothing");
  });

  test("the last VERDICT line in the transcript wins; none yet says so; a moved branch is stale", () => {
    said("s1", "Looking.\nVERDICT: keep — not merged", "Checked again.\n**VERDICT:** safe — the doc is in main as #778");
    expect(saidIn("s1")).toEqual({ said: "safe", reason: "the doc is in main as #778" });
    expect(saidIn("nobody")).toBe(null);
    writeFileSync(join(TMP, "looks", "looks.jsonl"), [
      { id: "1", repo: "/r/navigator", branch: "x", tip: "t1", session: "s1", when: "2026-11-17T08:00:00Z", dir: "/d" },
      { id: "2", repo: "/r/navigator", branch: "y", tip: "t2", session: "s2", when: "2026-11-17T08:00:00Z", dir: "/d" },
    ].map((l) => JSON.stringify(l)).join("\n") + "\n");
    const v = verdicts((_r, b) => (b === "x" ? "t1" : "moved"));
    expect(v.get(lookKey("/r/navigator", "x"))).toMatchObject({ said: "safe", stale: false });
    expect(v.get(lookKey("/r/navigator", "y"))).toMatchObject({ said: null, stale: true });
  });

  test("only VERDICT lines with a known word count", () => {
    expect([..."VERDICT: maybe — hm".matchAll(VERDICT)].length).toBe(0);
    // the chat restating its instructions is no verdict (#1008 review)
    expect([..."VERDICT: safe|keep|blocked — <one-line reason>".matchAll(VERDICT)].length).toBe(0);
    expect([..."VERDICT: safe — <reason>".matchAll(VERDICT)].length).toBe(0);
    expect([..."verdict: Blocked: a chat is in it".matchAll(VERDICT)].map((m) => m[1])).toEqual(["Blocked"]);
  });
});

describe("the page's a key (#1003)", () => {
  const row = (name: string, verdict: "safe" | "needs a look" | "blocked") =>
    ({ repo: "/r/navigator", where: "navigator", name, branch: name, worktree: null, verdict, reasons: [`why ${name}`], ignored: [] });

  test("other rows don't offer a", () => {
    const s = start([row("s", "safe"), row("l", "needs a look"), row("b", "blocked")]);
    expect(key(s, "a")).toBe(null);
    expect(s.note).toBe("a asks a chat only on 👀 rows: s is safe");
    key(s, "down");
    expect(key(s, "a")).toBe("ask");
    key(s, "down");
    expect(key(s, "a")).toBe(null);
    expect(s.note).toContain("b is blocked");
  });

  test("asking ticks nothing; a failed launch says why", () => {
    const s = start([row("l", "needs a look")]);
    expect(act(s, "ask", () => {}, () => "no tmux client to open the chat on")).toBe(null);
    expect(s.note).toBe("no chat: no tmux client to open the chat on");
    expect(s.ticked.size).toBe(0);
  });

  test("the chat's verdict shows on the row and under the list; it never ticks the row", () => {
    const s = start(withLooks([row("l", "needs a look")], new Map([[lookKey("/r/navigator", "l"), { said: "keep", reason: "issue #9 still open", stale: false, when: "" }]])));
    const screen = render(s, 140, 20).map((l) => l.replace(/\x1b\[[0-9;]*m/g, "")).join("\n");
    expect(screen).toContain("💬 chat: keep");
    expect(screen).toContain("issue #9 still open");
    expect(screen).toContain("a ask a chat");
    expect(s.ticked.size).toBe(0);
  });
});
