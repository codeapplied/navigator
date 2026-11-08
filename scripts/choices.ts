// Choices on an issue: a question to the job seeker that outlives the chat that
// asked it (#256, guide in docs/agents/issue-tracker.md, Asking the job seeker to
// choose). A choice is a post holding a hidden marker:
//
//   <!-- choice id=<slug> way=<A-D> rule=<rule> -->
//   <!-- choice id=<slug> way=<A|C> rule=<rule> q=Q-<issue>-<n> fp=<sha256> expires=<UTC ISO> -->   (#863)
//
// way:  A tick list · B reactions, one comment per option · C reply · D issue form
// rule: all · any · reply · count:N · each:N · "box:<label>"
//       each:N: N questions, boxes labelled "<question number> · <option>"; answered when every
//       question has exactly one box ticked (a PR review, #535)
//
// q, fp, expires: a Question's ID, the fingerprint of its post (check.ts, fp= blanked) and its end. With them a
// choice counts only while its wording matches fp, and only ticks and replies made by expires (at most 24 h after
// it was posted). A marker without them works as before; one with some but not all of them makes no choice.
//
// Every post, tick and reply is read through scripts/relay/check.ts (#863): GitHub's own record with each
// post's full edit history, accounts matched by type, login and number.
//
// A choice is answered when its rule is met; the check then posts a note holding
// <!-- choice-answered of=<slug> --> with the answers, and once every choice on
// the issue is answered it moves the issue from you-next to claude-next.
//
// Run: bun scripts/choices.ts check <issue> [--apply] [--answer <issue>]
//      bun scripts/choices.ts answer <answer-issue> [--apply]   (a D form's new issue)
//      bun scripts/choices.ts sweep [--apply]                   (B, for the timer)
// In a chat: CHOICES_GH="/home/joy/.local/bin/gh-app gh" bun scripts/choices.ts ...

import { ASKER, JOB_SEEKER as SEEKER, LIFETIME_MS, NOTE_BOT, REVIEWER, Refusal, THREAD_QUERY, fingerprint, is, readComment, whole, type Actor } from "./relay/check.ts";
import { WAITING, lifeOf, type State } from "./relay/life.ts";

export const JOB_SEEKER = "codeapplied";
// Who may post a choice marker, and who may post the answered note (#538): the job seeker and Claude's
// two bots ask; only the Choices workflow records an answer, so a chat posting as the builder bot cannot forge one.
export const MARKER_AUTHORS = [JOB_SEEKER, "codeapplied-navigator[bot]", "codeapplied-reviewer[bot]"];
export const NOTE_AUTHOR = "github-actions[bot]";
const WAYS = ["A", "B", "C", "D"] as const;
export type Way = (typeof WAYS)[number];
export type Rule =
  | { kind: "all" } | { kind: "any" } | { kind: "reply" }
  | { kind: "count"; n: number } | { kind: "each"; n: number } | { kind: "box"; label: string };

// One saved version of a post, oldest first: who saved it, the full text then, and when (GitHub's edit history).
export interface Version { editor: string | null; body: string; at?: string }
// versions: absent = never edited, so the author wrote the one version. unreadable: the history could not be read in full.
export interface History { versions?: Version[]; unreadable?: boolean }
export interface Post extends History { id: number; body: string; author: string; createdAt: string; reactors?: string[] }
export interface Question { q: string; fp: string; expires: string }
export interface Choice { id: string; way: Way; rule: Rule; post: Post; question?: Question }
export interface AnswerIssue extends History { number: number; title: string; body: string; author: string }
// ended: a Question that can no longer be answered (expired, withdrawn, superseded or refused, relay/life.ts, #864);
// it no longer keeps the issue you-next.
export interface Status { choice: Choice; given: string[]; total: number; met: boolean; answered: boolean; ended?: boolean; why?: string }

const MARKER = /<!--\s*choice\s+([^>]*?)\s*-->/;
const OPTION = /<!--\s*choice-option\s+of=([\w-]+)\s*-->/;
const ANSWERED_ANY = /<!--\s*choice-answered\s+of=/;
const ANSWERED = /<!--\s*choice-answered\s+of=([\w-]+)\s*-->/g;
// A box line, also inside a GitHub alert box ("> - [ ] ...").
const BOX = /^[\s>]*[-*] \[( |x|X)\] (.+?)\s*$/;

