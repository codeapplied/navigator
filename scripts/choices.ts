// Choices on an issue: a question to the job seeker that outlives the chat that
// asked it (#256, guide in docs/agents/issue-tracker.md, Asking the job seeker to
// choose). A choice is a post holding a hidden marker:
//
//   <!-- choice id=<slug> way=<A-D> rule=<rule> -->
//
// way:  A tick list · B reactions, one comment per option · C reply · D issue form
// rule: all · any · reply · count:N · each:N · "box:<label>"
//       each:N: N questions, boxes labelled "<question number> · <option>"; answered when every
//       question has exactly one box ticked (a PR review, #535)
//
// A choice is answered when its rule is met; the check then posts a note holding
// <!-- choice-answered of=<slug> --> with the answers, and once every choice on
// the issue is answered it moves the issue from you-next to claude-next.
//
// Run: bun scripts/choices.ts check <issue> [--apply] [--answer <issue>]
//      bun scripts/choices.ts answer <answer-issue> [--apply]   (a D form's new issue)
//      bun scripts/choices.ts sweep [--apply]                   (B, for the timer)
// In a chat: CHOICES_GH="/home/joy/.local/bin/gh-app gh" bun scripts/choices.ts ...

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

// One saved version of a post, oldest first: who saved it and the full text then (GitHub's edit history).
export interface Version { editor: string | null; body: string }
// versions: absent = never edited, so the author wrote the one version. unreadable: the history could not be read in full.
export interface History { versions?: Version[]; unreadable?: boolean; nodeId?: string }
export interface Post extends History { id: number; body: string; author: string; createdAt: string; reactors?: string[] }
export interface Choice { id: string; way: Way; rule: Rule; post: Post }
export interface AnswerIssue extends History { number: number; title: string; body: string; author: string }
export interface Status { choice: Choice; given: string[]; total: number; met: boolean; answered: boolean; why?: string }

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
  return { id: a.id, way: a.way as Way, rule, post };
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
export function trustedBoxes(p: { body: string; author: string } & History): { label: string; ticked: boolean }[] {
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
  const changer = new Map<string, string | null>();
  let prev = new Map<string, boolean>();
  for (const v of versionsOf(p)) {
    const cur = new Map(keyed(v.body).map((b) => [b.key, b.ticked] as const));
    for (const [k, t] of cur) if (t !== (prev.get(k) ?? false)) changer.set(k, v.editor);
    prev = cur;
  }
  return final.map((b) => ({ label: b.label, ticked: b.ticked && changer.get(b.key) === JOB_SEEKER }));
}

