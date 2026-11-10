import { describe, expect, test } from "bun:test";
import { carriesAnswer, isPing, paneKeeps, sendMessages } from "./lint.ts";

const URL = "https://github.com/codeapplied/navigator/issues/861#issuecomment-6740000000";

describe("SendMessage: a ping holds the question, never the answer", () => {
  test("a bare Question link passes", () => expect(carriesAnswer(URL)).toBeNull());
  test("a bare Question ID passes", () => expect(carriesAnswer("Q-861-1")).toBeNull());
  test("a short ping around the link passes", () => expect(carriesAnswer(`Answered: ${URL}`)).toBeNull());
  test("a Question ID with the answer's words is flagged", () => expect(carriesAnswer("Q-861-1: the job seeker said yes, merge it")).not.toBeNull());
  test("the answer's words with no Question are flagged", () => expect(carriesAnswer("the job seeker approved, go ahead and merge")).not.toBeNull());
  test("a long message around a link is flagged", () => expect(carriesAnswer(`${URL} please merge the pull request now and then delete the branch and tell me when the checks pass on main`)).not.toBeNull());
  test("chat-to-chat work naming no Question and no answer is not counted", () => expect(carriesAnswer("the build is red on the Windows check, can you look?")).toBeNull());
  test("isPing is false for a message with the link and a lot of text", () => expect(isPing(`${URL} ` + "word ".repeat(20))).toBe(false));
});

describe("pane questions", () => {
  test("a password, payment or delete may stay in the pane", () => expect(paneKeeps("pick among options", "ok to delete the branch?")).toBe(true));
  test("a secret topic stays", () => expect(paneKeeps("secret", "paste the token")).toBe(true));
  test("a plain pick does not", () => expect(paneKeeps("pick among options", "which one?")).toBe(false));
});

describe("reading SendMessage calls from a saved chat", () => {
  const line = (t: string, msg: string) => JSON.stringify({ type: "assistant", timestamp: t, message: { content: [{ type: "tool_use", name: "SendMessage", input: { to: "x", message: msg } }] } });
  test("finds each call's time and text", () => {
    const r = sendMessages([line("2026-11-10T00:00:00Z", "a"), "not json", line("2026-11-10T01:00:00Z", "b")].join("\n"));
    expect(r.map((x) => x.message)).toEqual(["a", "b"]);
    expect(r[0].at).toBe(Date.parse("2026-11-10T00:00:00Z"));
  });
  test("a tool list that only names SendMessage is no call", () => {
    expect(sendMessages(JSON.stringify({ type: "attachment", attachment: { entries: [{ name: "SendMessage" }] } }))).toEqual([]);
  });
});