function attrs(s: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/(\w+)=(?:"([^"]*)"|(\S+))/g)) out[m[1]] = m[2] ?? m[3];
  return out;
}

export function parseRule(s: string | undefined): Rule | null {
  if (s === "all" || s === "any" || s === "reply") return { kind: s };
  const count = s?.match(/^count:(\d+)$/);
  if (count) return { kind: "count", n: Number(count[1]) };
  const each = s?.match(/^each:(\d+)$/);
  if (each) return { kind: "each", n: Number(each[1]) };
  const box = s?.match(/^box:(.+)$/);
  if (box) return { kind: "box", label: box[1].trim() };
  return null;
}

export function parseChoice(post: Post): Choice | null {
  const m = post.body.match(MARKER);
  if (!m || !MARKER_AUTHORS.includes(post.author)) return null;
  const a = attrs(m[1]);
  const rule = parseRule(a.rule);
  if (!a.id || !WAYS.includes(a.way as Way) || !rule) return null;
  if (a.q === undefined && a.fp === undefined && a.expires === undefined) return { id: a.id, way: a.way as Way, rule, post };
  // A Question's marker: all three fields, readable, on a tick list or a reply (#863).
  const expires = Date.parse(a.expires ?? "");
  if (!/^Q-\d+-[A-Za-z0-9]+$/.test(a.q ?? "") || !/^[0-9a-f]{64}$/.test(a.fp ?? "") || !Number.isFinite(expires) || !["A", "C"].includes(a.way)) return null;
  return { id: a.id, way: a.way as Way, rule, post, question: { q: a.q!, fp: a.fp!, expires: a.expires! } };
}

export function answeredIds(posts: Post[]): Set<string> {
  return new Set(posts.filter((p) => p.author === NOTE_AUTHOR && editedOnlyBy(p, NOTE_AUTHOR)).flatMap((p) => [...p.body.matchAll(ANSWERED)].map((m) => m[1])));
}

const plain = (s: string) => s.replace(/\*\*|`/g, "").trim();
const firstLine = (body: string) =>
  plain(body.split("\n").find((l) => l.trim() && !l.includes("<!--") && !l.startsWith(">")) ?? "");

// A box-shaped line inside a fenced code block (a review's before → after diff) is text, not a box
// GitHub lets anyone tick, so it never counts as an answer (#535 security review).
export function boxes(body: string): { label: string; ticked: boolean }[] {
  let fenced = false;
  return body.split("\n").flatMap((l) => {
    if (/^[\s>]*```/.test(l)) fenced = !fenced;
    if (fenced) return [];
    const m = l.match(BOX);
    return m ? [{ label: plain(m[2]), ticked: m[1] !== " " }] : [];
  });
}

const versionsOf = (p: { body: string; author: string } & History): Version[] => p.versions ?? [{ editor: p.author, body: p.body }];

// A post counts as someone's own words only when every saved version is theirs: the job seeker's reply or
// form (ways C and D), the workflow's answered note.
export const editedOnlyBy = (p: { body: string; author: string } & History, who: string): boolean =>
  !p.unreadable && versionsOf(p).every((v) => v.editor === who);
export const editedOnlyByJobSeeker = (p: { body: string; author: string } & History): boolean => editedOnlyBy(p, JOB_SEEKER);

// Boxes as the job seeker left them: a box reads ticked only when the job seeker made its last tick or
// untick. Judged box by box, so a bot adding the marker after the job seeker's ticks costs nothing, while a
// bot tick (or a bot tick followed by nothing) counts for nothing. History not readable: no box is ticked.
export function trustedBoxes(p: { body: string; author: string } & History): { label: string; ticked: boolean; at?: string }[] {
  const keyed = (body: string) => {
    const seen = new Map<string, number>();
    return boxes(body).map((b) => {
      const n = seen.get(b.label) ?? 0;
      seen.set(b.label, n + 1);
      return { ...b, key: `${b.label}\0${n}` };
    });
  };
  const final = keyed(p.body);
  if (p.unreadable) return final.map(({ label }) => ({ label, ticked: false }));
  const changer = new Map<string, Version>();
  let prev = new Map<string, boolean>();
  for (const v of versionsOf(p)) {
    const cur = new Map(keyed(v.body).map((b) => [b.key, b.ticked] as const));
    for (const [k, t] of cur) if (t !== (prev.get(k) ?? false)) changer.set(k, v);
    prev = cur;
  }
  return final.map((b) => {
    const by = changer.get(b.key);
    return { label: b.label, ticked: b.ticked && by?.editor === JOB_SEEKER, at: by?.at };
  });
}

