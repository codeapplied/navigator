// A Question's life (#864, parent #860 R2): every state against every event, each cell allowed, refused or
// impossible, with why. The table is data: stateOf() below replays GitHub's record of a question through it,
// useAnswer (answer.ts) acts only when its cell allows, choices.ts reads a Question choice's state from it, and
// docs/agents/issue-tracker.md shows it rendered by renderTable() (a test keeps the two the same);
// each cell's why prints with `bun scripts/relay/life.ts cells`.
//
//   allowed     the event happens and moves the question to `to`
//   refused     the event can be tried; the rule turns it down and the question stays where it is
//   impossible  the event cannot happen in this state; the test's record builder refuses to make it

import { ASKER, JOB_SEEKER, LIFETIME_MS, Refusal, is, readComment, whole, type Actor, type Comment } from "./check.ts";

export const STATES = ["asked", "nudged", "answered", "refused", "expired", "withdrawn", "superseded", "spent"] as const;
export type State = (typeof STATES)[number];
export const EVENTS = ["tick", "untick", "reply", "bot edit", "withdraw", "supersede", "end", "nudge", "act", "second chat acting", "nobody watching"] as const;
export type Event = (typeof EVENTS)[number];
export type Verdict = "allowed" | "refused" | "impossible";
export interface Cell { verdict: Verdict; to: State; why: string }

// What each state and event means, for the rendered table.
export const STATE_MEANS: Record<State, string> = {
  asked: "posted by ask.ts, no answer standing",
  nudged: "asked, and its one reminder posted (no mention)",
  answered: "one answer by the job seeker stands: a tick, or a reply naming the ID",
  refused: "something on the record means no answer can be proven any more; ask again with a new ID",
  expired: "its end (expires=, at most 24 h) passed before it was spent",
  withdrawn: "ask.ts withdrew it",
  superseded: "ask.ts replaced it with a newer question",
  spent: "acted on, once",
};
export const EVENT_MEANS: Record<Event, string> = {
  tick: "the job seeker ticks one of its boxes",
  untick: "the job seeker unticks the box they ticked",
  reply: "the job seeker posts a comment naming the ID",
  "bot edit": "anyone changes the question's words, a bot edits it other than by ask.ts's own markers, or a second post asks the same ID",
  withdraw: "`ask.ts withdraw`: the bot's withdraw marker",
  supersede: "`ask.ts supersede`: the bot's supersede marker, linking the new question",
  end: "its expires= time, or 24 h after GitHub's createdAt, whichever is earlier",
  nudge: "a reminder comment by the bot holding relay-nudge and linking the question, mentioning nobody (#865 builds what posts it)",
  act: "the build acts: useAnswer on the ticked yes box, or spend() on an answer it has read",
  "second chat acting": "another chat spends it too",
  "nobody watching": "time passes with no chat reading; the next look (build watch, build waking, what's-waiting) catches up",
};

const ok = (to: State, why: string): Cell => ({ verdict: "allowed", to, why });
const no = (stay: State, why: string): Cell => ({ verdict: "refused", to: stay, why });
const never = (stay: State, why: string): Cell => ({ verdict: "impossible", to: stay, why });

// asked and nudged differ only in the reminder.
const open = (s: "asked" | "nudged"): Record<Event, Cell> => ({
  tick: ok("answered", "the job seeker's own tick, proven by GitHub's edit history, is the answer"),
  untick: never(s, "no box is ticked"),
  reply: ok("answered", "a reply naming the ID is an answer, returned as text to read"),
  "bot edit": ok("refused", "the words moved or someone else touched the question: the answer check refuses it for good"),
  withdraw: ok("withdrawn", "the build no longer needs the answer"),
  supersede: ok("superseded", "the plan moved on; the new question carries the new words"),
  end: ok("expired", "unanswered by its end; the next look posts Stopped at and frees the claim"),
  nudge: s === "asked" ? ok("nudged", "one reminder, mentioning nobody: the first post was the one notification") : no(s, "one reminder only: a second would be noise"),
  act: no(s, "there is no answer to act on"),
  "second chat acting": no(s, "there is no answer to act on, for any chat"),
  "nobody watching": ok(s, "it waits for its end; nothing acts on it"),
});
// Over: no event moves it again. The job seeker can still tick on GitHub; it counts for nothing.
const over = (s: State, end: Cell): Record<Event, Cell> => ({
  tick: no(s, `${s}: a tick now counts for nothing`),
  untick: no(s, `${s}: an untick now changes nothing`),
  reply: no(s, `${s}: a reply now answers nothing`),
  "bot edit": no(s, `${s}: an edit now changes nothing`),
  withdraw: no(s, s === "spent" ? "already acted on: undo the action itself, not the question" : `already ${s}`),
  supersede: no(s, s === "spent" ? "already acted on: ask a new question for the next step" : `already ${s}`),
  end,
  nudge: no(s, `${s}: nothing to remind about`),
  act: no(s, s === "spent" ? "used once: a second act is a replay" : `${s}: nothing may act on it`),
  "second chat acting": no(s, s === "spent" ? "the first spend wins; GitHub's history shows the second came later" : `${s}: nothing may act on it`),
  "nobody watching": ok(s, "nothing is waiting"),
});

