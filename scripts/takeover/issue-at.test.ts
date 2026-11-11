import { expect, test } from "bun:test";
import { issueAt, textAt, type IssueRecord } from "./issue-at.ts";

const rec: IssueRecord = {
  number: 7, title: "t", createdAt: "2026-11-01T00:00:00Z", author: { login: "bot" }, body: "v2",
  userContentEdits: { totalCount: 2, nodes: [{ editedAt: "2026-11-03T00:00:00Z", diff: "v2" }, { editedAt: "2026-11-01T00:00:00Z", diff: "v1" }] },
  comments: { totalCount: 2, nodes: [
    { createdAt: "2026-11-02T00:00:00Z", body: "early", author: { login: "joy" }, userContentEdits: { totalCount: 0, nodes: [] } },
    { createdAt: "2026-11-04T00:00:00Z", body: "late", author: { login: "bot" }, userContentEdits: { totalCount: 0, nodes: [] } },
  ] },
};

test("the body is its newest version by t", () => {
  expect(textAt(rec, Date.parse("2026-11-02T00:00:00Z"))).toBe("v1");
  expect(textAt(rec, Date.parse("2026-11-05T00:00:00Z"))).toBe("v2");
});

test("a post not yet made is absent", () => {
  expect(textAt(rec, Date.parse("2026-10-30T00:00:00Z"))).toBeNull();
  const at = issueAt(rec, Date.parse("2026-11-03T12:00:00Z"))!;
  expect(at).toContain("early");
  expect(at).not.toContain("late");
  expect(at).toContain("v2");
});