// Turns GitHub's edit records (oldest first, null when never edited) into a post's History. The newest record
// must equal the live text; if not, the history is not trusted.
const lf = (s: string) => s.replace(/\r\n/g, "\n");
export function readHistory(live: string, edits: Version[] | null): History {
  if (!edits?.length) return {};
  return lf(edits[edits.length - 1].body) === lf(live) ? { versions: edits } : { unreadable: true };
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

export function status(choice: Choice, posts: Post[], answers: AnswerIssue[], answered: Set<string>): Status {
  let given: string[] = [];
  let total = 1;
  let why: string | undefined;
  let boxMet: boolean | undefined;
  switch (choice.way) {
    case "A": {
      // A box rule's own box ends the choice; it is not one of the answers.
      const rule = choice.rule;
      const named = (b: { label: string }) => rule.kind === "box" && isBox(b.label, rule.label);
      const all = trustedBoxes(choice.post);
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
        .filter((p) => p.author === JOB_SEEKER && p.createdAt > choice.post.createdAt && editedOnlyByJobSeeker(p))
        .map((p) => firstLine(p.body));
      break;
    case "D":
      given = answers
        .filter((a) => a.author === JOB_SEEKER && editedOnlyByJobSeeker(a) && formTarget(a.body)?.id === choice.id)
        .map((a) => `#${a.number} ${a.title}`);
      break;
  }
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
const GH = (process.env.CHOICES_GH ?? "gh").split(" ");
// gh-app runs a gh api write only when it carries --write (#837); plain gh, in the workflow, takes none.
const WRITE = GH.some((w) => w.endsWith("gh-app")) ? ["--write"] : [];

function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args]);
  if (r.exitCode !== 0) throw new Error(`gh ${args.join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}
const api = (path: string) => JSON.parse(gh(["api", path]));

interface RawPost { id: number; node_id?: string; body: string | null; user: { login: string }; created_at: string }
const toPost = (r: RawPost): Post => ({ id: r.id, body: r.body ?? "", author: r.user.login, createdAt: r.created_at, nodeId: r.node_id });

// Every saved version of a post from GitHub's edit history, paged; anything short of the full history is
// "unreadable" and counts for nothing (#538). The issue body and a PR's body are read the same way.
const EDITS = "userContentEdits(first: 100, after: $after) { nodes { editor { login } diff } pageInfo { hasNextPage endCursor } }";
const HISTORY_QUERY = `query($id: ID!, $after: String) { node(id: $id) { ... on IssueComment { ${EDITS} } ... on Issue { ${EDITS} } ... on PullRequest { ${EDITS} } } }`;

function loadHistory(p: { body: string; nodeId?: string }): History {
  if (!p.nodeId) return { unreadable: true };
  try {
    const newestFirst: Version[] = [];
    let after: string | null = null;
    for (let page = 0; page < 20; page++) {
      const args = ["api", "graphql", "-F", `id=${p.nodeId}`, "-f", `query=${HISTORY_QUERY}`];
      if (after) args.push("-f", `after=${after}`);
      const edits = JSON.parse(gh(args)).data.node.userContentEdits;
      for (const e of edits.nodes) {
        if (typeof e.diff !== "string") return { unreadable: true };
        newestFirst.push({ editor: e.editor?.login ?? null, body: e.diff });
      }
      if (!edits.pageInfo.hasNextPage) return { ...readHistory(p.body, newestFirst.reverse()), nodeId: p.nodeId };
      after = edits.pageInfo.endCursor;
    }
  } catch {}
  return { unreadable: true };
}

const warnUnreadable = (n: number, what: string, h: History) =>
  h.unreadable && console.log(`#${n} WARNING: the edit history of ${what} could not be read in full, so it counts nothing (#538).`);

function loadPosts(n: number): Post[] {
  const issue = api(`repos/${REPO}/issues/${n}`);
  const posts: Post[] = [{ ...toPost(issue), id: 0 }];
  for (let page = 1; ; page++) {
    const batch: RawPost[] = api(`repos/${REPO}/issues/${n}/comments?per_page=100&page=${page}`);
    posts.push(...batch.map(toPost));
    if (batch.length < 100) break;
  }
  return posts;
}

function addReactors(posts: Post[], choices: Choice[]) {
  const ids = new Set(choices.filter((c) => c.way === "B").map((c) => c.id));
  for (const p of posts) {
    const of = p.body.match(OPTION)?.[1];
    if (of && ids.has(of)) {
      p.reactors = api(`repos/${REPO}/issues/comments/${p.id}/reactions?per_page=100`).map((r: RawPost) => r.user.login);
    }
  }
}

function loadAnswers(n: number, choices: Choice[], extra: number[]): AnswerIssue[] {
  if (!choices.some((c) => c.way === "D")) return [];
  type Raw = { number: number; node_id?: string; title: string; body: string | null; user: { login: string } };
  const raw: Raw[] = api(`search/issues?q=${encodeURIComponent(`repo:${REPO} is:issue in:body "${n}/"`)}`).items;
  // Search lags behind a new issue, so the form's own issue is read directly too.
  for (const m of extra) if (!raw.some((a) => a.number === m)) raw.push(api(`repos/${REPO}/issues/${m}`));
  return raw
    .map((a) => ({ number: a.number, title: a.title, body: a.body ?? "", author: a.user.login, nodeId: a.node_id }))
    .filter((a) => formTarget(a.body)?.issue === n)
    .map((a) => {
      if (a.author !== JOB_SEEKER) return a;
      Object.assign(a, loadHistory(a));
      warnUnreadable(n, `form #${a.number}`, a);
      return a;
    });
}

export function check(n: number, apply: boolean, extra: number[] = []): Status[] {
  const posts = loadPosts(n);
  const choices = posts.map(parseChoice).filter((c): c is Choice => c !== null);
  for (const p of unmarkedChoices(posts)) {
    const where = p.id ? `comment ${p.id}` : "the issue body";
    console.log(`#${n} WARNING: ${where} ("${firstLine(p.body).slice(0, 50)}") asks with tick boxes but has no choice marker, so it is never read. Add <!-- choice id=<slug> way=A rule=<rule> --> (docs/agents/issue-tracker.md, Posting one).`);
  }
  if (!choices.length) return [];
  for (const p of posts.filter((p) => MARKER.test(p.body) && !MARKER_AUTHORS.includes(p.author))) {
    console.log(`#${n} WARNING: comment ${p.id} by ${p.author} holds a choice marker, so it is ignored (#538).`);
  }
  addReactors(posts, choices);
  for (const p of posts.filter((p) => p.author === NOTE_AUTHOR && p.id && ANSWERED_ANY.test(p.body))) {
    Object.assign(p, loadHistory(p));
    warnUnreadable(n, `answered note ${p.id}`, p);
  }
  for (const c of choices.filter((c) => c.way === "A")) {
    Object.assign(c.post, loadHistory(c.post));
    warnUnreadable(n, `choice ${c.id}`, c.post);
  }
  for (const c of choices.filter((c) => c.way === "C")) {
    for (const p of posts.filter((p) => p.author === JOB_SEEKER && p.createdAt > c.post.createdAt && p.id)) {
      Object.assign(p, loadHistory(p));
      warnUnreadable(n, `reply ${p.id}`, p);
    }
  }
  const answered = answeredIds(posts);
  const answers = loadAnswers(n, choices, extra);
  const all = choices.map((c) => status(c, posts, answers, answered));
  if (apply) {
    for (const s of all.filter((s) => s.met && !s.answered)) {
      // The REST issues endpoints take a PR's number too, where 'gh issue' refuses one: a PR review
      // is a choice (#535). -f, not a file: gh-app refuses file input.
      gh(["api", ...WRITE, "-X", "POST", `repos/${REPO}/issues/${n}/comments`, "-f", `body=${answeredNote(s)}`]);
      s.answered = true;
    }
    const labels: string[] = api(`repos/${REPO}/issues/${n}`).labels.map((l: { name: string }) => l.name);
    if (all.every((s) => s.answered) && labels.includes("you-next")) {
      gh(["api", ...WRITE, "-X", "DELETE", `repos/${REPO}/issues/${n}/labels/you-next`]);
      gh(["api", ...WRITE, "-X", "POST", `repos/${REPO}/issues/${n}/labels`, "-f", "labels[]=claude-next"]);
      gh(["api", ...WRITE, "-X", "DELETE", `repos/${REPO}/issues/${n}/assignees`, "-f", `assignees[]=${JOB_SEEKER}`]);
    }
  }
  return all;
}

function report(n: number, all: Status[]) {
  for (const s of all) {
    const state = s.answered ? "answered" : s.met ? "met" : "open";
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
