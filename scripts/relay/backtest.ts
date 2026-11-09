// The backtest (#871, parent #865): every answered note the Choices Action posted on GitHub in a window, replayed
// through reconcile.ts by Question ID against the record as GitHub held it at each moment. Reported apart from
// the new timings: 15 of the 16 notes from 15 Oct to 9 Nov predate #864 (no Question ID) and #869.
//
//   bun scripts/relay/backtest.ts [--since ISO] [--until ISO]   one row per note, then the counts
//
// Per note: the Question ID its choice marker names (none: before #864), when the job seeker ticked, when the
// note posted, when the answer was spent, and what the reconciler would have done 11 min after the tick with the
// asking chat ended: nothing (already spent), or open a fresh chat. Reads only.
//
// Tests: bun test scripts/relay/backtest.test.ts

import { decide, viewsOf, type Facts, type Item } from "./reconcile.ts";
import { lifeOf } from "./life.ts";

// GitHub's record as it stood at time t: later comments gone, each comment back to its newest edit by t.
export function cutAt(record: any, t: number): any {
  const r = structuredClone(record);
  const c = r.data.repository.issue.comments;
  c.nodes = c.nodes
    .filter((n: any) => Date.parse(n.createdAt) <= t)
    .map((n: any) => {
      if (!n.userContentEdits.nodes.length) return n;
      const edits = n.userContentEdits.nodes.filter((e: any) => Date.parse(e.editedAt) <= t);
      const newest = edits.reduce((a: any, b: any) => (Date.parse(b.editedAt) > Date.parse(a.editedAt) ? b : a));
      return { ...n, body: newest.diff, lastEditedAt: newest.editedAt, editor: newest.editor, userContentEdits: { ...n.userContentEdits, totalCount: edits.length, nodes: edits } };
    });
  c.totalCount = c.nodes.length;
  return r;
}

export interface Note { issue: number; choice: string; noteAt: number }
export interface Row {
  issue: number;
  choice: string;
  q?: string;            // none: the choice has no Question ID, so the reconciler cannot see it
  tickAt?: number;
  noteAt: number;
  spentAt?: number;
  at11?: "spent before 10 min" | "open a fresh chat" | "listed" | "not seen" | Item["kind"];
}

const ASKING_ENDED: Facts = { issueOpen: true, chat: "ended", inProgress: false, worktree: "clean" };
const CHOICE = /<!--\s*choice\s+([^>]*?)\s*-->/g;

// The Question ID each choice id names, from the choice markers on the record.
function qOf(record: any, choice: string): string | undefined {
  const issue = record.data.repository.issue;
  for (const t of [issue.body ?? "", ...issue.comments.nodes.map((c: any) => c.body ?? "")]) {
    for (const m of String(t).matchAll(CHOICE)) {
      if (m[1].match(/(?:^|\s)id=(\S+)/)?.[1] === choice) return m[1].match(/(?:^|\s)q=(\S+)/)?.[1];
    }
  }
  return undefined;
}

export function replay(note: Note, record: any): Row {
  const q = qOf(record, note.choice);
  const row: Row = { issue: note.issue, choice: note.choice, noteAt: note.noteAt, ...(q && { q }) };
  if (!q) return row;
  const life = lifeOf(record, q, new Date());
  row.tickAt = life.history.find((h) => h.event === "tick")?.at;
  row.spentAt = life.history.find((h) => h.event === "act")?.at;
  if (row.tickAt === undefined) return row;
  const t = row.tickAt + 11 * 60_000;
  const v = viewsOf(cutAt(record, t), note.issue, new Date(t)).find((x) => x.q === q);
  if (!v) { row.at11 = "not seen"; return row; }
  const d = decide(v, ASKING_ENDED, t);
  row.at11 = d.open ? "open a fresh chat" : !d.item ? "spent before 10 min" : d.item.kind;
  return row;
}

// The answered notes the Choices Action posted: its comments holding the note marker, with the choice id it names.
export function notesIn(comments: { issue_url: string; body?: string | null; created_at: string; user?: { login: string } }[]): Note[] {
  const out: Note[] = [];
  for (const c of comments) {
    if (c.user?.login !== "github-actions[bot]") continue;
    const m = (c.body ?? "").match(/<!--\s*choice-answered\s+of=([\w-]+)\s*-->/);
    if (m) out.push({ issue: Number(String(c.issue_url).split("/").pop()), choice: m[1], noteAt: Date.parse(c.created_at) });
  }
  return out.sort((a, b) => a.noteAt - b.noteAt);
}

const ist = (ms?: number) => (ms === undefined ? "-" : new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 19).replace("T", " "));

if (import.meta.main) {
  const arg = (k: string, d: string) => (Bun.argv.includes(k) ? Bun.argv[Bun.argv.indexOf(k) + 1] : d);
  const since = arg("--since", "2026-10-15T00:00:00Z");
  const until = Date.parse(arg("--until", "2026-11-09T00:19:30Z"));
  const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const r = Bun.spawnSync([...GH, "api", "--paginate", "--slurp", `repos/codeapplied/navigator/issues/comments?since=${since}&per_page=100`], { stdout: "pipe" });
  const notes = notesIn(JSON.parse(r.stdout.toString()).flat()).filter((n) => n.noteAt <= until);
  const { record } = await import("./record-choices.ts");
  const cache = new Map<number, any>();
  const rows = notes.map((n) => {
    if (!cache.has(n.issue)) cache.set(n.issue, record(n.issue));
    return replay(n, cache.get(n.issue));
  });
  for (const w of rows) {
    console.log(`#${w.issue} ${w.choice} · ${w.q ?? "no Question ID (before #864)"} · tick ${ist(w.tickAt)} · note ${ist(w.noteAt)} · spent ${ist(w.spentAt)} · at tick+11 min with the chat ended: ${w.at11 ?? "out of the reconciler's reach"}`);
  }
  const withQ = rows.filter((w) => w.q);
  console.log(`${rows.length} answered notes; ${withQ.length} with a Question ID; ${rows.length - withQ.length} before #864 (IST)`);
}
