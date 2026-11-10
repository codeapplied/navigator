import { describe, expect, test } from "bun:test";
import { usedMarker } from "./check.ts";
import { auditIssue, logUnmatched, refusedIn } from "./audit.ts";
import { Sim, ISSUE } from "./sim.ts";
import { bot, comment, edit, jobSeeker } from "./forgeries.ts";

const rows = (s: Sim) => auditIssue(structuredClone(s.record), ISSUE);

describe("the audit matches each spend to GitHub's record of the job seeker's answer", () => {
  test("a tick by the job seeker, then the build's spend: matched", async () => {
    const s = new Sim().ask();
    await s.play("tick");
    expect(await s.play("act")).toBe("acted");
    const [r] = rows(s);
    expect(rows(s)).toHaveLength(1);
    expect(r.matched).toBe(true);
    expect(r.answer?.kind).toBe("tick");
  });

  test("a reply naming the ID, read then spent: matched as a reply", async () => {
    const s = new Sim().ask();
    await s.play("reply");
    expect(await s.play("act")).toBe("acted");
    expect(rows(s)[0]).toMatchObject({ matched: true, answer: { kind: "reply" } });
  });

  test("a spend with no answer on the record: unmatched", () => {
    const s = new Sim().ask();
    const q = s.question();
    edit(q, `${q.body}\n\n${usedMarker(s.id, "x")}`, bot(), "2026-11-08T10:30:00Z");
    expect(rows(s)[0]).toMatchObject({ matched: false, reason: expect.stringContaining("no answer") });
  });

  test("a spend after the bot ticked its own box: unmatched, and the Question shows as refused", () => {
    const s = new Sim().ask();
    const q = s.question();
    edit(q, q.body.replace(`- [ ] ${s.id}:`, `- [x] ${s.id}:`), bot(), "2026-11-08T10:20:00Z");
    edit(q, `${q.body}\n\n${usedMarker(s.id, "x")}`, bot(), "2026-11-08T10:30:00Z");
    expect(rows(s)[0].matched).toBe(false);
    const f = refusedIn(structuredClone(s.record), ISSUE, new Date("2026-11-08T11:00:00Z"));
    expect(f).toHaveLength(1);
    expect(f[0]).toMatchObject({ id: s.id, event: "bot edit" });
  });

  test("a spend saved by anyone but the builder bot: unmatched", async () => {
    const s = new Sim().ask();
    await s.play("tick");
    const q = s.question();
    edit(q, `${q.body}\n\n${usedMarker(s.id, "x")}`, jobSeeker(), "2026-11-08T10:30:00Z");
    expect(rows(s)[0]).toMatchObject({ matched: false, reason: "the spend was not saved by the builder bot" });
  });

  test("a spend marker in a separate comment: unmatched", async () => {
    const s = new Sim().ask();
    await s.play("tick");
    comment(s.record, usedMarker(s.id, "x"), { author: bot(), at: "2026-11-08T10:30:00Z" });
    expect(rows(s)[0]).toMatchObject({ matched: false, reason: "the spend is not on the Question's own post" });
  });

  test("a second spend of one Question: the second is unmatched", async () => {
    const s = new Sim().ask();
    await s.play("tick");
    await s.play("act");
    const q = s.question();
    edit(q, `${q.body}\n\n${usedMarker(s.id, "y")}`, bot(), "2026-11-08T11:30:00Z");
    const r = rows(s);
    expect(r.map((x) => x.matched)).toEqual([true, false]);
    expect(r[1].reason).toBe("a second spend of the same Question");
  });

  test("a marker naming a look-alike ID is no spend of the real one (read as check.ts reads it)", async () => {
    const s = new Sim().ask();
    await s.play("tick");
    const q = s.question();
    edit(q, `${q.body}\n\n<!-- relay-used id=${s.id}-x by=y -->`, bot(), "2026-11-08T10:30:00Z");
    expect(rows(s)).toEqual([]);
  });

  test("a clean Question with no spend gives no rows and is not refused", () => {
    const s = new Sim().ask();
    expect(rows(s)).toEqual([]);
    expect(refusedIn(structuredClone(s.record), ISSUE, new Date(s.clock))).toEqual([]);
  });
});

describe("the decision log", () => {
  const log = "- 2026-11-10 12:00 IST · chat abc · acted on Q-861-1 · undo: x\n- 2026-11-01 12:00 IST · chat abc · acted on Q-9-old · undo: x\n- 2026-11-10 13:00 IST · chat abc · no question here · undo: x\n- 2026-11-10 13:30 IST · chat abc · posted Q-9-new (2 h) · undo: x\n";
  const since = Date.parse("2026-11-05T00:00:00+05:30");
  test("a Question named with no spend on GitHub is unmatched", () => expect(logUnmatched(log, since, new Set())).toEqual(["Q-861-1"]));
  test("a line that only posts a Question is no action", () => expect(logUnmatched(log, since, new Set(["Q-861-1"]))).not.toContain("Q-9-new"));
  test("a spent Question is matched; lines before the window are skipped", () => expect(logUnmatched(log, since, new Set(["Q-861-1"]))).toEqual([]));
});
