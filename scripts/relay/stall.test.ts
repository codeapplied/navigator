import { describe, expect, test } from "bun:test";
import { columnOf, dedupe, isChild, side, split, table, type Ask } from "./stall.ts";

const ask = (topic: string, asked: string, askedAt = 0, waitedMs = 60_000): Ask => ({ chat: "c", topic, asked, askedAt, waitedMs, answered: true });

describe("which column an ask in a child's pane lands in", () => {
  test("a plain pick goes up to the parent", () => expect(columnOf(ask("pick among options", "A or B?"))).toBe("up"));
  test("a password stays in the pane", () => expect(columnOf(ask("other question", "type your sudo password"))).toBe("kept"));
  test("a payment stays", () => expect(columnOf(ask("go-ahead on a change", "ok to pay the $5 fee?"))).toBe("kept"));
  test("a Submit stays", () => expect(columnOf(ask("submit or send", "submit the application?"))).toBe("kept"));
  test("the /exit box is its own column, even when it mentions a delete", () => expect(columnOf(ask("next issue or /exit", "type /exit; the worktree is deleted"))).toBe("/exit"));
});

describe("what counts as a child", () => {
  const links = new Map([["k", { chat: "p", name: "main-864", via: "launch" as const }], ["s", { chat: "p", name: null, via: "subagent" as const }]]);
  test("a chat another chat launched, in any folder (main-823)", () => expect(isChild("k", "/home/joy/navigator", { links })).toBe(true));
  test("a chat in an issue worktree", () => expect(isChild("x", "/home/joy/navigator/.claude/worktrees/issue-898-parent-queue-proof", { links })).toBe(true));
  test("the job seeker's own chat is not", () => expect(isChild("x", "/home/joy/navigator", { links })).toBe(false));
  test("a subagent is not", () => expect(isChild("s", "/home/joy/navigator", { links })).toBe(false));
  test("no folder is not", () => expect(isChild("x", null, { links })).toBe(false));
});

describe("counting", () => {
  test("a resumed chat's repeated ask counts once", () => {
    const a = ask("merge", "merge it?", 5_000);
    expect(dedupe([a, { ...a, chat: "d" }, ask("merge", "merge it?", 9_000)])).toHaveLength(2);
  });
  test("minutes and columns add up; the table shows both sides", () => {
    const before = side([ask("merge", "merge?", 0, 120_000), ask("next issue or /exit", "/exit", 0, 60_000), ask("secret", "paste the token", 0, 60_000)]);
    const after = side([]);
    expect(before.byColumn).toEqual({ up: 1, kept: 1, "/exit": 1 });
    expect(before.minutes).toBe(4);
    const t = table(before, after, ["before", "after"]).join("\n");
    expect(t).toContain("| merge | 1 | 2 | 2 | 0 | 0 | - |");
    expect(t).toContain("| up: a parent could have answered | 1 | 0 |");
    expect(t).toContain("| kept: secret | 1 | 1 | 1 |");
  });
  test("an unanswered ask counts, with no minutes", () => {
    const s = side([{ ...ask("merge", "merge?"), answered: false, waitedMs: 0 }]);
    expect(s.byKind.get("merge")).toEqual({ n: 1, ms: [] });
  });
});

describe("the after count (#898)", () => {
  test("only chats started after the cutoff count; older chats are listed apart", () => {
    const cut = 1_000;
    const r = split([
      { ...ask("merge", "a", 500), chatFirst: 0 },
      { ...ask("merge", "b", 1_500), chatFirst: 0 },
      { ...ask("merge", "c", 1_600), chatFirst: 1_200 },
    ], cut);
    expect(r.before.map((a) => a.asked)).toEqual(["a"]);
    expect(r.after.map((a) => a.asked)).toEqual(["c"]);
    expect(r.oldChats.map((a) => a.asked)).toEqual(["b"]);
  });
});
