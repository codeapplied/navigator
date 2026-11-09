import { expect, test } from "bun:test";
import { lifeOf, STATES } from "./life.ts";
import {
  LABEL, ORPHAN_MS, decide, dismissedMarker, plan, reopenNote, reopenedMarker, run, show, slugOf, viewsOf,
  type Chat, type Deps, type Facts, type QView, type Saved,
} from "./reconcile.ts";

// #867's live run (#864), as GitHub returned it on 2026-11-09: Q-867-4 ticked 00:18:48Z, spent 00:22:10Z;
// Q-867-2 and Q-867-3 ticked after their end. Cut back to what GitHub held at a past moment, as in wait.test.ts.
const live = await Bun.file(`${import.meta.dir}/fixtures/live/867.json`).json();
const recordAt = (iso: string) => {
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
  return r;
};
const TICK = Date.parse("2026-11-09T00:18:48Z");
const bot = { __typename: "Bot", login: "codeapplied-navigator", databaseId: 340750152 };
const reviewer = { __typename: "Bot", login: "codeapplied-reviewer", databaseId: 345660606 };
const addComment = (r: any, body: string, author: any = bot, at = "2026-11-09T00:29:00Z", edited = false) => {
  const c = r.data.repository.issue.comments;
  const later = new Date(Date.parse(at) + 60_000).toISOString();
  const edits = edited ? [{ createdAt: at, editedAt: at, deletedAt: null, deletedBy: null, diff: body, editor: author }, { createdAt: later, editedAt: later, deletedAt: null, deletedBy: null, diff: body + " ", editor: author }] : [];
  c.nodes.push({ databaseId: 99_000_000 + c.nodes.length, createdAt: at, lastEditedAt: edited ? later : null, body: edited ? body + " " : body, author, editor: edited ? author : null, userContentEdits: { totalCount: edits.length, pageInfo: { hasNextPage: false, endCursor: null }, nodes: edits } });
  c.totalCount++;
};
const quiet: Facts = { issueOpen: true, chat: "ended", inProgress: false, worktree: "clean" };

// --- The asking chat has ended: the saved record, read 11 min after the tick ----------------------------------

test("fixture: the asking chat ended after the tick; 11 min on, the answer is orphaned and opened", () => {
  const now = new Date(TICK + 11 * 60_000);
  const views = viewsOf(recordAt("2026-11-09T00:20:00Z"), 867, now);
  const q4 = views.find((v) => v.q === "Q-867-4")!;
  expect(q4.state).toBe("answered");
  expect(q4.answeredAt).toBe(TICK);
  const d = decide(q4, quiet, now.getTime());
  expect(d.item?.kind).toBe("orphaned");
  expect(d.open).toEqual({ issue: 867, q: "Q-867-4", reclaim: false });
});

test("fixture: under 10 min the asking chat still has its turn; nothing opens", () => {
  const now = TICK + 5 * 60_000;
  const q4 = viewsOf(recordAt("2026-11-09T00:20:00Z"), 867, new Date(now)).find((v) => v.q === "Q-867-4")!;
  const d = decide(q4, quiet, now);
  expect(d.item?.kind).toBe("answered");
  expect(d.open).toBeUndefined();
});

test("fixture: spent is never listed; the ticks after their end are listed too late, oldest first", () => {
  const now = Date.parse(live.saved);
  const p = plan(viewsOf(live.record, 867, new Date(now)), () => quiet, now);
  expect(p.opens).toEqual([]);
  expect(p.items.map((i) => `${i.kind} ${i.q}`)).toEqual(["too late Q-867-2", "too late Q-867-3"]);
  expect(p.items[0].why).toContain("expired");
  expect([...p.labelled]).toEqual([867]);
});

// --- Markers -----------------------------------------------------------------------------------------------------

