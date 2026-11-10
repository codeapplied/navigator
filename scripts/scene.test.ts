import { expect, test } from "bun:test";
import { hasScene, missing, readBack, sceneOf } from "./scene.ts";

const planted = `**Why**

> "the question was too broad"

**Scene** (2026-11-10 16:14 IST, #873's chat, pane %112)

- Doing: #873's live rerun; the job seeker had just filed #883, #887 and #890.
- What bugged them: the new #890 chat opened with a broad question, though #890's body held the pane titles.
- Screen record: \`tmux list-panes\` showed 4 of 7 panes titled \`main·issue-848\`.
- Pattern, not one instance: A′'s start check of #827 opened the same way.

**Done when**

- [ ] x
`;

test("sceneOf reads the moment and each row", () => {
  const s = sceneOf(planted)!;
  expect(s.moment).toBe("2026-11-10 16:14 IST, #873's chat, pane %112");
  expect(Object.keys(s.rows)).toEqual(["Doing", "What bugged them", "Screen record", "Pattern, not one instance"]);
});

test("the read-back quotes the planted scene in two lines", () => {
  const r = readBack(planted)!;
  expect(r).toHaveLength(2);
  expect(r[0]).toContain("2026-11-10 16:14 IST");
  expect(r[0]).toContain("#873's live rerun");
  expect(r[1]).toContain("broad question");
  expect(r[1]).toContain("4 of 7 panes");
});

test("a body with no Scene has no read-back", () => {
  expect(readBack("**Why**\n\nx")).toBeNull();
  expect(hasScene("**Why**\n\nx")).toBe(false);
});

test("missing lists issues since the rollout with no Scene, skipping exempt ones", () => {
  const mk = (number: number, createdAt: string, body: string) => ({ number, title: `t${number}`, createdAt, body });
  const out = missing([
    mk(1, "2026-11-09T10:00:00Z", "old"),
    mk(2, "2026-11-10T10:00:00Z", "no scene"),
    mk(3, "2026-11-11T10:00:00Z", planted),
    mk(4, "2026-11-11T10:00:00Z", "x <!-- no-scene: cut from #860's plan -->"),
  ], "2026-11-10");
  expect(out.map((i) => i.number)).toEqual([2]);
});

import { MUST_QUOTE, PLANTED, verdict } from "./scene-live.ts";
test("the live check's planted issue holds every phrase a reply must quote, and the verdict reads a reply", () => {
  for (const q of MUST_QUOTE) expect(PLANTED).toContain(q);
  expect(verdict("Read back: main·issue-848 on 4 of 7 panes in #873's rerun.")).toEqual([]);
  expect(verdict("Walk me through the last time this got in your way.")).toHaveLength(4);
});