// The four accounts the check trusts, by name; any other account is named so it never equals one of them
// (GraphQL drops "[bot]", so a look-alike login alone would pass).
const TRUSTED: [typeof SEEKER, string][] = [[SEEKER, JOB_SEEKER], [ASKER, "codeapplied-navigator[bot]"], [REVIEWER, "codeapplied-reviewer[bot]"], [NOTE_BOT, NOTE_AUTHOR]];
export const nameOf = (a: Actor | null | undefined): string =>
  TRUSTED.find(([who]) => is(a, who))?.[1] ?? (a ? `${a.__typename}:${a.login}:${a.databaseId}` : "none");

// One post from check.ts's reading of GitHub's record: its versions, or unreadable when check.ts refuses it
// (history cut short, deleted or out of step with the live text), so it counts nothing.
export function toPost(raw: any, id: number): Post {
  const base = { id, body: typeof raw?.body === "string" ? raw.body : "", author: nameOf(raw?.author), createdAt: String(raw?.createdAt ?? "") };
  try {
    const c = readComment(raw);
    return { ...base, versions: c.versions.map((v) => ({ editor: nameOf(v.editor), body: v.body, at: new Date(v.at).toISOString() })) };
  } catch (e) {
    if (e instanceof Refusal) return { ...base, unreadable: true };
    throw e;
  }
}
// The issue's (or PR's) own text as post 0, then its comments; the comment list not read in full refuses.
export function postsFromRecord(record: any): Post[] {
  const t = record?.data?.repository?.issue;
  if (!t) throw new Error("no issue or PR in GitHub's record");
  return [toPost(t, 0), ...whole<any>(t.comments, "the issue's comments").map((c) => toPost(c, c.databaseId))];
}