test("the reopened and dismissed markers leave every Question's life as it was", () => {
  const now = new Date(live.saved);
  const r = structuredClone(live.record);
  addComment(r, reopenNote({ issue: 867, q: "Q-867-4", reclaim: false }, TICK));
  addComment(r, `${dismissedMarker("Q-867-2")}\n\n**Dismissed** (#870): Q-867-2's late answer is off the list.`);
  for (const q of ["Q-867-1", "Q-867-2", "Q-867-3", "Q-867-4"]) {
    const [a, b] = [lifeOf(live.record, q, now), lifeOf(r, q, now)];
    expect(b.state).toBe(a.state);
    expect(b.history.map((h) => h.event)).toEqual(a.history.map((h) => h.event));
  }
});

test("a reopened marker stops a second open; a forged or edited one counts for nothing", () => {
  const now = new Date(TICK + 20 * 60_000);
  const at = (author: any, edited: boolean) => {
    const r = recordAt("2026-11-09T00:20:00Z");
    addComment(r, reopenNote({ issue: 867, q: "Q-867-4", reclaim: false }, TICK), author, "2026-11-09T00:30:00Z", edited);
    return viewsOf(r, 867, now).find((v) => v.q === "Q-867-4")!;
  };
  const real = decide(at(bot, false), quiet, now.getTime());
  expect(real.open).toBeUndefined();
  expect(real.item?.why).toContain("reopened");
  expect(decide(at(reviewer, false), quiet, now.getTime()).open).toBeDefined();
  expect(decide(at(bot, true), quiet, now.getTime()).open).toBeDefined();
});

test("dismissed drops a too-late answer from the list and the label", () => {
  const r = structuredClone(live.record);
  addComment(r, dismissedMarker("Q-867-2"));
  addComment(r, dismissedMarker("Q-867-3"));
  const now = Date.parse(live.saved);
  const p = plan(viewsOf(r, 867, new Date(now)), () => quiet, now);
  expect(p.items).toEqual([]);
  expect(p.labelled.size).toBe(0);
});

// --- The model test: every Question state × chat × board × worktree × issue × marker ------------------------------
//
// Each answer is acted on (a live chat holds it: listed for a ping), opened once, or listed with why; nothing
// answered is ever dropped, nothing opens twice, and nothing opens over a live chat, unsaved work or a closed issue.

const NOW = Date.parse("2026-11-09T12:00:00Z");
const chats: Chat[] = ["alive", "ended", "crashed"];
const answeredAts = [NOW - 2 * 60_000, NOW - 2 * ORPHAN_MS]; // fresh, old
test("model: every combination is acted on, opened once, or listed", () => {
  let cases = 0;
  for (const state of STATES) for (const answered of [false, true]) for (const fresh of answeredAts)
  for (const chat of chats) for (const inProgress of [false, true]) for (const worktree of ["none", "clean", "unsaved"] as const)
  for (const issueOpen of [true, false]) for (const reopened of [false, true]) for (const dismissed of [false, true]) {
    // answered: the job seeker gave an answer at some point (only meaningful for answered, expired and refused)
    if (answered && !["answered", "expired", "refused"].includes(state)) continue;
    if (state === "answered" && !answered) continue;
    const v: QView = {
      issue: 1, q: "Q-1-1", state, dismissed,
      ...(state === "answered" && { answeredAt: fresh }),
      ...(answered && state !== "answered" && { lateAt: fresh, why: "too late" }),
      ...(reopened && { reopenedAt: NOW - 60_000 }),
    };
    const f: Facts = { issueOpen, chat, inProgress, worktree, ...(chat === "crashed" && { crashedPane: "%9" }) };
    const d = decide(v, f, NOW);
    cases++;
    const label = JSON.stringify({ state, answered, fresh: fresh === answeredAts[0], chat, inProgress, worktree, issueOpen, reopened, dismissed });
    if (state === "answered") {
      expect(d.item, label).toBeDefined(); // never lost
      const mayOpen = fresh !== answeredAts[0] && !reopened && issueOpen && chat !== "alive" && worktree !== "unsaved";
      expect(!!d.open, label).toBe(mayOpen);
      if (d.open) {
        expect(d.open.reclaim, label).toBe(inProgress);
        expect(d.open.respawn, label).toBe(chat === "crashed" ? "%9" : undefined);
      }
    } else if (answered && !dismissed) {
      expect(d.item?.kind, label).toBe(state === "refused" ? "refused" : "too late");
      expect(d.open, label).toBeUndefined();
    } else {
      expect(d, label).toEqual({});
    }
  }
  expect(cases).toBeGreaterThan(500);
});

