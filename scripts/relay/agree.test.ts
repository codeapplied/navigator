import { expect, test } from "bun:test";
import { counts, loadFixtures, rows } from "./agree.ts";

const fixtures = await loadFixtures();
const all = fixtures.flatMap(rows);

test("every recorded 🟪 choice: the answer check never takes a tick the Choices check refuses", () => {
  expect(fixtures.length).toBe(20);
  expect(all.filter((r) => !r.choices && r.check)).toEqual([]);
});

test("every box the two readers read differently has a listed reason", () => {
  expect(all.filter((r) => r.difference === "unlisted")).toEqual([]);
});

// Pinned from the run of 2026-11-08 (fixtures saved that day): a change to either reader shows here.
test("the counts as recorded", () => {
  expect(counts(all)).toEqual({
    boxes: 98, "both ticked": 25, "both unticked": 60, "only the Choices check": 13, "only the answer check": 0,
    differences: { "boxes added after posting": 7, "not the builder bot": 3, "edited after posting": 3 },
  });
});
