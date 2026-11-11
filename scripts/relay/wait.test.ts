import { expect, test } from "bun:test";
import { openLines, questionsOf, verdict, wait, type Seen } from "./wait.ts";

// #867's live run (#864), as GitHub returned it on 2026-11-09, cut back to what GitHub held at a past moment:
// Q-867-4 was ticked 00:18:48Z, its answered note posted 00:19:01Z, spent 00:22:10Z.
const live = await Bun.file(`${import.meta.dir}/fixtures/live/867.json`).json();
const at = (iso: string) => {
  const t = Date.parse(iso);
  const r = structuredClone(live.record);
  const c = r.data.repository.issue.comments;
  c.nodes = c.nodes.filter((n: any) => Date.parse(n.createdAt) <= t).map((n: any) => {
    const edits = n.userContentEdits.nodes.filter((e: any) => Date.parse(e.editedAt) <= t);
    if (!n.userContentEdits.nodes.length) return n;
    const newest = edits.reduce((a: any, b: any) => (Date.parse(b.editedAt) > Date.parse(a.editedAt) ? b : a));
    return { ...n, body: newest.diff, lastEditedAt: newest.editedAt, editor: newest.editor, userContentEdits: { ...n.userContentEdits, totalCount: edits.length, nodes: edits } };
  });
  c.totalCount = c.nodes.length;
  return { record: r, now: new Date(t) };
};
const lineAt = (iso: string, want?: string) => {
  const { record, now } = at(iso);
  return verdict(questionsOf(record, 867, now), want);
};

test("ticked, answered note not yet posted: keeps waiting", () => {
  expect(lineAt("2026-11-09T00:18:55Z", "Q-867-4")).toBeNull();
  expect(lineAt("2026-11-09T00:18:55Z")).toBeNull();
});

test("the answered note on GitHub: answered", () => {
  expect(lineAt("2026-11-09T00:19:05Z", "Q-867-4")).toBe("answered Q-867-4");
  expect(lineAt("2026-11-09T00:19:05Z")).toBe("answered Q-867-4");
});

test("re-armed after the spend: ended, never answered again", () => {
  expect(lineAt(live.saved, "Q-867-4")).toBe("ended Q-867-4 spent");
  expect(lineAt(live.saved)).toBe("none waiting");
  expect(lineAt(live.saved, "Q-867-2")).toBe("ended Q-867-2 expired");
});

test("before the tick: waiting; another issue's or a missing question: error", () => {
  expect(lineAt("2026-11-09T00:18:00Z", "Q-867-4")).toBeNull();
  expect(lineAt("2026-11-09T00:18:00Z", "Q-867-9")).toBe("error: no question Q-867-9 on the issue");
});

test("the note is matched through the choice marker, and only github-actions' own note counts", () => {
  const { record, now } = at("2026-11-09T00:19:05Z");
  const note = record.data.repository.issue.comments.nodes.find((n: any) => n.body.includes("choice-answered"));
  note.author = { __typename: "Bot", login: "codeapplied-navigator", databaseId: 340750152 };
  expect(verdict(questionsOf(record, 867, now), "Q-867-4")).toBeNull();
});

test("an unreadable question keeps the wait going", () => {
  const seen: Seen[] = [{ q: "Q-1-1", state: "refused", noted: false, unreadable: "edit history cut" }];
  expect(verdict(seen, "Q-1-1")).toBeNull();
  expect(verdict(seen)).toBeNull();
});

test("the loop: waits, answers; 5 failed reads end in error; timeout", async () => {
  const times = ["2026-11-09T00:18:30Z", "2026-11-09T00:18:55Z", "2026-11-09T00:19:05Z"];
  let i = 0;
  const reads: string[] = [];
  const line = await wait(867, "Q-867-4", {
    read: () => at(times[i]).record,
    now: () => new Date(times[i]),
    sleep: async () => { reads.push(times[i]); i++; },
  });
  expect(line).toBe("answered Q-867-4");
  expect(reads.length).toBe(2);

  let clock = 0;
  const deps = { read: () => { throw new Error("gh down"); }, now: () => new Date(clock), sleep: async (ms: number) => { clock += ms; } };
  expect(await wait(867, "Q-867-4", deps)).toBe("error: GitHub unreadable 5 reads running: gh down");

  clock = Date.parse("2026-11-09T00:18:00Z");
  const quiet = { read: () => at("2026-11-09T00:18:00Z").record, now: () => new Date(clock), sleep: async (ms: number) => { clock += ms; } };
  expect(await wait(867, "Q-867-4", quiet, 30_000, 90_000)).toBe("timeout");
});

test("the command refuses a Q-id from another issue", () => {
  const r = Bun.spawnSync(["bun", `${import.meta.dir}/wait.ts`, "867", "Q-866-1"], { stderr: "pipe" });
  expect(r.exitCode).toBe(2);
  expect(r.stderr.toString()).toContain("usage");
});

test("a question asked on another issue is not read as this issue's", () => {
  const { record, now } = at("2026-11-09T00:19:05Z");
  expect(questionsOf(record, 866, now)).toEqual([]);
  expect(questionsOf(record, 867, now).map((s) => s.q)).toContain("Q-867-4");
});

test("a good read clears the failed reads: 4 failures, a read, 4 failures, then the answer", async () => {
  const script = [...Array(4).fill("fail"), "2026-11-09T00:18:55Z", ...Array(4).fill("fail"), "2026-11-09T00:19:05Z"];
  let i = 0;
  const deps = {
    read: () => { const s = script[i]; if (s === "fail") throw new Error("gh down"); return at(s).record; },
    now: () => new Date("2026-11-09T00:19:05Z"),
    sleep: async () => { i++; },
  };
  expect(await wait(867, "Q-867-4", deps)).toBe("answered Q-867-4");
});

// #924: --open is the gate a parent's /exit reads: asked, nudged, answered-unspent and unreadable are open; spent ones are not.
test("--open lists every Question still waiting and every unreadable one, and none that ended", () => {
  const seen: Seen[] = [
    { q: "Q-9-1", state: "asked", noted: false },
    { q: "Q-9-2", state: "nudged", noted: false },
    { q: "Q-9-3", state: "answered", noted: true },
    { q: "Q-9-4", state: "spent", noted: true },
    { q: "Q-9-5", state: "expired", noted: false },
    { q: "Q-9-6", state: "spent", noted: false, unreadable: "edit history missing" },
  ];
  expect(openLines(seen)).toEqual(["open Q-9-1 asked", "open Q-9-2 nudged", "open Q-9-3 answered", "open Q-9-6 spent"]);
  expect(openLines([])).toEqual([]);
});