export const TABLE: Record<State, Record<Event, Cell>> = {
  asked: open("asked"),
  nudged: open("nudged"),
  answered: {
    tick: ok("refused", "a second box ticked: two answers, the check can't tell which stands"),
    untick: ok("asked", "the job seeker took their tick back before it was spent"),
    reply: ok("refused", "a second answer: the check can't tell which stands"),
    "bot edit": ok("refused", "the words moved or someone else touched the question: the answer check refuses it for good"),
    withdraw: ok("withdrawn", "the plan changed after the answer; the answer is set aside unused"),
    supersede: ok("superseded", "the plan changed after the answer; the new question asks again"),
    end: ok("expired", "answered but not acted on by its end: too old to act on"),
    nudge: no("answered", "a reminder only goes to an unanswered question"),
    act: ok("spent", "the first spend: the bot's edit of the question, read back as first"),
    "second chat acting": ok("spent", "another chat's spend came first; this chat's act is then a replay"),
    "nobody watching": ok("answered", "the answer waits for the build until its end"),
  },
  refused: over("refused", ok("refused", "its end passes; it was already dead")),
  expired: over("expired", never("expired", "it has already ended")),
  withdrawn: over("withdrawn", ok("withdrawn", "its end passes; nothing waits on it")),
  superseded: over("superseded", ok("superseded", "its end passes; the new question has its own")),
  spent: over("spent", ok("spent", "its end passes after it was used")),
};

export const step = (s: State, e: Event): Cell => TABLE[s][e];
// States in which a question still waits on the job seeker: what keeps an issue you-next.
export const WAITING: readonly State[] = ["asked", "nudged", "answered"];

export function renderTable(): string {
  const short = (c: Cell, from: State) => c.verdict === "allowed" ? (c.to === from ? "✅ stays" : `✅ → ${c.to}`) : c.verdict === "refused" ? "⛔" : "—";
  const head = `| state \\ event | ${EVENTS.join(" | ")} |\n|---|${EVENTS.map(() => "---").join("|")}|`;
  const rows = STATES.map((s) => `| **${s}** | ${EVENTS.map((e) => short(step(s, e), s)).join(" | ")} |`);
  return ["✅ allowed · ⛔ refused, stays · — impossible", "", head, ...rows].join("\n");
}

// Every cell with why, one row each: `bun scripts/relay/life.ts cells` (#842: printed here, no longer in the doc).
export function renderCells(): string {
  const why = STATES.flatMap((s) => EVENTS.map((e) => {
    const c = step(s, e);
    return `| ${s} | ${e} | ${c.verdict}${c.verdict === "allowed" && c.to !== s ? ` → ${c.to}` : ""} | ${c.why} |`;
  }));
  return ["| state | event | cell | why |", "|---|---|---|---|", ...why].join("\n");
}

if (import.meta.main) console.log(process.argv[2] === "cells" ? renderCells() : renderTable());

// --- Reading a question's life from GitHub's record ---------------------------------------------------------