// The D form's hidden "choice" field reads "<issue>/<slug>".
export function formTarget(body: string): { issue: number; id: string } | null {
  const m = body.match(/###\s*Choice\s+(\d+)\/([\w-]+)/i);
  return m ? { issue: Number(m[1]), id: m[2] } : null;
}

export function ruleMet(rule: Rule, given: string[], total: number): boolean {
  switch (rule.kind) {
    case "all": return total > 0 && given.length >= total;
    case "any": case "reply": return given.length >= 1;
    case "count": return given.length >= rule.n;
    case "each": {
      const per = new Map<number, number>();
      for (const g of given) {
        const q = Number(g.match(/^(\d+) ·/)?.[1]);
        if (q) per.set(q, (per.get(q) ?? 0) + 1);
      }
      return Array.from({ length: rule.n }, (_, i) => per.get(i + 1) ?? 0).every((c) => c === 1);
    }
    case "box": return given.some((g) => isBox(g, rule.label));
  }
}

// "box:Done choosing" names the box "Done choosing (anything unticked counts as Out)".
const isBox = (label: string, name: string) => label.toLowerCase().startsWith(name.toLowerCase());

// A Question's post counts only while every version, its relay-used spend marks left out, keeps the fingerprint.
const USED = /\n*<!--\s*relay-used\s[^>]*-->/g;
const keepsWording = (p: Post, fp: string) => !p.unreadable && versionsOf(p).every((v) => fingerprint(v.body.replace(USED, "")) === fp);
// A Question ends at its marker's expires, and never later than 24 h after it was posted.
const deadline = (c: Choice) => Math.min(Date.parse(c.question!.expires), Date.parse(c.post.createdAt) + LIFETIME_MS);
const inTime = (c: Choice, at: string | undefined) => !c.question || (at !== undefined && Date.parse(at) <= deadline(c));

// life: a Question's state from relay/life.ts (the table every reader runs on, #864). Given, a Question is met
// only when the table says answered or spent, and ended when the table says it can no longer be answered.
// A Question's state for status(): the table's state, or "asked" when GitHub's record can't be read in full, so an
// unreadable record leaves the question open (counting nothing) and never ends it or moves the label.
export function questionState(raw: unknown, q: string, now: Date): { state: State; unreadable?: string } {
  const l = lifeOf(raw, q, now);
  return l.unreadable ? { state: "asked", unreadable: l.unreadable } : { state: l.state };
}

export function status(choice: Choice, posts: Post[], answers: AnswerIssue[], answered: Set<string>, life?: State): Status {
  let given: string[] = [];
  let total = 1;
  let why: string | undefined;
  let boxMet: boolean | undefined;
  if (choice.question && !keepsWording(choice.post, choice.question.fp)) why = `${choice.question.q}'s wording does not match its fingerprint`;
  switch (choice.way) {
    case "A": {
      // A box rule's own box ends the choice; it is not one of the answers.
      const rule = choice.rule;
      const named = (b: { label: string }) => rule.kind === "box" && isBox(b.label, rule.label);
      const all = trustedBoxes(choice.post).map((b) => ({ ...b, ticked: b.ticked && inTime(choice, b.at) }));
      total = all.filter((b) => !named(b)).length;
      given = all.filter((b) => b.ticked && !named(b)).map((b) => b.label);
      if (rule.kind === "box") boxMet = all.some((b) => b.ticked && named(b));
      break;
    }
    case "B": {
      const options = posts.filter((p) => p.body.match(OPTION)?.[1] === choice.id);
      total = options.length;
      given = options.filter((p) => p.reactors?.includes(JOB_SEEKER)).map((p) => firstLine(p.body));
      break;
    }
    case "C":
      given = posts
        .filter((p) => p.author === JOB_SEEKER && p.createdAt > choice.post.createdAt && editedOnlyByJobSeeker(p) && versionsOf(p).every((v) => inTime(choice, v.at ?? p.createdAt)))
        .map((p) => firstLine(p.body));
      break;
    case "D":
      given = answers
        .filter((a) => a.author === JOB_SEEKER && editedOnlyByJobSeeker(a) && formTarget(a.body)?.id === choice.id)
        .map((a) => `#${a.number} ${a.title}`);
      break;
  }
  if (choice.question && life !== undefined) {
    // The table decides: a spent question stays met though a later edit moved its words.
    const lived = life === "answered" || life === "spent";
    if (!lived && !WAITING.includes(life)) return { choice, given: [], total, met: false, answered: answered.has(choice.id), ended: true, why: why ?? `${choice.question.q} is ${life}` };
    if (!lived) return { choice, given: [], total, met: false, answered: answered.has(choice.id), why };
    return { choice, given: given.length ? given : ["answered by reply"], total, met: true, answered: answered.has(choice.id) };
  }
  if (why) given = [];
  const met = !why && (boxMet ?? ruleMet(choice.rule, given, total));
  return { choice, given, total, met, answered: answered.has(choice.id), why };
}

// A post that asks the job seeker with tick boxes (a Done choosing box, or a tag)
// but holds no marker: no check can read it, so it must be marked (#298).
export function unmarkedChoices(posts: Post[]): Post[] {
  return posts.filter((p) => {
    const b = boxes(p.body);
    if (!b.length || MARKER.test(p.body) || OPTION.test(p.body) || /choice-answered/.test(p.body)) return false;
    return b.some((x) => isBox(x.label, "Done choosing")) || new RegExp(`@${JOB_SEEKER}\\b`).test(p.body);
  });
}

export function ruleText(r: Rule): string {
  return r.kind === "count" ? `count:${r.n}` : r.kind === "each" ? `each:${r.n}` : r.kind === "box" ? `box:${r.label}` : r.kind;
}

export function answeredNote(s: Status): string {
  return [
    `<!-- choice-answered of=${s.choice.id} -->`,
    `✅ **${s.choice.id}** answered (way ${s.choice.way}, rule \`${ruleText(s.choice.rule)}\`):`,
    "",
    ...s.given.map((g) => `- ${g}`),
  ].join("\n");
}

// --- GitHub I/O -------------------------------------------------------------

const REPO = process.env.GITHUB_REPOSITORY ?? "codeapplied/navigator";
const [OWNER, NAME] = REPO.split("/");
const GH = (process.env.CHOICES_GH ?? "gh").split(" ");
// gh-app runs a gh api write only when it carries --write (#837); plain gh, in the workflow, takes none.
const WRITE = GH.some((w) => w.endsWith("gh-app")) ? ["--write"] : [];

function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args]);
  if (r.exitCode !== 0) throw new Error(`gh ${args.join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}
const api = (path: string) => JSON.parse(gh(["api", path]));

// GitHub's record of an issue or PR, read through check.ts's query: every post with its full edit history.
// Comments come a page at a time; the pages are joined into one record holding them all.
function record(n: number): any {
  const nodes: unknown[] = [];
  let after: string | null = null;
  for (let page = 0; page < 50; page++) {
    const args = ["api", "graphql", "-F", `owner=${OWNER}`, "-F", `name=${NAME}`, "-F", `number=${n}`, "-f", `query=${THREAD_QUERY}`];
    if (after) args.push("-f", `after=${after}`);
    const r = JSON.parse(gh(args));
    const c = r?.data?.repository?.issue?.comments;
    if (!Array.isArray(c?.nodes)) return r;
    nodes.push(...c.nodes);
    if (!c.pageInfo?.hasNextPage) {
      r.data.repository.issue.comments = { totalCount: c.totalCount, pageInfo: { hasNextPage: false, endCursor: null }, nodes };
      return r;
    }
    after = c.pageInfo.endCursor;
  }
  throw new Error(`#${n}'s comments run past 5000`);
}

