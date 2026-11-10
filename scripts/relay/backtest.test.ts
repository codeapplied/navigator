import { expect, test } from "bun:test";
import { cutAt, notesIn, replay } from "./backtest.ts";

// #867's live run: Q-867-4 ticked 00:18:48Z, its answered note posted 00:19:01Z, spent 00:22:10Z.
const live = await Bun.file(`${import.meta.dir}/fixtures/live/867.json`).json();
const note = { issue: 867, choice: "q-867-4", noteAt: Date.parse("2026-11-09T00:19:01Z") };

test("cutAt drops what GitHub did not yet hold and rolls an edited comment back", () => {
  const nodes = (r: any) => r.data.repository.issue.comments.nodes;
  const full = nodes(live.record).length;
  const early = cutAt(live.record, Date.parse("2026-11-09T00:18:00Z"));
  expect(nodes(early).length).toBe(full - 1); // the answered note (00:19:01Z) was not yet posted
  expect(early.data.repository.issue.comments.totalCount).toBe(full - 1);
  const q4 = (r: any) => nodes(r).find((n: any) => n.body.includes("q=Q-867-4")).body;
  expect(q4(live.record)).toContain("relay-used"); // spent 00:22:10Z
  expect(q4(cutAt(live.record, Date.parse("2026-11-09T00:20:00Z")))).not.toContain("relay-used");
  expect(nodes(live.record).length).toBe(full); // the original is untouched
});

test("#867: the tick, the spend and the reconciler's 11 min verdict, by Question ID", () => {
  const row = replay(note, live.record);
  expect(row.q).toBe("Q-867-4");
  expect(row.tickAt).toBe(Date.parse("2026-11-09T00:18:48Z"));
  expect(row.spentAt).toBe(Date.parse("2026-11-09T00:22:10Z"));
  // Cut at tick + 11 min the spend (3 min 22 s after the tick) is already on the record: nothing to open.
  expect(row.at11).toBe("spent before 10 min");
});

test("a note whose choice has no Question ID is out of the reconciler's reach", () => {
  const row = replay({ issue: 867, choice: "no-such-choice", noteAt: 1 }, live.record);
  expect(row.q).toBeUndefined();
  expect(row.at11).toBeUndefined();
});

test("notesIn keeps only the Choices Action's answered notes, oldest first", () => {
  const c = (login: string, body: string, at: string) => ({ issue_url: "https://api.github.com/repos/x/y/issues/7", body, created_at: at, user: { login } });
  const out = notesIn([
    c("github-actions[bot]", "<!-- choice-answered of=b -->", "2026-11-09T01:00:00Z"),
    c("someone", "<!-- choice-answered of=forged -->", "2026-11-09T00:30:00Z"),
    c("github-actions[bot]", "<!-- choice-answered of=a -->", "2026-11-09T00:00:00Z"),
    c("github-actions[bot]", "plain comment", "2026-11-09T00:10:00Z"),
  ]);
  expect(out.map((n) => [n.issue, n.choice])).toEqual([[7, "a"], [7, "b"]]);
});
