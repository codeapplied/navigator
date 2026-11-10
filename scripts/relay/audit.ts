// The audit of relayed answers (#861, parent #852): after the fact, from GitHub's record alone, every action
// a build took on a relayed answer is matched to the tick or reply by the job seeker that GitHub holds for that
// Question. Neither Claude nor the job seeker writes the evidence: it is GitHub's edit history, read through
// check.ts's own answer check, run again against the record as it stood just before each spend.
//
// "An action taken on a relayed answer" is a spend: the builder bot's relay-used edit of the Question's post,
// which answer.ts makes before any action (a build cannot act without one). The decision log (#822) is
// cross-checked too: a Question ID named there with no spend on GitHub is unmatched.
//
// A spend is matched when all hold: the editor is the builder bot, on the Question's own post, it is the
// Question's first spend, and check.ts, given the record cut one second before the spend and the fingerprint of
// the post's first version, accepts an answer by the job seeker (their tick, or their reply naming the ID).
// Otherwise it is unmatched, with the reason. A Question the life table (life.ts) holds as refused is listed
// apart with the event that killed it: a tick by the bot shows there, never as an answer.
//
//   bun scripts/relay/audit.ts [--days 14]    one row per spend, the refused Questions, the counts;
//                                             exit 1 when any spend or log entry is unmatched. Reads only.
//
// Tests: bun test scripts/relay/audit.test.ts

import { ASKER, checkAnswer, fingerprint, is, readComment, whole, type Answer, type Comment } from "./check.ts";
import { cutAt } from "./backtest.ts";
import { lifeOf } from "./life.ts";

export interface Row { issue: number; id: string; at: number; matched: boolean; answer?: Pick<Answer, "kind" | "at">; reason?: string }
export interface Refused { issue: number; id: string; event: string; at: number; why: string }

// Read the way check.ts reads a spend marker (id=(\S+)): a marker naming "Q-879-8-x" is no spend of Q-879-8.
const USED = /<!--\s*relay-used\s+id=(\S+)[^>]*-->/g;
const ids = (text: string) => [...text.matchAll(USED)].map((m) => m[1]).filter((id) => /^Q-\d+-[A-Za-z0-9]+$/.test(id));
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const asks = (body: string, id: string) => new RegExp(`^[\\s>]*[-*] \\[[ xX]\\] ${escape(id)}(?![\\w-])`, "m").test(body);
const QUESTION = /^[\s>]*[-*] \[[ xX]\] (Q-\d+-[A-Za-z0-9]+)(?![\w-])/gm;

interface Spend { id: string; at: number; editor: Comment["versions"][number]["editor"]; comment: Comment }

// Every spend marker the record holds, wherever it was written: the first version of a comment, or an edit that
// added it, with who saved it and when.
function spendsOf(comments: Comment[]): Spend[] {
  const out: Spend[] = [];
  for (const c of comments) {
    c.versions.forEach((v, i) => {
      const before = i ? ids(c.versions[i - 1].body) : [];
      const now = ids(v.body);
      for (const id of new Set(now)) {
        const added = now.filter((x) => x === id).length - before.filter((x) => x === id).length;
        for (let k = 0; k < added; k++) out.push({ id, at: v.at, editor: v.editor, comment: c });
      }
    });
  }
  return out.sort((a, b) => a.at - b.at);
}

export function auditIssue(record: any, issue: number): Row[] {
  const comments = whole<any>(record?.data?.repository?.issue?.comments, "the issue's comments").map(readComment);
  const rows: Row[] = [];
  const seen = new Set<string>();
  for (const s of spendsOf(comments)) {
    const row: Row = { issue, id: s.id, at: s.at, matched: false };
    rows.push(row);
    if (seen.has(s.id)) { row.reason = "a second spend of the same Question"; continue; }
    seen.add(s.id);
    const q = s.comment;
    if (!is(s.editor, ASKER)) { row.reason = "the spend was not saved by the builder bot"; continue; }
    if (!is(q.author, ASKER) || !asks(q.versions[0].body, s.id)) { row.reason = "the spend is not on the Question's own post"; continue; }
    const v = checkAnswer(cutAt(record, s.at - 1), { id: s.id, fingerprint: fingerprint(q.versions[0].body), now: new Date(s.at) });
    if (v.ok) { row.matched = true; row.answer = { kind: v.answer.kind, at: v.answer.at }; } else row.reason = v.reason;
  }
  return rows;
}