test("model: one fresh chat per issue per run, however many of its answers are orphaned", () => {
  const v = (q: string): QView => ({ issue: 5, q, state: "answered", answeredAt: NOW - ORPHAN_MS - 1, dismissed: false });
  const p = plan([v("Q-5-1"), v("Q-5-2")], () => quiet, NOW);
  expect(p.opens.length).toBe(1);
  expect(p.items.length).toBe(2);
});

// --- One pass against a fake world ------------------------------------------------------------------------------------

function world(over: Partial<Deps> = {}) {
  const calls: string[] = [];
  let saved: Saved | null = null;
  const now = new Date(TICK + 11 * 60_000);
  const deps: Deps = {
    candidates: () => [867],
    record: () => recordAt("2026-11-09T00:20:00Z"),
    issue: () => ({ open: true, title: "relay live test", labels: [] }),
    facts: () => ({ ...quiet, inProgress: true }),
    post: (n, b) => { calls.push(`post #${n} ${b.split("\n")[0]}`); },
    label: (n, on) => { calls.push(`label #${n} ${on}`); },
    start: (n) => { calls.push(`start #${n}`); return { ok: true, why: "#867: In progress" }; },
    release: (n) => { calls.push(`release #${n}`); },
    open: (n) => { calls.push(`open #${n}`); return { ok: true, why: "issue-867-x opened" }; },
    respawn: (p) => { calls.push(`respawn ${p}`); return { ok: true, why: "restarted" }; },
    save: (s) => { saved = s; },
    reopened: (o, how) => { calls.push(`reopened ${o.q} ${how}`); },
    now: () => now,
    log: () => {},
    ...over,
  };
  return { deps, calls, saved: () => saved };
}

test("run: the dead chat's claim released, claimed, opened, then the marker; labelled; heartbeat saved", () => {
  const w = world();
  const s = run(w.deps);
  expect(w.calls).toEqual(["release #867", "start #867", "open #867", "reopened Q-867-4 issue-867-x opened", `post #867 ${reopenedMarker("Q-867-4")}`, "label #867 true"]);
  expect(s.items.find((i) => i.q === "Q-867-4")?.why).toBe("reopened: issue-867-x opened");
  expect(w.saved()?.ranAt).toBe(new Date(TICK + 11 * 60_000).toISOString());
});

test("run: the cap of 5 refuses the claim: nothing opens, no marker, and the next run tries again", () => {
  let full = true;
  const w = world({ facts: () => quiet, start: () => (full ? { ok: false, why: "5 issues are In progress" } : { ok: true, why: "ok" }) });
  const s = run(w.deps);
  expect(w.calls.some((c) => /^(open|post)/.test(c))).toBe(false);
  const i = s.items.find((i) => i.q === "Q-867-4")!;
  expect(i.kind).toBe("listed");
  expect(i.why).toContain("5 issues are In progress");
  full = false;
  w.calls.length = 0;
  run(w.deps);
  expect(w.calls.slice(0, 2)).toEqual(["open #867", "reopened Q-867-4 issue-867-x opened"]);
});

