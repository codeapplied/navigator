import { expect, test } from "bun:test";
import { lifeOf } from "./life.ts";
import { tidiedMarker } from "./ask.ts";

// The live run on #867 (#864 decision 3), as GitHub returned it on 2026-11-09: four questions posted by ask.ts,
// three left to expire (two ticked late by the job seeker), one ticked in time and spent once by useAnswer.
const live = await Bun.file(`${import.meta.dir}/fixtures/live/867.json`).json();
const now = new Date(live.saved);
const comments: any[] = live.record.data.repository.issue.comments.nodes;
const ist = (t: number) => new Date(t + 5.5 * 3600_000).toISOString().slice(11, 16);

test("one mention per question: four questions, four mentioned events", () => {
  expect(comments.filter((c) => /<!-- choice [^>]*q=Q-867-\d/.test(c.body)).length).toBe(4);
  expect(live.timeline.filter((e: any) => e.event === "mentioned").map((e: any) => e.actor.login)).toEqual(["codeapplied", "codeapplied", "codeapplied", "codeapplied"]);
});

test("the life of each question, from GitHub's edit history", () => {
  const story = (id: string) => lifeOf(live.record, id, now).history.map((h) => `${ist(h.at)} ${h.event} ${h.cell.verdict}`);
  expect(lifeOf(live.record, "Q-867-1", now).state).toBe("expired");
  expect(story("Q-867-1")).toEqual(["22:41 end allowed"]);
  expect(lifeOf(live.record, "Q-867-2", now).state).toBe("expired");
  expect(story("Q-867-2")).toEqual(["20:52 end allowed", "02:33 tick refused"]);
  expect(lifeOf(live.record, "Q-867-3", now).state).toBe("expired");
  expect(story("Q-867-3")).toEqual(["03:35 end allowed", "05:44 tick refused"]);
  expect(lifeOf(live.record, "Q-867-4", now).state).toBe("spent");
  expect(story("Q-867-4")).toEqual(["05:48 tick allowed", "05:52 act allowed"]);
});

test("one Stopped at per expired question, mentioning nobody", () => {
  for (const id of ["Q-867-1", "Q-867-2", "Q-867-3"]) {
    const stopped = comments.filter((c) => c.body.includes(tidiedMarker(id)));
    expect(stopped.length).toBe(1);
    expect(stopped[0].body).toContain("**Stopped at**");
    expect(stopped[0].body).not.toContain("@");
  }
});
