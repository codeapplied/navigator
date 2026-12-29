import { describe, expect, test } from "bun:test";
import { brief, goalOf, limits } from "./brief.ts";
import { PASSED_OFF } from "./authority.ts";
import { carriesAnswer } from "./lint.ts";
import { KINDS } from "./ask.ts";

const body = `**Why**

> "make it faster" (the job seeker, 2026-11-10)

Builds wait on the job seeker in their own panes.

**Done when**

- [ ] Children never ask in their own pane
- [x] Check: \`bun test\` passes

**Links**

Parent: #895`;
const issue = { number: 898, title: "Parent queue", body };

describe("the goal", () => {
  test("the plain Why line and the Done when boxes", () =>
    expect(goalOf(body)).toEqual({ why: "Builds wait on the job seeker in their own panes.", done: ["Children never ask in their own pane", "Check: `bun test` passes"] }));
  test("a Why with only a quote gives the quote", () => expect(goalOf("**Why**\n\n> \"just this\"\n\n**Done when**\n").why).toBe("\"just this\""));
});

describe("the limits", () => {
  test("every kind lands in exactly one list", () => {
    const l = limits([]);
    const all = [...l.alone, ...l.tell, ...l.question, ...l.pane];
    expect(all.sort()).toEqual(Object.keys(KINDS).sort());
  });
  test("a demoted kind moves from alone to a Question", () => {
    const l = limits(["merge"]);
    expect(l.alone).not.toContain("merge");
    expect(l.question).toContain("merge");
  });
  test("passwords, payments and deletes stay in the pane", () => expect(limits([]).pane).toEqual(expect.arrayContaining(["secret", "payment", "delete"])));
});

describe("the message", () => {
  const m = brief(issue, "main-864", ["merge"]);
  test("it is the parent's own message, never worded as the job seeker's", () => {
    expect(m.split("\n")[0]).toBe("relay-authority: parent");
    expect(PASSED_OFF.test(m)).toBe(false);
  });
  test("it tells the child which kind to pass to the check, never `brief` (#1092)", () => {
    expect(m).toContain("`how`, `start` or `merge`");
    expect(m).toContain("never `brief`");
  });
  test("the lint reads no answer in it", () => expect(carriesAnswer(m)).toBeNull());
  test("it names the goal, the ask command for this issue, and the demoted row", () => {
    expect(m).toContain("Goal: Builds wait on the job seeker");
    expect(m).toContain("ask.ts post 898 --kind <kind>");
    expect(m).toContain("Moved to ask-me (the job seeker kept overriding these): merge.");
  });
  test("it limits messages to the parent to a change, keeps the parent-ask and Question link, none while only waiting (#1415)", () => {
    const lines = m.split("\n");
    const ask = lines.findIndex((l) => l.includes("parent-ask: <kind>")), limit = lines.findIndex((l) => l.includes("SendMessage me only when you are done or blocked"));
    expect(ask).toBeGreaterThan(-1);
    expect(limit).toBeGreaterThan(ask);
    expect(lines[limit]).toStartWith("- Beyond the parent-ask and the Question link above,");
    expect(lines[limit]).toContain("or on an answer already sent up), send nothing");
  });
});
