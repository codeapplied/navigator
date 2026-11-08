// The answer check for relayed answers (#859, design on #848 issuecomment-6716978222, decisions on #852).
// A build acts on the job seeker's answer only when GitHub's own record proves they gave it. This file is
// the pure part: it takes GitHub's raw record of an issue's comments (the GraphQL answer to RECORD_QUERY,
// as returned) and says accept or refuse, with a reason. It fails closed: anything missing, unreadable or
// unexpected is a refusal. The caller that re-reads GitHub before acting is answer.ts.
//
// A question is a comment by the builder bot holding a box whose label starts with its ID, Q-<issue>-<name>:
//   - [ ] Q-859-1: merge this issue's PR
// It is answered by one of:
//   tick:  the job seeker's edit that turned that box from [ ] to [x]
//   reply: a comment by the job seeker naming the ID. The checker proves who wrote it, not what it says:
//          a reply is returned as text for the caller to read ("Q-859-1 no" is a proven answer, not a yes).
// Either one only within 24 h of the question (GitHub's createdAt), with the question's wording unchanged
// since it was posted (the fingerprint), and once: answer.ts spends a question by the bot's own edit of it,
// which the bot-edit rule then refuses; a relay-used marker anywhere on the issue refuses as well.

import { createHash } from "node:crypto";

// Matched by type, login and account number: GraphQL drops the "[bot]" suffix, so a login alone could be
// a look-alike account.
export const JOB_SEEKER = { type: "User", login: "codeapplied", databaseId: 108729460 };
export const ASKER = { type: "Bot", login: "codeapplied-navigator", databaseId: 340750152 };
// The other two accounts the Choices check trusts (#538): the reviewer bot asks, the workflow writes answered notes.
export const REVIEWER = { type: "Bot", login: "codeapplied-reviewer", databaseId: 345660606 };
export const NOTE_BOT = { type: "Bot", login: "github-actions", databaseId: 41898282 };
export const LIFETIME_MS = 24 * 60 * 60 * 1000;

const ACTOR = "__typename login ... on User { databaseId } ... on Bot { databaseId }";
export const RECORD_QUERY = `query($owner: String!, $name: String!, $number: Int!) { repository(owner: $owner, name: $name) { issue(number: $number) { number comments(first: 100) { totalCount pageInfo { hasNextPage endCursor } nodes { id databaseId url createdAt lastEditedAt body author { ${ACTOR} } editor { ${ACTOR} } userContentEdits(first: 100) { totalCount pageInfo { hasNextPage endCursor } nodes { createdAt editedAt deletedAt deletedBy { __typename login } diff editor { ${ACTOR} } } } } } } } }`;

// The same record for scripts/choices.ts (#863): an issue's or PR's own text and its comments, each with its full
// edit history, read by readComment below. A PR review is a choice too (#535), hence issueOrPullRequest; the alias
// keeps the issue at data.repository.issue, as in RECORD_QUERY. Comments come 100 a page, from $after.
const EDITS = `userContentEdits(first: 100) { totalCount pageInfo { hasNextPage endCursor } nodes { createdAt editedAt deletedAt deletedBy { __typename login } diff editor { ${ACTOR} } } }`;
const POST = `databaseId createdAt lastEditedAt body author { ${ACTOR} } editor { ${ACTOR} } ${EDITS}`;
const THREAD = `number title ${POST} comments(first: 100, after: $after) { totalCount pageInfo { hasNextPage endCursor } nodes { ${POST} } }`;
export const THREAD_QUERY = `query($owner: String!, $name: String!, $number: Int!, $after: String) { repository(owner: $owner, name: $name) { issue: issueOrPullRequest(number: $number) { __typename ... on Issue { ${THREAD} } ... on PullRequest { ${THREAD} } } } }`;

export interface Ask { id: string; fingerprint: string; now: Date; used?: Iterable<string> }
export type Answer =
  | { kind: "tick"; label: string; at: string; commentId: number }
  | { kind: "reply"; text: string; at: string; commentId: number };
export type Verdict = { ok: true; id: string; answer: Answer } | { ok: false; id: string; reason: string };

export class Refusal extends Error {}
const refuse = (why: string): never => { throw new Refusal(why); };

const lf = (s: string) => s.replace(/\r\n/g, "\n");
const ID = /^Q-(\d+)-([A-Za-z0-9]+)$/;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const names = (text: string, id: string) => new RegExp(`(?<![\\w-])${escape(id)}(?![\\w-])`).test(text);
export const usedMarker = (id: string, by = "") => `<!-- relay-used id=${id} ${by ? `by=${by} ` : ""}-->`;
const USED = /<!--\s*relay-used\s+id=(\S+)[^>]*-->/g;