export const withdrawnMarker = (id: string) => `<!-- relay-withdrawn id=${id} -->`;
export const supersededMarker = (id: string, by: string) => `<!-- relay-superseded id=${id} by=${by} -->`;
export const nudgeMarker = (id: string) => `<!-- relay-nudge id=${id} -->`;
const MARK = /^<!-- relay-(used|withdrawn|superseded) id=(\S+) [^>]*?-->$/;
const lf = (s: string) => s.replace(/\r\n/g, "\n");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fenceAware = (body: string, id: string) => {
  let fenced = false;
  return lf(body).split("\n").flatMap((l) => {
    if (/^[\s>]*```/.test(l)) fenced = !fenced;
    const m = fenced ? null : l.match(/^[\s>]*[-*] \[( |x|X)\] (.*)$/);
    return m && new RegExp(`^${escape(id)}(?![\\w-])`).test(m[2].trim()) ? [m[1] !== " "] : [];
  });
};
const words = (body: string) => lf(body).replace(/^([\s>]*[-*] \[)[xX](\] )/gm, "$1 $2");
const names = (text: string, id: string) => new RegExp(`(?<![\\w-])${escape(id)}(?![\\w-])`).test(text);
const CHOICE = /<!--\s*choice\s+([^>]*?)\s*-->/;

export interface Happened { event: Event; at: number; from: State; cell: Cell }
export interface Life { id: string; state: State; history: Happened[]; question?: Comment; end?: number }

// The events GitHub's record holds for one question, oldest first. Ties keep the order GitHub saved them in.
export function eventsOf(record: any, id: string, now: Date): { at: number; event: Event }[] {
  const issue = record?.data?.repository?.issue;
  if (!issue) throw new Refusal("no issue in GitHub's record");
  const comments = whole<any>(issue.comments, "the issue's comments").map(readComment);
  const askers = comments.filter((c) => !is(c.author, JOB_SEEKER) && fenceAware(c.versions[0].body, id).length > 0);
  const q = askers.find((c) => is(c.author, ASKER));
  if (!q) throw new Refusal(`no post by the builder bot asks ${id}`);
  const out: { at: number; event: Event }[] = [];
  for (const other of askers.filter((c) => c !== q)) out.push({ at: other.createdAt, event: "bot edit" });

  let spends = 0;
  for (let i = 1; i < q.versions.length; i++) {
    const [prev, v] = [q.versions[i - 1], q.versions[i]];
    const added = lf(v.body).startsWith(lf(prev.body) + "\n\n") ? lf(v.body).slice(lf(prev.body).length + 2) : null;
    const mark = added?.match(MARK);
    if (is(v.editor, ASKER) && mark && mark[2] === id) {
      out.push({ at: v.at, event: mark[1] === "used" ? (spends++ ? "second chat acting" : "act") : mark[1] === "withdrawn" ? "withdraw" : "supersede" });
    } else if (is(v.editor, JOB_SEEKER) && words(v.body) === words(prev.body)) {
      const [was, now_] = [fenceAware(prev.body, id), fenceAware(v.body, id)];
      now_.forEach((t, b) => { if (!t && was[b]) out.push({ at: v.at, event: "untick" }); });
      now_.forEach((t, b) => { if (t && !was[b]) out.push({ at: v.at, event: "tick" }); });
    } else {
      out.push({ at: v.at, event: "bot edit" });
    }
  }
  for (const c of comments) {
    if (c === q || askers.includes(c)) continue;
    const named = c.versions.some((v) => names(v.body, id));
    if (is(c.author, JOB_SEEKER) && named) {
      out.push({ at: c.createdAt, event: c.createdAt <= q.createdAt ? "bot edit" : "reply" });
      for (const v of c.versions.slice(1)) if (!is(v.editor, JOB_SEEKER)) out.push({ at: v.at, event: "bot edit" });
    } else if (is(c.author, ASKER) && c.versions.length === 1 && lf(c.body).includes(nudgeMarker(id))) {
      out.push({ at: c.createdAt, event: "nudge" });
    } else if (c.versions.some((v) => new RegExp(`relay-used\\s+id=${escape(id)}(\\s|-->)`).test(v.body))) {
      // A spend written anywhere but on the question: the answer check refuses the question for good.
      out.push({ at: c.createdAt, event: "bot edit" });
    }
  }
  const end = endOf(q);
  if (now.getTime() > end) out.push({ at: end + 1, event: "end" });
  return out.sort((a, b) => a.at - b.at);
}

const endOf = (q: Comment) => {
  const attrs = q.versions[0].body.match(CHOICE)?.[1] ?? "";
  const marked = Date.parse(attrs.match(/(?:^|\s)expires=(\S+)/)?.[1] ?? "");
  return Math.min(q.createdAt + LIFETIME_MS, Number.isFinite(marked) ? marked : Infinity);
};

// The question's state now: its events from GitHub's record run through the table from "asked". A record that
// can't be read in full, or holds no question by the bot, is refused (fail closed).
export function stateOf(record: unknown, id: string, now: Date): Life {
  const history: Happened[] = [];
  let state: State = "asked";
  for (const { event, at } of eventsOf(record, id, now)) {
    const cell = step(state, event);
    history.push({ event, at, from: state, cell });
    state = cell.to;
  }
  return { id, state, history };
}

export function lifeOf(record: unknown, id: string, now: Date): Life & { unreadable?: string } {
  try {
    return stateOf(record, id, now);
  } catch (e) {
    if (e instanceof Refusal) return { id, state: "refused", history: [], unreadable: e.message };
    throw e;
  }
}

export type { Actor };
