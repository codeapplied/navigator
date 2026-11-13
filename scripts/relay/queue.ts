// The parent's queue (#898, parent #895): one list of what needs the job seeker across the parent chat's whole
// family, oldest first, so they answer in the one chat they asked and nowhere else. Children never ask in their
// own pane: a child posts its question with ask.ts on its own issue (the record, its fingerprint and its day)
// and sends its parent a ping; the parent reads this queue, asks the job seeker in its own chat (after
// `authority.ts register <Q-id>`), and relays their signed words down (docs/agents/issue-tracker.md, Relaying
// down). Questions a parent may settle itself never reach the queue: ask.ts refuses to post the Alone and
// Act-then-tell kinds, so the child sends those up as a plain message and the parent answers as `parent`.
//
// The family is the parent issue and its open sub-issue tree (next-issue.ts's family), so a grandchild's question
// is in it. A Question waits on the job seeker while its life (life.ts) is asked or nudged; an answered one is
// the asking chat's turn, and shows as such so the parent can ping it.
//
//   bun scripts/relay/queue.ts <parent issue>     reads GitHub only; prints the queue, exit 0
// Tests: bun test scripts/relay/queue.test.ts

import { github as answerGitHub } from "./answer.ts";
import { questionsOn } from "./ask.ts";
import { ASKER, is, readComment, whole } from "./check.ts";
import { lifeOf } from "./life.ts";
import { family } from "../vm/next-issue.ts";

export interface Row { issue: number; id: string; state: string; askedAt: number; expires: number; action: string; options: string[]; url: string }

// Every Question on one issue's record still waiting on the job seeker, or answered and not yet spent.
export function rowsOf(issue: number, record: any, now: Date): Row[] {
  const comments = whole<any>(record?.data?.repository?.issue?.comments, "the issue's comments").map(readComment);
  const out: Row[] = [];
  for (const id of questionsOn(record, issue)) {
    const state = lifeOf(record, id, now).state;
    if (!["asked", "nudged", "answered"].includes(state)) continue;
    const c = comments.find((c) => is(c.author, ASKER) && c.versions[0].body.includes(`q=${id} `));
    if (!c) continue;
    const first = c.versions[0].body;
    const action = first.match(new RegExp(`^> (?:@\\S+ )?${id}:? (.*)$`, "m"))?.[1]
      ?? first.match(new RegExp(`^> ${id} replaces .*?which is withdrawn: (.*)$`, "m"))?.[1] ?? "";
    const options = [...first.matchAll(new RegExp(`^- \\[[ x]\\] ${id}: (.*)$`, "gm"))].map((m) => m[1]);
    const expires = Date.parse(first.match(/\bexpires=(\S+) -->/)?.[1] ?? "");
    out.push({ issue, id, state, askedAt: c.createdAt, expires, action, options, url: `https://github.com/codeapplied/navigator/issues/${issue}#issuecomment-${c.databaseId}` });
  }
  return out;
}

export function queue(records: { issue: number; record: any }[], now: Date): Row[] {
  return records.flatMap((r) => rowsOf(r.issue, r.record, now)).sort((a, b) => a.askedAt - b.askedAt);
}

const ist = (ms: number) => new Date(ms + 5.5 * 3600_000).toISOString().slice(5, 16).replace("T", " ");

export function render(rows: Row[], now: Date): string[] {
  const needs = rows.filter((r) => r.state !== "answered");
  const out = [needs.length ? `${needs.length} need the job seeker, oldest first:` : "Nothing needs the job seeker."];
  for (const r of needs)
    out.push(`- ${r.id} (#${r.issue}, asked ${ist(r.askedAt)} IST, ${Math.max(0, Math.round((now.getTime() - r.askedAt) / 60_000))} min ago, ends ${ist(r.expires)} IST): ${r.action} · options: ${r.options.join(" / ")} · ${r.url}`);
  const answered = rows.filter((r) => r.state === "answered");
  if (answered.length) out.push("", "Answered on GitHub, the asking chat's turn (ping it with the link):", ...answered.map((r) => `- ${r.id} (#${r.issue}) ${r.url}`));
  return out;
}

if (import.meta.main) {
  const parent = Number(process.argv[2]);
  if (!Number.isInteger(parent) || parent <= 0) {
    console.error("usage: bun scripts/relay/queue.ts <parent issue>");
    process.exit(2);
  }
  const issues = [parent, ...family(parent).filter((n) => n.open).map((n) => n.number)];
  const now = new Date();
  const records = issues.flatMap((issue) => {
    try { return [{ issue, record: answerGitHub.read(issue) }]; }
    catch (e) { console.error(`#${issue}: GitHub could not be read: ${(e as Error).message}`); return []; }
  });
  for (const l of render(queue(records, now), now)) console.log(l);
}