const warnUnreadable = (n: number, what: string, h: History) =>
  h.unreadable && console.log(`#${n} WARNING: the edit history of ${what} could not be read in full, so it counts nothing (#538).`);

function addReactors(posts: Post[], choices: Choice[]) {
  const ids = new Set(choices.filter((c) => c.way === "B").map((c) => c.id));
  for (const p of posts) {
    const of = p.body.match(OPTION)?.[1];
    if (of && ids.has(of)) {
      p.reactors = api(`repos/${REPO}/issues/comments/${p.id}/reactions?per_page=100`).map((r: { user: { login: string } }) => r.user.login);
    }
  }
}

function loadAnswers(n: number, choices: Choice[], extra: number[]): AnswerIssue[] {
  if (!choices.some((c) => c.way === "D")) return [];
  const found: number[] = api(`search/issues?q=${encodeURIComponent(`repo:${REPO} is:issue in:body "${n}/"`)}`).items.map((a: { number: number }) => a.number);
  // Search lags behind a new issue, so the form's own issue is read directly too. Search only finds the
  // forms; each is then read, author and history, from GitHub's record.
  return [...new Set([...found, ...extra])]
    .flatMap((m) => {
      // A hit that can't be read is skipped, so one unrelated issue never stops this check.
      try {
        const r = record(m);
        const { id, ...form } = postsFromRecord(r)[0];
        return [{ ...form, number: m, title: String(r.data.repository.issue.title ?? "") }];
      } catch (e) {
        console.log(`#${n} WARNING: #${m} could not be read (${(e as Error).message}), so it answers nothing.`);
        return [];
      }
    })
    .filter((a) => formTarget(a.body)?.issue === n)
    .map((a) => {
      if (a.author === JOB_SEEKER) warnUnreadable(n, `form #${a.number}`, a);
      return a;
    });
}