test("run: a failed board or tmux read costs that answer one run, never the whole run", () => {
  const w = world({ facts: () => { throw new Error("gh-project items: rate limit"); }, now: () => new Date(TICK + 11 * 60_000) });
  const s = run(w.deps);
  const i = s.items.find((i) => i.q === "Q-867-4")!;
  expect(i.kind).toBe("unreadable");
  expect(i.why).toContain("rate limit");
  expect(s.items.map((i) => i.q)).toContain("Q-867-2");
  expect(w.saved()).not.toBeNull();
  expect(w.calls).toEqual(["label #867 true"]);
});

test("run: a marker that fails to post after the open is named, the open log holds it; a crashed pane is restarted", () => {
  const w = world({ post: () => { throw new Error("403"); } });
  const s = run(w.deps);
  expect(w.calls.filter((c) => /^(start|open|reopened)/.test(c))).toEqual(["start #867", "open #867", "reopened Q-867-4 issue-867-x opened"]);
  expect(s.items.find((i) => i.q === "Q-867-4")!.why).toContain("403");

  const c = world({ facts: () => ({ ...quiet, chat: "crashed", crashedPane: "%42" }) });
  run(c.deps);
  expect(c.calls).toContain("respawn %42");
  expect(c.calls.some((x) => x.startsWith("open"))).toBe(false);
});

test("run: the label comes off once nothing waits; a dry run writes nothing", () => {
  const w = world({ record: () => { const r = structuredClone(live.record); addComment(r, dismissedMarker("Q-867-2")); addComment(r, dismissedMarker("Q-867-3")); return r; }, issue: () => ({ open: true, title: "t", labels: [LABEL] }), now: () => new Date(live.saved) });
  run(w.deps);
  expect(w.calls).toEqual(["label #867 false"]);

  const d = world();
  run(d.deps, true);
  expect(d.calls).toEqual([]);
  expect(d.saved()).toBeNull();
});

test("run: an unreadable issue is an error in the heartbeat and keeps its label", () => {
  const w = world({ record: () => { throw new Error("gh down"); }, issue: () => ({ open: true, title: "t", labels: [LABEL] }) });
  const s = run(w.deps);
  expect(s.errors).toEqual(["#867: gh down"]);
  expect(w.calls).toEqual([]);
});

test("run: a chat that fails to open frees its claim; the answer stays listed", () => {
  const w = world({ facts: () => quiet, open: () => ({ ok: false, why: "tmux: no server" }) });
  const s = run(w.deps);
  expect(w.calls.filter((c) => /^(start|open|release)/.test(c))).toEqual(["start #867", "release #867"]);
  const i = s.items.find((i) => i.q === "Q-867-4")!;
  expect(i.kind).toBe("listed");
  expect(i.why).toContain("tmux: no server");
  expect(w.calls.some((c) => c.startsWith("reopened"))).toBe(false);
});

// --- What's-waiting's view ------------------------------------------------------------------------------------------

test("show: warns when the last run is over 15 min old, or there is none", () => {
  const ranAt = "2026-11-09T06:00:00Z";
  expect(show(null, new Date())[0]).toContain("no run recorded");
  expect(show({ ranAt, items: [], errors: [] }, new Date("2026-11-09T06:10:00Z"))).toEqual([]);
  const item = { issue: 867, q: "Q-867-2", kind: "too late" as const, since: Date.parse(ranAt), why: "expired" };
  expect(show({ ranAt, items: [item], errors: [] }, new Date("2026-11-09T06:10:00Z"))).toEqual([
    "Answer: too late Q-867-2 · 2026-11-09 11:30 IST · expired · https://github.com/codeapplied/navigator/issues/867 → ask again with a new ID, or dismiss: bun scripts/relay/reconcile.ts dismiss Q-867-2, on the job seeker's word",
  ]);
  expect(show({ ranAt, items: [], errors: [] }, new Date("2026-11-09T06:16:00Z"))[0]).toContain("16 min ago");
});

test("slugOf makes a branch-safe slug from a title", () => {
  expect(slugOf("Never lost: reconciler lists and reopens orphaned answers")).toBe("never-lost-reconciler");
  expect(slugOf("?!")).toBe("reopened");
});