// A box line, also inside a GitHub alert box ("> - [ ] ..."). Lines inside a fenced code block are text.
const BOX = /^([\s>]*[-*] \[)( |x|X)(\] )(.*)$/;
function boxLines(body: string): { line: number; ticked: boolean; label: string }[] {
  let fenced = false;
  return lf(body).split("\n").flatMap((l, line) => {
    if (/^[\s>]*```/.test(l)) fenced = !fenced;
    const m = fenced ? null : l.match(BOX);
    return m ? [{ line, ticked: m[2] !== " ", label: m[4].trim() }] : [];
  });
}
// The text with every box unticked: what the question's wording is, whatever the job seeker ticked.
function unticked(body: string): string {
  const lines = lf(body).split("\n");
  for (const b of boxLines(body)) lines[b.line] = lines[b.line].replace(BOX, "$1 $3$4");
  return lines.join("\n");
}
// The plan fingerprint: covers the question's exact words, boxes unticked. The build computes it from the
// text it posts, and again from its plan right before acting; a mismatch means the plan moved on. A choice
// marker carries the fingerprint of its own post (#863), so its fp= value is blanked before hashing.
export const fingerprint = (body: string) =>
  createHash("sha256").update(unticked(body).replace(/(<!--\s*choice\s[^>]*?\bfp=)[0-9a-f]*/g, "$1")).digest("hex");

export interface Actor { __typename?: string; login?: string; databaseId?: number }
export const is = (a: Actor | null | undefined, who: typeof JOB_SEEKER) =>
  !!a && a.__typename === who.type && a.login === who.login && a.databaseId === who.databaseId;
const actorKey = (a: Actor | null | undefined) => (a ? `${a.__typename}/${a.login}/${a.databaseId}` : "none");

const time = (s: unknown): number => {
  const t = typeof s === "string" ? Date.parse(s) : NaN;
  return Number.isFinite(t) ? t : refuse(`unreadable time ${JSON.stringify(s)}`);
};
// GitHub's lists come with a total and a next-page flag; anything short of the whole list is unreadable.
export function whole<T>(list: any, what: string): T[] {
  const nodes = list?.nodes;
  if (!Array.isArray(nodes) || list.pageInfo?.hasNextPage !== false || list.totalCount !== nodes.length) refuse(`${what} not read in full`);
  return nodes;
}

export interface Version { editor: Actor; at: number; body: string }
export interface Comment { databaseId: number; createdAt: number; author: Actor; body: string; versions: Version[] }

// Every saved version of a comment, oldest first, checked against the comment's own fields: the oldest is the
// author's post, the newest is the live text, and no edit is missing or deleted.
export function readComment(raw: any): Comment {
  const id = raw?.databaseId;
  if (!Number.isInteger(id) || typeof raw.body !== "string" || !raw.author) refuse("a comment is missing its id, text or author");
  const createdAt = time(raw.createdAt);
  const edits = whole<any>(raw.userContentEdits, `comment ${id}'s edit history`);
  if (!edits.length) {
    if (raw.lastEditedAt != null || raw.editor != null) refuse(`comment ${id} was edited but shows no edit history`);
    return { databaseId: id, createdAt, author: raw.author, body: raw.body, versions: [{ editor: raw.author, at: createdAt, body: raw.body }] };
  }
  const versions = edits.map((e): Version => {
    if (e.deletedAt != null || typeof e.diff !== "string" || !e.editor) refuse(`comment ${id} has a deleted or unreadable edit`);
    return { editor: e.editor, at: time(e.editedAt), body: e.diff };
  }).sort((a, b) => a.at - b.at);
  const [first, last] = [versions[0], versions[versions.length - 1]];
  if (first.at !== createdAt || actorKey(first.editor) !== actorKey(raw.author)) refuse(`comment ${id}'s oldest version is not its author's post`);
  if (versions.slice(1).some((v, i) => v.at === versions[i].at)) refuse(`comment ${id} has two versions saved at the same time`);
  if (lf(last.body) !== lf(raw.body)) refuse(`comment ${id}'s newest version is not its live text`);
  if (time(raw.lastEditedAt) !== last.at || actorKey(raw.editor) !== actorKey(last.editor)) refuse(`comment ${id}'s last edit does not match its history`);
  return { databaseId: id, createdAt, author: raw.author, body: raw.body, versions };
}

// A Question's choice marker (#863, posted by ask.ts, #864) may end it before its 24 h: its expires= then
// counts. A question with no q= marker has only the 24 h. A marker naming another ID, or with no readable
// end, refuses: the choice check would read that post differently.
const CHOICE = /<!--\s*choice\s+([^>]*?)\s*-->/g;
function markedEnd(body: string, id: string): number | undefined {
  const marked = [...body.matchAll(CHOICE)].map((m) => m[1]).filter((a) => /(^|\s)q=/.test(a));
  if (!marked.length) return undefined;
  if (marked.length > 1) refuse(`${id}'s post holds ${marked.length} question markers`);
  const q = marked[0].match(/(?:^|\s)q=(\S+)/)?.[1];
  if (q !== id) refuse(`${id}'s post is marked as question ${q}`);
  const t = Date.parse(marked[0].match(/(?:^|\s)expires=(\S+)/)?.[1] ?? "");
  return Number.isFinite(t) ? t : refuse(`${id}'s marker has no readable expires`);
}

const idBoxes = (body: string, id: string) => boxLines(body).filter((b) => new RegExp(`^${escape(id)}(?![\\w-])`).test(b.label));

function decide(record: any, ask: Ask): Answer {
  const id = ask.id;
  const m = typeof id === "string" ? id.match(ID) : null;
  if (!m) refuse(`"${id}" is not a question ID (Q-<issue>-<name>)`);
  const issue = record?.data?.repository?.issue;
  if (!Number.isInteger(issue?.number) || issue.number !== Number(m![1])) refuse(`${id} does not belong to this issue's record`);
  if (typeof ask.fingerprint !== "string" || !/^[0-9a-f]{64}$/.test(ask.fingerprint)) refuse("no plan fingerprint given");
  const now = ask.now instanceof Date ? ask.now.getTime() : NaN;
  if (!Number.isFinite(now)) refuse("no time given for now");
  const comments = whole<any>(issue.comments, "the issue's comments").map(readComment);

  // Used once: a marker anywhere on the issue spends the question, whoever posted it (a forged marker only refuses).
  if (comments.some((c) => c.versions.some((v) => [...v.body.matchAll(USED)].some((u) => u[1] === id)))) refuse(`${id} was already acted on`);
  if ([...(ask.used ?? [])].includes(id)) refuse(`${id} was already acted on`);

  // The question: a box labelled with the ID, in anyone's comment but the job seeker's (a quote-reply copies the
  // box; it is their reply, not a second question).
  const asked = comments.filter((c) => !is(c.author, JOB_SEEKER) && idBoxes(c.versions[0].body, id).length > 0);
  if (asked.length !== 1) refuse(asked.length ? `${asked.length} comments ask ${id}` : `no comment asks ${id}`);
  const q = asked[0];
  if (!is(q.author, ASKER)) refuse(`${id} was not asked by the builder bot`);
  if (fingerprint(q.versions[0].body) !== ask.fingerprint) refuse(`${id}'s wording does not match the plan's fingerprint`);
  if (q.versions.some((v) => unticked(v.body) !== unticked(q.versions[0].body))) refuse(`${id}'s wording changed after it was asked`);
  if (q.versions.slice(1).some((v) => !is(v.editor, JOB_SEEKER))) refuse(`${id} was edited by someone other than the job seeker`);
  if (idBoxes(q.versions[0].body, id).some((b) => b.ticked)) refuse(`${id} was posted already ticked`);
  const ends = markedEnd(q.versions[0].body, id);
  const deadline = Math.min(q.createdAt + LIFETIME_MS, ends ?? Infinity);
  if (now > deadline) refuse(ends !== undefined && ends < q.createdAt + LIFETIME_MS ? `${id} expired at its marker's end` : `${id} expired 24 h after it was asked`);
  if (now < q.createdAt) refuse("now is before the question was asked");

  const answers: Answer[] = [];
  // tick: the version where the box last turned ticked, every later version keeping it ticked.
  const final = idBoxes(q.body, id).map((b, i) => ({ ...b, i })).filter((b) => b.ticked);
  if (final.length > 1) refuse(`${final.length} of ${id}'s boxes are ticked`);
  if (final.length === 1) {
    const i = final[0].i;
    let since = q.versions.length - 1;
    while (since > 0 && idBoxes(q.versions[since - 1].body, id)[i]?.ticked) since--;
    const at = q.versions[since].at;
    if (at < q.createdAt || at > deadline) refuse(`${id}'s box was ticked outside its 24 h`);
    answers.push({ kind: "tick", label: final[0].label, at: new Date(at).toISOString(), commentId: q.databaseId });
  }
  // reply: every comment by the job seeker that names the ID, in any version, must be wholly theirs and in time.
  for (const c of comments.filter((c) => c !== q && is(c.author, JOB_SEEKER) && c.versions.some((v) => names(v.body, id)))) {
    if (c.versions.some((v) => !is(v.editor, JOB_SEEKER))) refuse(`a reply naming ${id} was edited by someone other than the job seeker`);
    if (c.createdAt <= q.createdAt || c.versions.some((v) => v.at > deadline)) refuse(`a reply naming ${id} was written outside its 24 h`);
    if (names(c.body, id)) answers.push({ kind: "reply", text: c.body, at: new Date(c.versions[c.versions.length - 1].at).toISOString(), commentId: c.databaseId });
  }
  if (answers.length !== 1) refuse(answers.length ? `${answers.length} answers to ${id}; ask again so one stands` : `${id} has no answer from the job seeker`);
  return answers[0];
}

export function checkAnswer(record: unknown, ask: Ask): Verdict {
  const id = String(ask?.id);
  try {
    return { ok: true, id, answer: decide(record, ask) };
  } catch (e) {
    return { ok: false, id, reason: e instanceof Refusal ? e.message : `unreadable record (${(e as Error).message})` };
  }
}
