import { describe, expect, test } from "bun:test";
import { queue, render } from "./queue.ts";
import { ISSUE, Sim } from "./sim.ts";

const at = (s: Sim) => new Date(s.clock);

describe("the parent's queue", () => {
  test("a waiting question shows with its words, options, end and link", () => {
    const s = new Sim().ask();
    const rows = queue([{ issue: ISSUE, record: s.record }], at(s));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ issue: ISSUE, id: s.id, state: "asked", action: "merge the test PR", options: ["yes, merge the test PR", "no"] });
    expect(rows[0].url).toMatch(new RegExp(`/issues/${ISSUE}#issuecomment-\\d+$`));
    expect(render(rows, at(s))[0]).toBe("1 need the job seeker, oldest first:");
  });

  test("oldest first across the family's issues", () => {
    const older = new Sim().ask();
    const newer = new Sim();
    newer.clock = older.clock + 5 * 60_000;
    newer.ask();
    // two records standing for two issues of the family, the newer one read first
    const rows = queue([{ issue: ISSUE, record: newer.record }, { issue: ISSUE, record: older.record }], new Date(newer.clock));
    expect(rows).toHaveLength(2);
    expect(rows[0].askedAt).toBeLessThan(rows[1].askedAt);
  });

  test("a ticked question is the asking chat's turn, not the job seeker's", async () => {
    const s = new Sim().ask();
    await s.play("tick");
    const rows = queue([{ issue: ISSUE, record: s.record }], at(s));
    expect(rows[0].state).toBe("answered");
    const text = render(rows, at(s));
    expect(text[0]).toBe("Nothing needs the job seeker.");
    expect(text.join("\n")).toContain("the asking chat's turn");
  });

  test("withdrawn, expired and spent questions leave the queue", async () => {
    for (const e of ["withdraw", "end"] as const) {
      const s = new Sim().ask();
      await s.play(e);
      expect(queue([{ issue: ISSUE, record: s.record }], at(s))).toEqual([]);
    }
    const s = new Sim().ask();
    await s.play("tick");
    await s.play("act");
    expect(queue([{ issue: ISSUE, record: s.record }], at(s))).toEqual([]);
  });
});
