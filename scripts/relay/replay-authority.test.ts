import { describe, expect, test } from "bun:test";
import { answerOf, bucketOf, childQuestion, handSort, once, table, type ChildQ } from "./replay-authority.ts";
import type { Wait } from "../waits.ts";

const w = (o: Partial<Wait>): Wait => ({ chat: "c", kind: "reply", topic: "merge", asked: "merge it?", answer: "yes", at: 10 * 60_000, waitedMs: 60_000, tookSuggestion: true, answeredIn: "this pane", ...o });

describe("which bucket a child's question falls in", () => {
  test("an Alone kind is the parent's alone", () => {
    expect(bucketOf("start check", "say go").bucket).toBe("parent alone");
    expect(bucketOf("merge", "merge #12?").bucket).toBe("parent alone");
  });
  test("GitHub housekeeping is the parent's, then told", () => {
    expect(bucketOf("GitHub post or close", "close #5?").bucket).toBe("parent then tell");
  });
  test("every Waits kind goes to the job seeker, the ones a tick can't answer included", () => {
    for (const t of ["pick among options", "question round", "install", "submit or send", "save", "job seeker's own step", "secret", "delete", "go-ahead on a change"])
      expect(bucketOf(t, "ok?").bucket).toBe("ask the job seeker");
  });
  test("a delete, password or payment word sends an Alone kind to the job seeker", () => {
    expect(bucketOf("merge", "merge and delete the branch?")).toEqual({ bucket: "ask the job seeker", by: "delete words" });
    expect(bucketOf("GitHub post or close", "post the api key?").bucket).toBe("ask the job seeker");
  });
  test("a question with no kind is counted apart, never as the parent's", () => {
    expect(bucketOf("other question", "anything?").bucket).toBe("no kind");
  });
});

describe("how the job seeker answered", () => {
  test("taking the box agrees; own words don't; nothing offered is its own row", () => {
    expect(answerOf(w({ tookSuggestion: true }))).toBe("agree");
    expect(answerOf(w({ tookSuggestion: false, answer: "no, B" }))).toBe("own words");
    expect(answerOf(w({ tookSuggestion: null, answer: "fine" }))).toBe("no suggestion");
  });
  test("asking back is no agreement either way, even when it matched a box", () => {
    expect(answerOf(w({ answer: "why?", tookSuggestion: false }))).toBe("asked back");
  });
  test("a relayed answer and no answer are their own rows", () => {
    expect(answerOf(w({ answeredIn: "relay" }))).toBe("relay");
    expect(answerOf(null)).toBe("no answer");
  });
  test("the bucket never reads the answer: a start check refused stays the parent's", () => {
    const q = childQuestion("c", w({ topic: "start check", asked: "say go", answer: "no, wait", tookSuggestion: false }), true);
    expect(q).toMatchObject({ bucket: "parent alone", how: "own words", askedAt: 9 * 60_000 });
  });
});

describe("a resumed chat's copy", () => {
  test("the same question in two files counts once; a different ask at the same time stays", () => {
    const a = childQuestion("old", w({}), true), b = childQuestion("resumed", w({}), true), c = childQuestion("old", w({ asked: "close it?" }), true);
    expect(once([a, b, c]).map((q) => q.chat)).toEqual(["old", "old"]);
  });
});

describe("the hand sort beside the keyword sort", () => {
  test("a labelled row is matched by chat id and IST minute; an unlabelled one isn't counted", () => {
    // 2026-11-05 16:20 UTC is 21:50 IST
    const at = Date.parse("2026-11-05T16:20:30Z");
    const qs: ChildQ[] = [
      { chat: "cd431721-xx", askedAt: at, topic: "merge", asked: "A or B?", answer: "A", bucket: "parent alone", by: "kind merge", how: "agree" },
      { chat: "aaaaaaaa-xx", askedAt: at, topic: "start check", asked: "go?", answer: "go", bucket: "parent alone", by: "kind start", how: "agree" },
      { chat: "bbbbbbbb-xx", askedAt: at, topic: "pick among options", asked: "?", answer: "B", bucket: "ask the job seeker", by: "kind pick", how: "agree" },
    ];
    const out = handSort(qs, [{ chat: "cd431721", at: "2026-11-05T21:50", label: "ask the job seeker" }, { chat: "aaaaaaaa", at: "2026-11-05T21:50", label: "parent alone" }]);
    expect(out).toContain("| parent alone | 1 | 0 | 1 |");
    expect(out).toContain("Read by hand: 2 of 3");
    expect(out.find((l) => l.startsWith("| parent alone | 1 | 1 "))).toBeDefined();
  });
  test("one label is used once, and never on the job seeker's bucket, which wasn't read", () => {
    const at = Date.parse("2026-11-05T16:20:10Z");
    const base: ChildQ = { chat: "cccccccc-x", askedAt: at, topic: "merge", asked: "a", answer: "A", bucket: "parent alone", by: "kind merge", how: "agree" };
    const qs: ChildQ[] = [{ ...base, bucket: "ask the job seeker" }, base, { ...base, askedAt: at + 20_000, asked: "b" }];
    const out = handSort(qs, [{ chat: "cccccccc", at: "2026-11-05T21:50", label: "parent alone" }]);
    expect(out).toContain("Read by hand: 1 of 3");
  });
});

describe("the table", () => {
  const q = (o: Partial<ChildQ>): ChildQ => ({ chat: "c", askedAt: 0, topic: "merge", asked: "", answer: "yes", bucket: "parent alone", by: "kind merge", how: "agree", ...o });
  test("agreement counts only agree against own words", () => {
    const rows = table([q({}), q({}), q({ how: "own words" }), q({ how: "no suggestion" }), q({ bucket: "ask the job seeker", how: "own words" })]);
    expect(rows.find((r) => r.startsWith("| parent alone"))).toBe("| parent alone | 4 | 2 | 1 | 1 | 0 | 0 | 0 | 2/3 (67%) |");
    expect(rows.find((r) => r.startsWith("| parent then tell"))).toBe("| parent then tell | 0 | 0 | 0 | 0 | 0 | 0 | 0 | - |");
    expect(rows.at(-1)).toBe("| all | 5 | 2 | 2 | 1 | 0 | 0 | 0 | 2/4 (50%) |");
  });
});