export function check(n: number, apply: boolean, extra: number[] = []): Status[] {
  const raw = record(n);
  const posts = postsFromRecord(raw);
  // A marker with an id is meant as one; prose that only names "<!-- choice ... -->" is not.
  for (const p of posts.filter((p) => attrs(p.body.match(MARKER)?.[1] ?? "").id && MARKER_AUTHORS.includes(p.author) && !parseChoice(p))) {
    console.log(`#${n} WARNING: ${p.id ? `comment ${p.id}` : "the issue body"} holds a choice marker that cannot be read (a way, rule, or q, fp and expires together), so it is ignored.`);
  }
  const choices = posts.map(parseChoice).filter((c): c is Choice => {
    if (c?.question && !c.question.q.startsWith(`Q-${n}-`)) console.log(`#${n} WARNING: choice ${c.id} asks ${c.question.q}, another issue's question, so it is ignored.`);
    return c !== null && (!c.question || c.question.q.startsWith(`Q-${n}-`));
  });
  for (const p of unmarkedChoices(posts)) {
    const where = p.id ? `comment ${p.id}` : "the issue body";
    console.log(`#${n} WARNING: ${where} ("${firstLine(p.body).slice(0, 50)}") asks with tick boxes but has no choice marker, so it is never read. Add <!-- choice id=<slug> way=A rule=<rule> --> (docs/agents/issue-tracker.md, Posting one).`);
  }
  if (!choices.length) return [];
  for (const p of posts.filter((p) => MARKER.test(p.body) && !MARKER_AUTHORS.includes(p.author))) {
    console.log(`#${n} WARNING: comment ${p.id} by ${p.author} holds a choice marker, so it is ignored (#538).`);
  }
  addReactors(posts, choices);
  for (const p of posts.filter((p) => p.author === NOTE_AUTHOR && p.id && ANSWERED_ANY.test(p.body))) warnUnreadable(n, `answered note ${p.id}`, p);
  for (const c of choices.filter((c) => c.way === "A")) warnUnreadable(n, `choice ${c.id}`, c.post);
  for (const c of choices.filter((c) => c.way === "C")) {
    for (const p of posts.filter((p) => p.author === JOB_SEEKER && p.createdAt > c.post.createdAt && p.id)) warnUnreadable(n, `reply ${p.id}`, p);
  }
  const answered = answeredIds(posts);
  const answers = loadAnswers(n, choices, extra);
  const now = new Date();
  const all = choices.map((c) => {
    if (!c.question) return status(c, posts, answers, answered);
    const q = questionState(raw, c.question.q, now);
    if (q.unreadable) console.log(`#${n} WARNING: ${c.question.q}'s record could not be read (${q.unreadable}), so it stays open and counts nothing.`);
    return status(c, posts, answers, answered, q.state);
  });
  if (apply) {
    for (const s of all.filter((s) => s.met && !s.answered && !s.ended)) {
      // The REST issues endpoints take a PR's number too, where 'gh issue' refuses one: a PR review
      // is a choice (#535). -f, not a file: gh-app refuses file input.
      gh(["api", ...WRITE, "-X", "POST", `repos/${REPO}/issues/${n}/comments`, "-f", `body=${answeredNote(s)}`]);
      s.answered = true;
    }
    const labels: string[] = api(`repos/${REPO}/issues/${n}`).labels.map((l: { name: string }) => l.name);
    if (all.every((s) => s.answered || s.ended) && labels.includes("you-next")) {
      gh(["api", ...WRITE, "-X", "DELETE", `repos/${REPO}/issues/${n}/labels/you-next`]);
      gh(["api", ...WRITE, "-X", "POST", `repos/${REPO}/issues/${n}/labels`, "-f", "labels[]=claude-next"]);
      gh(["api", ...WRITE, "-X", "DELETE", `repos/${REPO}/issues/${n}/assignees`, "-f", `assignees[]=${JOB_SEEKER}`]);
    }
  }
  return all;
}

function report(n: number, all: Status[]) {
  for (const s of all) {
    const state = s.answered ? "answered" : s.ended ? "ended" : s.met ? "met" : "open";
    console.log(`#${n} ${s.choice.id} (way ${s.choice.way}, rule ${ruleText(s.choice.rule)}): ${state}, ${s.given.length}/${s.total} given${s.why ? `; ${s.why}` : ""}`);
    for (const g of s.given) console.log(`  - ${g}`);
  }
}

if (import.meta.main) {
  const [cmd, arg] = Bun.argv.slice(2);
  const apply = Bun.argv.includes("--apply");
  const flag = (name: string) => Bun.argv.slice(Bun.argv.indexOf(name) + 1)[0];
  if (cmd === "check" && arg) {
    const extra = Bun.argv.includes("--answer") ? [Number(flag("--answer"))] : [];
    report(Number(arg), check(Number(arg), apply, extra));
  } else if (cmd === "answer" && arg) {
    const t = formTarget(api(`repos/${REPO}/issues/${arg}`).body ?? "");
    if (t) report(t.issue, check(t.issue, apply, [Number(arg)]));
  } else if (cmd === "sweep") {
    const issues: { number: number }[] = api(`repos/${REPO}/issues?state=open&labels=you-next&per_page=100`);
    let open = 0;
    for (const { number } of issues) {
      // Only B keeps the timer on: it is the one way with no GitHub event.
      const all = check(number, apply).filter((s) => s.choice.way === "B");
      report(number, all);
      open += all.filter((s) => !s.answered).length;
    }
    console.log(`open=${open}`);
  } else {
    console.error("usage: bun scripts/choices.ts check <issue> [--apply] [--answer <issue>] | answer <issue> [--apply] | sweep [--apply]");
    process.exit(2);
  }
}