// The Questions on this issue that GitHub's record shows as refused, with the event that made them so.
export function refusedIn(record: any, issue: number, now: Date): Refused[] {
  const comments = whole<any>(record?.data?.repository?.issue?.comments, "the issue's comments").map(readComment);
  const out: Refused[] = [];
  const asked = new Set(comments.filter((c) => is(c.author, ASKER)).flatMap((c) => [...c.versions[0].body.matchAll(QUESTION)].map((m) => m[1])));
  for (const id of asked) {
    const life = lifeOf(record, id, now);
    if (life.state !== "refused") continue;
    const h = life.history.find((x) => x.cell.to === "refused" && x.from !== "refused");
    out.push({ issue, id, event: h?.event ?? "unreadable", at: h?.at ?? 0, why: h?.cell.why ?? life.unreadable ?? "" });
  }
  return out;
}

// Question IDs the decision log says were spent or acted on, on lines at or after `since`, that GitHub shows no spend for.
export function logUnmatched(log: string, since: number, spent: Set<string>): string[] {
  const named = new Set<string>();
  for (const l of log.split("\n")) {
    const at = /^- (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) IST · /.exec(l);
    if (!at || Date.parse(`${at[1].replace(" ", "T")}:00+05:30`) < since) continue;
    if (!/\b(spent|acted)\b/i.test(l)) continue;
    for (const m of l.matchAll(/\bQ-\d+-[A-Za-z0-9]+\b/g)) named.add(m[0]);
  }
  return [...named].filter((id) => !spent.has(id)).sort();
}

const ist = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(0, 19).replace("T", " ");

if (import.meta.main) {
  const days = Number(Bun.argv.includes("--days") ? Bun.argv[Bun.argv.indexOf("--days") + 1] : 14);
  const now = new Date();
  const since = now.getTime() - days * 86_400_000;
  const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const r = Bun.spawnSync([...GH, "api", "--paginate", "--slurp", `repos/codeapplied/navigator/issues/comments?since=${new Date(since).toISOString()}&per_page=100`], { stdout: "pipe" });
  if (r.exitCode !== 0) { console.error(`audit: GitHub could not be read: ${r.stderr.toString().trim()}`); process.exit(2); }
  const hit = (JSON.parse(r.stdout.toString()).flat() as { issue_url: string; body?: string | null }[])
    .filter((c) => /relay-used|\[[ xX]\] Q-\d+-/.test(c.body ?? ""));
  const issues = [...new Set(hit.map((c) => Number(c.issue_url.split("/").pop())))].sort((a, b) => a - b);
  const { record } = await import("./record-choices.ts");
  const rows: Row[] = [];
  const refused: Refused[] = [];
  for (const n of issues) {
    const rec = record(n);
    rows.push(...auditIssue(rec, n).filter((x) => x.at >= since));
    refused.push(...refusedIn(rec, n, now).filter((x) => x.at >= since));
  }
  for (const w of rows) {
    console.log(`#${w.issue} ${w.id} · spent ${ist(w.at)} · ${w.matched ? `matched: ${w.answer!.kind} by the job seeker at ${ist(Date.parse(w.answer!.at))}` : `UNMATCHED: ${w.reason}`}`);
  }
  for (const f of refused) console.log(`#${f.issue} ${f.id} · refused at ${ist(f.at)} by "${f.event}": ${f.why}`);
  const logPath = `${process.env.NAVIGATOR_DATA_DIR ?? "/home/joy/navigator-data"}/decision-log.md`;
  const log = await Bun.file(logPath).text().catch(() => "");
  const orphans = logUnmatched(log, since, new Set(rows.map((x) => x.id)));
  for (const id of orphans) console.log(`${id} · UNMATCHED: named in the decision log, no spend on GitHub`);
  const bad = rows.filter((x) => !x.matched).length + orphans.length;
  console.log(`last ${days} days: ${rows.length} spends, ${rows.length - rows.filter((x) => !x.matched).length} matched, ${bad} unmatched; ${refused.length} Questions refused`);
  process.exit(bad ? 1 : 0);
}
