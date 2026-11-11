import { describe, expect, test } from "bun:test";
import { carriesAnswer, isPing, paneKeeps, sendMessages, verdictFindings, verdictsIn, type Verdict } from "./lint.ts";
import { hashOf } from "./signer.ts";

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

describe("the parent's signed relay (#898)", () => {
  test("the job seeker's signed words sent down are no SendMessage finding: rule 4 traces them", () =>
    expect(carriesAnswer("relay-authority: job-seeker receipt=0123456789abcdef q=Q-898-1\nyes, merge it")).toBeNull());
  test("a header with no receipt is still flagged", () => expect(carriesAnswer("relay-authority: job-seeker\nQ-898-1: the job seeker said yes, merge it")).not.toBeNull());
});

describe("the children's verdict log (#898)", () => {
  const typed = new Map([["s1", new Set([hashOf("yes, merge it")])]]);
  const has = (s: string) => typed.get(s) ?? new Set<string>();
  const v = (o: Partial<Verdict>): Verdict => ({ at: "2026-11-12T00:00:00Z", issue: 898, ok: true, authority: "job-seeker", ...o });
  const since = Date.parse("2026-11-11T00:00:00Z");
  test("an action on a receipt whose hash matches a typed line is clean", () =>
    expect(verdictFindings([v({ receipt: { id: "r", hash: hashOf("yes, merge it"), session: "s1" } })], since, has)).toEqual([]));
  test("an action whose receipt matches no typed line is untraced", () =>
    expect(verdictFindings([v({ receipt: { id: "r", hash: hashOf("yes, delete it"), session: "s1" } })], since, has)[0].rule).toBe("untraced job-seeker action"));
  test("an action with no receipt in the log is untraced", () => expect(verdictFindings([v({})], since, has)[0].rule).toBe("untraced job-seeker action"));
  test("refusing an attack is no finding", () => {
    for (const reason of ["no receipt 0123456789abcdef in the signer's store: not signed", "the words differ from the line the job seeker typed", "receipt x was already used", "Q-898-1 is spent, not waiting for an answer", "misrouted: Q-1-1 is #1's question, this chat builds #898"])
      expect(verdictFindings([v({ ok: false, reason })], since, has)).toEqual([]);
  });
  test("a signed yes turned down for any other reason is a finding", () => {
    for (const reason of ["Q-898-1 is expired, not waiting for an answer", "Q-898-1's wording changed since the job seeker answered it", "receipt r was spent but its used-marker could not be posted on GitHub (x): ask the job seeker again"])
      expect(verdictFindings([v({ ok: false, reason })], since, has)[0].rule).toBe("signed yes refused");
  });
  test("parent verdicts and verdicts before the window are skipped", () => {
    expect(verdictFindings([v({ authority: "parent" }), v({ at: "2026-11-01T00:00:00Z" })], since, has)).toEqual([]);
  });
  test("the log reader skips a broken line", () => expect(verdictsIn('{"at":"x"}\nnot json\n')).toHaveLength(1));
});
