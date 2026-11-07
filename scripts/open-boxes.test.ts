import { test, expect } from "bun:test";
import { openBoxes, scan, line, type ClosedIssue } from "./open-boxes";

const issue = (o: Partial<ClosedIssue>): ClosedIssue => ({
  number: 1, title: "t", body: "- [ ] step", closedAt: "2026-11-01T10:00:00Z", comments: [], ...o,
});

test("an empty box counts; ticked and struck-through boxes do not", () => {
  expect(openBoxes("- [x] done\n- [ ] ~~dropped~~ dropped: why\n- [ ] left")).toEqual(["left"]);
});

test("boxes inside fenced code and inline code are skipped", () => {
  expect(openBoxes("```\n- [ ] example\n```\nuse `- [ ] x` like this\n- [ ] real")).toEqual(["real"]);
});

test("a box in a quote or nested list counts", () => {
  expect(openBoxes("> - [ ] quoted\n  - [ ] nested")).toEqual(["quoted", "nested"]);
});

test("no comment near the close is a hit; a comment within 7 days clears it", () => {
  expect(scan([issue({})]).map((h) => h.number)).toEqual([1]);
  expect(scan([issue({ comments: [{ createdAt: "2026-11-01T09:00:00Z" }] })])).toEqual([]);
  expect(scan([issue({ comments: [{ createdAt: "2026-11-02T09:00:00Z" }] })])).toEqual([]);
});

test("a comment weeks before the close does not clear it", () => {
  expect(scan([issue({ comments: [{ createdAt: "2026-10-10T09:00:00Z" }] })])).toHaveLength(1);
});

test("an issue with all boxes settled is not listed, and the line names its next step", () => {
  expect(scan([issue({ body: "- [x] a" })])).toEqual([]);
  expect(line(scan([issue({ number: 245, title: "web" })])[0]!)).toContain("#245 web: 1 unticked");
});

test("a change-map comment alone does not clear a close; another comment beside it does", () => {
  const map = { createdAt: "2026-11-01T11:00:00Z", body: "## Change map (1 Nov)\n| a | b |" };
  const why = { createdAt: "2026-11-01T09:00:00Z", body: "box 1 dropped: folded into #9" };
  expect(scan([issue({ comments: [map] })])).toHaveLength(1);
  expect(scan([issue({ comments: [map, why] })])).toEqual([]);
});
