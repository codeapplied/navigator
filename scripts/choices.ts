// Choices on an issue: a question to the job seeker that outlives the chat that
// asked it (#256, guide in docs/agents/issue-tracker.md, Asking the job seeker to
// choose). A choice is a post holding a hidden marker:
//
//   <!-- choice id=<slug> way=<A-E> rule=<rule> -->
//
// way:  A tick list · B reactions, one comment per option · C reply · D issue form · E board field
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
const WAYS = ["A", "B", "C", "D", "E"] as const;
export type Way = (typeof WAYS)[number];
export type Rule =
  | { kind: "all" } | { kind: "any" } | { kind: "reply" }
  | { kind: "count"; n: number } | { kind: "each"; n: number } | { kind: "box"; label: string };

export interface Post { id: number; body: string; author: string; createdAt: string; reactors?: string[] }
export interface Choice { id: string; way: Way; rule: Rule; post: Post }
export interface AnswerIssue { number: number; title: string; body: string; author: string }
export interface Status { choice: Choice; given: string[]; total: number; met: boolean; answered: boolean; why?: string }

const MARKER = /<!--\s*choice\s+([^>]*?)\s*-->/;
const OPTION = /<!--\s*choice-option\s+of=([\w-]+)\s*-->/;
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
  if (!m) return null;
  const a = attrs(m[1]);
  const rule = parseRule(a.rule);
  if (!a.id || !WAYS.includes(a.way as Way) || !rule) return null;
  return { id: a.id, way: a.way as Way, rule, post };
}

export function answeredIds(posts: Post[]): Set<string> {
  return new Set(posts.flatMap((p) => [...p.body.matchAll(ANSWERED)].map((m) => m[1])));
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
      const all = boxes(choice.post.body);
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
        .filter((p) => p.author === JOB_SEEKER && p.createdAt > choice.post.createdAt)
        .map((p) => firstLine(p.body));
      break;
    case "D":
      given = answers
        .filter((a) => a.author === JOB_SEEKER && formTarget(a.body)?.id === choice.id)
        .map((a) => `#${a.number} ${a.title}`);
      break;
    case "E":
      why = "board answers are not read yet: E needs the board key in GitHub (#256)";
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

function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args]);
  if (r.exitCode !== 0) throw new Error(`gh ${args.join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}
const api = (path: string) => JSON.parse(gh(["api", path]));

interface RawPost { id: number; body: string | null; user: { login: string }; created_at: string }
const toPost = (r: RawPost): Post => ({ id: r.id, body: r.body ?? "", author: r.user.login, createdAt: r.created_at });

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
  type Raw = { number: number; title: string; body: string | null; user: { login: string } };
  const raw: Raw[] = api(`search/issues?q=${encodeURIComponent(`repo:${REPO} is:issue in:body "${n}/"`)}`).items;
  // Search lags behind a new issue, so the form's own issue is read directly too.
  for (const m of extra) if (!raw.some((a) => a.number === m)) raw.push(api(`repos/${REPO}/issues/${m}`));
  return raw
    .map((a) => ({ number: a.number, title: a.title, body: a.body ?? "", author: a.user.login }))
    .filter((a) => formTarget(a.body)?.issue === n);
}

export function check(n: number, apply: boolean, extra: number[] = []): Status[] {
  const posts = loadPosts(n);
  const choices = posts.map(parseChoice).filter((c): c is Choice => c !== null);
  for (const p of unmarkedChoices(posts)) {
    const where = p.id ? `comment ${p.id}` : "the issue body";
    console.log(`#${n} WARNING: ${where} ("${firstLine(p.body).slice(0, 50)}") asks with tick boxes but has no choice marker, so it is never read. Add <!-- choice id=<slug> way=A rule=<rule> --> (docs/agents/issue-tracker.md, Posting one).`);
  }
  if (!choices.length) return [];
  addReactors(posts, choices);
  const answered = answeredIds(posts);
  const answers = loadAnswers(n, choices, extra);
  const all = choices.map((c) => status(c, posts, answers, answered));
  if (apply) {
    for (const s of all.filter((s) => s.met && !s.answered)) {
      // The REST issues endpoints take a PR's number too, where 'gh issue' refuses one: a PR review
      // is a choice (#535). -f, not a file: gh-app refuses file input.
      gh(["api", "-X", "POST", `repos/${REPO}/issues/${n}/comments`, "-f", `body=${answeredNote(s)}`]);
      s.answered = true;
    }
    const labels: string[] = api(`repos/${REPO}/issues/${n}`).labels.map((l: { name: string }) => l.name);
    if (all.every((s) => s.answered) && labels.includes("you-next")) {
      gh(["api", "-X", "DELETE", `repos/${REPO}/issues/${n}/labels/you-next`]);
      gh(["api", "-X", "POST", `repos/${REPO}/issues/${n}/labels`, "-f", "labels[]=claude-next"]);
      gh(["api", "-X", "DELETE", `repos/${REPO}/issues/${n}/assignees`, "-f", `assignees[]=${JOB_SEEKER}`]);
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
      // Only B keeps the timer on: E can't be read yet (#256), so it would run forever.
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
