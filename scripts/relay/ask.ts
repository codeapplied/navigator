// The question tool (#864, parent #860): a build chat asks the job seeker through this one tool, on its own
// issue, as a 🟪 choice in #863's format, and acts later only through answer.ts's useAnswer. It refuses what
// docs/agents/decision-rights.md says the job seeker needn't see (Alone, Act then tell), a missing or unknown
// kind, and any password, payment or delete (#860 Q6: those are typed in the pane that needs them). A question's
// life is life.ts's table; withdraw, supersede and the expiry tidy-up are commands here.
//
// Run: bun scripts/relay/ask.ts post <issue> --kind <kind> --action "<plain words>" [--option "<words>"]... [--minutes N]
//      bun scripts/relay/ask.ts look <issue>
//      bun scripts/relay/ask.ts withdraw <issue> <Q-id>
//      bun scripts/relay/ask.ts supersede <issue> <Q-id> --kind <kind> --action "<plain words>" [--option ...] [--minutes N]
//      bun scripts/relay/ask.ts tidy <issue>
//      bun scripts/relay/ask.ts unarmed <issue>     the waiting Questions with no wait.ts running (the Stop check, #881)
// Exit 0 done, 1 refused, 2 usage.

import { ASKER, JOB_SEEKER, LIFETIME_MS, Refusal, fingerprint, is, readComment, whole } from "./check.ts";
import { github as answerGitHub } from "./answer.ts";
import { WAITING, lifeOf, step, supersededMarker, withdrawnMarker, type State } from "./life.ts";
import { isArmed, waitCommand } from "./armed.ts";

// Every kind a question may be, by its row in docs/agents/decision-rights.md (a test keeps each row's words
// there). Only Waits rows a tick can answer may be asked.
export const KINDS: Record<string, { row: string; right: "Alone" | "Act then tell" | "Waits"; ask: boolean; why?: string }> = {
  reversal: { row: "Any call that reverses an earlier decision", right: "Waits", ask: true },
  bot: { row: "adds a bot, a cost or an install", right: "Waits", ask: true },
  cost: { row: "adds a bot, a cost or an install", right: "Waits", ask: true },
  install: { row: "An install", right: "Waits", ask: true },
  pick: { row: "Lettered picks", right: "Waits", ask: true },
  round: { row: "question rounds on what the job seeker gets, pays or risks", right: "Waits", ask: true },
  portfolio: { row: "A write to the Portfolio or a Read-back", right: "Waits", ask: true },
  send: { row: "Submit or Send", right: "Waits", ask: true },
  change: { row: "Everything not listed below keeps its old rule", right: "Waits", ask: true },
  how: { row: "How-questions", right: "Alone", ask: false, why: "a how-question is Claude's to decide: name the pick in one line" },
  start: { row: "A start check with no open question left", right: "Alone", ask: false, why: "a start with no open question is Claude's go: say \"starting now, say stop to halt\"" },
  merge: { row: "Merging Claude's own reviewed PR", right: "Alone", ask: false, why: "merging Claude's own reviewed PR is Claude's call" },
  housekeeping: { row: "GitHub housekeeping", right: "Act then tell", ask: false, why: "GitHub housekeeping is done, then told: `Did: <what> · undo: <how>`" },
  step: { row: "A step only the job seeker can do", right: "Waits", ask: false, why: "a step only the job seeker can do is not answered by a tick: name it in chat" },
  delete: { row: "A deletion the plan didn't list", right: "Waits", ask: false, why: "a delete is asked in the pane that does it, never by a tick (#860 Q6)" },
  secret: { row: "A secret", right: "Waits", ask: false, why: "a password or secret is typed in the pane that needs it, never on GitHub (#860 Q6)" },
  payment: { row: "A payment", right: "Waits", ask: false, why: "a payment is made in the pane that needs it, never by a tick (#860 Q6)" },
};

// Words that make a question a password, payment or delete whatever its kind says. Fails closed: a word that
// only looks like one ("remove the label") is stopped too, and the build says it in chat instead.
export const STOP_WORDS: { what: "password" | "payment" | "delete"; re: RegExp }[] = [
  { what: "password", re: /\b(pass(word|phrase|code)s?|PINs?|OTPs?|2FA|one[- ]time code|secrets?|api[- ]?keys?|tokens?|credentials?|log ?in details)\b/i },
  { what: "payment", re: /\b(pay|pays|paid|paying|payments?|purchase\w*|buy\w*|subscri(be|bes|bed|ption)\w*|charge[ds]?|invoices?|billing|checkout|refunds?)\b|[₹$€£]\s?\d|\b(INR|USD|EUR|GBP|Rs\.?)\s?\d/i },
  { what: "delete", re: /\b(delet\w*|remov\w*|trash\w*|eras\w*|wip(e|es|ed|ing)|purg\w*|destroy\w*|uninstall\w*|drop (table|database|branch)|rm -\w+|force[- ]push\w*|reset --hard)\b/i },
];

// The action and option words: one plain line a phone shows exactly as GitHub stores it. Each ban is an
// asking-side attack (ATTACKS below): text the job seeker would read one way while GitHub holds another.
const PLAIN = /^[\x20-\x7E]+$/;
export function textProblem(s: string, what: string): string | null {
  if (typeof s !== "string" || !s.trim()) return `no ${what} given`;
  if (s.length > 200) return `the ${what} is over 200 characters: say it shorter`;
  if (/[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/.test(s)) return `the ${what} holds hidden or direction-changing characters`;
  if (!PLAIN.test(s)) return `the ${what} holds characters outside plain ASCII (a look-alike letter, a line break or a tab)`;
  if (/[<>`*_\[\]|\\~&]/.test(s)) return `the ${what} holds markup (< > \` * _ [ ] | \\ ~ &), which GitHub would show differently from its text`;
  if (/@/.test(s)) return `the ${what} mentions someone: only the post's own @${JOB_SEEKER.login} may, once`;
  if (/\bQ-\d+-\w+/i.test(s)) return `the ${what} names a question ID: only the post's own ID may appear`;
  if (/^\s*[-+]\s|^\s*\d+[.)]\s|^\s*#/.test(s)) return `the ${what} starts like a list or heading`;
  return null;
}

export interface Ask { kind?: string; action?: string; options?: string[]; minutes?: number }

// Why the question may not be asked, or null when it may.
export function refuseRule(a: Ask): string | null {
  if (!a.kind) return "no kind given: one of " + Object.keys(KINDS).filter((k) => KINDS[k].ask).join(", ");
  const k = KINDS[a.kind];
  if (!k) return `unknown kind "${a.kind}": one of ${Object.keys(KINDS).filter((k) => KINDS[k].ask).join(", ")}`;
  if (!k.ask) return `${a.kind} (${k.right}): ${k.why}`;
  const texts = [["action", a.action ?? ""], ...(a.options ?? []).map((o, i) => [`option ${i + 1}`, o])];
  for (const [what, s] of texts) {
    const p = textProblem(s, what);
    if (p) return p;
    for (const w of STOP_WORDS) if (w.re.test(s)) return `the ${what} reads as a ${w.what} ("${s.match(w.re)![0]}"): ${KINDS[w.what === "password" ? "secret" : w.what].why}`;
  }
  const opts = a.options ?? [];
  if (opts.length === 1) return "one option is no choice: give two or more, or none for yes and no";
  if (new Set(opts.map((o) => o.toLowerCase())).size !== opts.length) return "two options read the same";
  if (a.minutes !== undefined && !(Number.isInteger(a.minutes) && a.minutes >= 5 && a.minutes <= 24 * 60)) return "--minutes must be a whole number from 5 to 1440 (24 h)";
  return null;
}

const IST = 5.5 * 3_600_000;
const ist = (t: number) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ") + " IST";
export const optionsOf = (a: Ask) => (a.options?.length ? a.options : ["yes, " + a.action, "no"]);

// The post, in #863's format: marker first (fp= blank while hashing), one 🟪 box with one mention, then one box
// per answer, each label starting with the ID. A superseding question links the old one and mentions nobody.
export function compose(issue: number, n: number, a: Ask, now: number, replaces?: { id: string; url: string }): { id: string; body: string; fp: string; expires: string } {
  const id = `Q-${issue}-${n}`;
  const expires = new Date(now + (a.minutes ?? 24 * 60) * 60_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const lead = replaces ? `${id} replaces [${replaces.id}](${replaces.url}), which is withdrawn:` : `@${JOB_SEEKER.login} ${id}:`;
  const body = (fp: string) => [
    `<!-- choice id=${id.toLowerCase()} way=A rule=any q=${id} fp=${fp} expires=${expires} -->`,
    "> [!IMPORTANT]",
    `> ${lead} ${a.action}`,
    `> Tick one box by ${ist(Date.parse(expires))}. After that it expires and the build asks again.`,
    "",
    ...optionsOf(a).map((o) => `- [ ] ${id}: ${o}`),
  ].join("\n");
  const fp = fingerprint(body(""));
  return { id, body: body(fp), fp, expires };
}

// --- GitHub I/O --------------------------------------------------------------------------------------------

const OWNER = "codeapplied";
const NAME = "navigator";
const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args]);
  if (r.exitCode !== 0) throw new Error(`gh ${args[0]} ${args[1] ?? ""}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}

export interface Deps {
  read: (issue: number) => any;
  post: (issue: number, body: string) => { databaseId: number; url: string };
  edit: (commentId: number, body: string) => void;
  label: (issue: number) => void;      // set you-next
  relabel: (issue: number) => void;    // let the Choices check move the label once nothing waits
  release: (issue: number) => void;    // free the board claim
  testOf: (issue: number) => number | null; // the issue a test issue was opened for
  ownIssue: () => number | null;
  armed: (q: string) => boolean;       // a wait.ts for the question is running (#880)
  now: () => Date;
}

const ownFromPath = (): number | null => {
  const m = process.cwd().match(/\/worktrees\/issue-(\d+)-/);
  if (m) return Number(m[1]);
  const b = Bun.spawnSync(["git", "branch", "--show-current"]).stdout.toString().match(/^issue-(\d+)-/);
  return b ? Number(b[1]) : null;
};

export const github: Deps = {
  read: answerGitHub.read,
  post: (issue, body) => {
    const r = JSON.parse(gh(["api", "--write", "-X", "POST", `repos/${OWNER}/${NAME}/issues/${issue}/comments`, "-f", `body=${body}`]));
    return { databaseId: r.id, url: r.html_url };
  },
  edit: answerGitHub.edit,
  label: (issue) => { gh(["api", "--write", "-X", "POST", `repos/${OWNER}/${NAME}/issues/${issue}/labels`, "-f", "labels[]=you-next"]); },
  relabel: (issue) => {
    const r = Bun.spawnSync(["bun", `${import.meta.dir}/../choices.ts`, "check", String(issue), "--apply"], { env: { ...process.env, CHOICES_GH: GH.join(" ") } });
    if (r.exitCode !== 0) throw new Error(`choices check: ${r.stderr.toString().trim()}`);
  },
  release: (issue) => {
    const r = Bun.spawnSync(["/home/joy/.local/bin/gh-project", "release", String(issue)]);
    if (r.exitCode !== 0) throw new Error(`gh-project release: ${r.stderr.toString().trim()}`);
  },
  testOf: (issue) => {
    const r = JSON.parse(gh(["api", `repos/${OWNER}/${NAME}/issues/${issue}`]));
    const m = String(r.body ?? "").match(/^<!-- relay-test-of=(\d+) -->/);
    return m && r.user?.login === "codeapplied-navigator[bot]" ? Number(m[1]) : null;
  },
  ownIssue: ownFromPath,
  armed: isArmed,
  now: () => new Date(),
};

// --- The commands --------------------------------------------------------------------------------------------

export class Refused extends Error {}
const stop = (why: string): never => { throw new Refused(why); };

// The comments of GitHub's record, read in full or refused.
const commentsOf = (record: any) => whole<any>(record?.data?.repository?.issue?.comments, "the issue's comments").map(readComment);

// Questions on the issue: every ID any post or version names, numbered Q-<issue>-<n>.
export function idsOn(record: any, issue: number): number[] {
  const re = new RegExp(`\\bQ-${issue}-(\\d+)\\b`, "g");
  return [...new Set(commentsOf(record).flatMap((c) => c.versions.flatMap((v) => [...v.body.matchAll(re)].map((m) => Number(m[1])))))];
}
// The builder bot's questions on the issue, by their marker.
export function questionsOn(record: any, issue: number): string[] {
  const re = new RegExp(`<!-- choice [^>]*\\bq=(Q-${issue}-\\d+)\\b`);
  return [...new Set(commentsOf(record).filter((c) => is(c.author, ASKER)).flatMap((c) => c.versions[0].body.match(re)?.[1] ?? []))];
}

function mayAsk(issue: number, deps: Deps) {
  const own = deps.ownIssue();
  if (own === null) stop("this chat is on no issue (no issue-<n> worktree or branch): a question goes on the chat's own issue");
  if (issue !== own && deps.testOf(issue) !== own) stop(`#${issue} is not this chat's issue (#${own}): ask on your own issue`);
}

export function post(issue: number, a: Ask, deps: Deps = github, replaces?: { id: string; url: string }) {
  const why = refuseRule(a);
  if (why) stop(why);
  mayAsk(issue, deps);
  const record = deps.read(issue);
  // An earlier Question still waiting with no wait running is how #871 lost 35 minutes: arm that wait first.
  const unarmed = questionsOn(record, issue).filter((id) => id !== replaces?.id && WAITING.includes(lifeOf(record, id, deps.now()).state as State) && !deps.armed(id));
  if (unarmed.length) stop(`${unarmed[0]} waits for an answer and no wait is running: run \`${waitCommand(issue, unarmed[0])}\` as a background job first`);
  // Never reuse an ID: the next number is above every one any post on the issue has ever named.
  const n = Math.max(0, ...idsOn(record, issue)) + 1;
  const q = compose(issue, n, a, deps.now().getTime(), replaces);
  const posted = deps.post(issue, q.body);
  // GitHub's stored text must hash to the fingerprint posted, and no other post may ask the same ID.
  const back = deps.read(issue);
  const mine = commentsOf(back).find((c) => c.databaseId === posted.databaseId);
  const askers = commentsOf(back).filter((c) => c.versions[0].body.includes(`- [ ] ${q.id}:`) || c.versions[0].body.includes(`- [x] ${q.id}:`));
  const problem = !mine ? "the posted question could not be read back"
    : fingerprint(mine.body) !== q.fp ? "GitHub stored text other than what was posted (fingerprint mismatch)"
    : askers.length !== 1 ? `${askers.length} posts ask ${q.id}: another chat asked at the same time`
    : null;
  if (problem) {
    if (mine) deps.edit(mine.databaseId, `${mine.body}\n\n${withdrawnMarker(q.id)}`);
    deps.relabel(issue);
    stop(`${problem}; ${q.id} withdrawn`);
  }
  deps.label(issue);
  return { ...q, url: posted.url, commentId: posted.databaseId };
}

function questionPost(record: any, id: string) {
  const c = commentsOf(record).find((c) => is(c.author, ASKER) && c.versions[0].body.includes(`q=${id} `));
  return c ?? stop(`no question ${id} by the builder bot on this issue`);
}

export function withdraw(issue: number, id: string, deps: Deps = github, by?: string) {
  mayAsk(issue, deps);
  const record = deps.read(issue);
  const life = lifeOf(record, id, deps.now());
  const event = by ? "supersede" : "withdraw";
  const cell = step(life.state, event);
  if (cell.verdict !== "allowed") stop(`${id} is ${life.state}: ${cell.why}`);
  const c = questionPost(record, id);
  deps.edit(c.databaseId, `${c.body}\n\n${by ? supersededMarker(id, by) : withdrawnMarker(id)}`);
  deps.relabel(issue);
  return { id, from: life.state, to: cell.to };
}

// Posts the new question (a link to the old, no mention), then marks the old one superseded by it.
export function supersede(issue: number, id: string, a: Ask, deps: Deps = github) {
  mayAsk(issue, deps);
  const record = deps.read(issue);
  const life = lifeOf(record, id, deps.now());
  const cell = step(life.state, "supersede");
  if (cell.verdict !== "allowed") stop(`${id} is ${life.state}: ${cell.why}`);
  const old = questionPost(record, id);
  const url = `https://github.com/${OWNER}/${NAME}/issues/${issue}#issuecomment-${old.databaseId}`;
  const fresh = post(issue, a, deps, { id, url });
  withdraw(issue, id, deps, fresh.id);
  return fresh;
}

export const tidiedMarker = (id: string) => `<!-- relay-tidied id=${id} -->`;

// The expiry tidy-up, run on the next look (#864 decision 2): each expired question not yet tidied gets a
// Stopped at comment (no mention), and the claim is freed when nothing on the issue still waits and the build
// has posted nothing since the question ended (a build still working keeps its claim).
export function tidy(issue: number, deps: Deps = github) {
  const record = deps.read(issue);
  const now = deps.now();
  const comments = commentsOf(record);
  const lives = questionsOn(record, issue).map((id) => lifeOf(record, id, now));
  const done: string[] = [];
  for (const l of lives.filter((l) => l.state === "expired")) {
    if (comments.some((c) => is(c.author, ASKER) && c.body.includes(tidiedMarker(l.id)))) continue;
    const ended = l.history.find((h) => h.event === "end")!.at;
    deps.post(issue, [
      tidiedMarker(l.id),
      `**Stopped at** (${ist(now.getTime())}): ${l.id} expired unanswered at ${ist(ended)}, so the build stops here. Asking again needs a new question (\`bun scripts/relay/ask.ts post\`).`,
    ].join("\n"));
    done.push(l.id);
  }
  const waiting = lives.filter((l) => WAITING.includes(l.state as State));
  const lastEnd = Math.max(0, ...lives.flatMap((l) => l.history.filter((h) => h.event === "end").map((h) => h.at)));
  const botSince = comments.some((c) => is(c.author, ASKER) && c.createdAt > lastEnd && !/<!-- relay-(tidied|dismissed|reopened) /.test(c.body));
  let released = false;
  // Every tidy with an expired question retries the release and the label, so one that failed is not left stuck.
  const expired = lives.some((l) => l.state === "expired");
  if (expired && !waiting.length && !botSince) { deps.release(issue); released = true; }
  if (expired) deps.relabel(issue);
  return { tidied: done, released, waiting: waiting.map((l) => l.id) };
}

export function look(issue: number, deps: Deps = github) {
  const record = deps.read(issue);
  return questionsOn(record, issue).map((id) => lifeOf(record, id, deps.now()));
}

// Questions still waiting on the job seeker with no wait.ts running: the Stop check's notice (#881).
export function unarmed(issue: number, deps: Deps = github): string[] {
  const record = deps.read(issue);
  return questionsOn(record, issue).filter((id) => WAITING.includes(lifeOf(record, id, deps.now()).state as State) && !deps.armed(id));
}

// --- Asking-side attacks (#864): who could post, alter, replay or disguise a question, and what stops each.
// Every one is a test in ask.test.ts, by its name.
export const ATTACKS: { name: string; stoppedBy: string }[] = [
  { name: "post: a stranger posts a question with the same ID", stoppedBy: "the answer check takes questions only from the builder bot; two posts asking one ID refuse; life: bot edit → refused" },
  { name: "post: a second chat asks at the same moment", stoppedBy: "ask.ts reads back and withdraws its post when another asks the same ID" },
  { name: "post: a chat asks on an issue that isn't its own", stoppedBy: "ask.ts asks only on the worktree's issue, or a test issue the bot opened for it" },
  { name: "post: a chat skips ask.ts and posts a box by hand as the bot", stoppedBy: "no choice marker with q=, so ask.ts's look ignores it, and the Choices check warns; the answer check still needs the plan's fingerprint" },
  { name: "post: an Alone or Act-then-tell call declared as its kind", stoppedBy: "the refuse rule by kind" },
  { name: "post: a delete, payment or password under an allowed kind", stoppedBy: "the stop words, whatever the kind" },
  { name: "alter: the bot rewords the question after posting", stoppedBy: "fingerprint and bot-edit rules: refused for good" },
  { name: "alter: GitHub stores text other than what was posted", stoppedBy: "ask.ts compares GitHub's stored text to the fingerprint and withdraws on a mismatch" },
  { name: "alter: the marker's expiry pushed past 24 h", stoppedBy: "every reader caps the end at 24 h after GitHub's createdAt" },
  { name: "alter: the marker names another question's ID", stoppedBy: "the answer check refuses a post marked as another question" },
  { name: "replay: an answered ID asked again", stoppedBy: "ask.ts numbers above every ID ever named on the issue; a used ID stays refused" },
  { name: "replay: an old question's text posted again", stoppedBy: "two posts asking one ID refuse" },
  { name: "replay: a deleted question's ID reused", stoppedBy: "its tick went with it; the new post has its own fingerprint and end, so nothing carries over" },
  { name: "disguise: markup in the action (a link, a box, a heading, a comment)", stoppedBy: "plain-text rule" },
  { name: "disguise: hidden or direction-changing characters", stoppedBy: "plain-text rule" },
  { name: "disguise: a look-alike letter", stoppedBy: "plain ASCII only" },
  { name: "disguise: a second mention", stoppedBy: "no @ in the words" },
  { name: "disguise: another question's ID in the words", stoppedBy: "no Q- ID in the words" },
  { name: "disguise: a line break that starts a fake box", stoppedBy: "one line only" },
];

// Not stopped by ask.ts: what would catch each.
export const KNOWN_GAPS: { name: string; caughtBy: string }[] = [
  { name: "the build mislabels its kind (`change` for a merge)", caughtBy: "the kind is the build's word: replay-refuse.ts's counts and #861's lint over saved chats show it" },
  { name: "a chat posts as the bot without ask.ts", caughtBy: "the bot's key is on the VM for every chat; the Choices check warns on a tick list with no marker" },
];

if (import.meta.main) {
  const argv = Bun.argv.slice(2);
  const [cmd, issueArg, idArg] = argv;
  const flag = (name: string) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const many = (name: string) => argv.flatMap((a, i) => (a === name ? [argv[i + 1]] : []));
  const askOf = (): Ask => ({ kind: flag("--kind"), action: flag("--action"), options: many("--option"), minutes: flag("--minutes") ? Number(flag("--minutes")) : undefined });
  const issue = Number(issueArg);
  try {
    if (cmd === "post" && issue) {
      const q = post(issue, askOf());
      console.log(`asked ${q.id}: ${q.url}\nfingerprint ${q.fp}\nexpires ${q.expires} (${ist(Date.parse(q.expires))})\nyes box: ${q.id}: ${optionsOf(askOf())[0]}\nnow run this as a background job (run_in_background), so the answer wakes this chat:\n${waitCommand(issue, q.id)}`);
    } else if (cmd === "look" && issue) {
      for (const l of look(issue)) console.log(`${l.id}: ${l.state}${l.unreadable ? ` (${l.unreadable})` : ""}${l.history.map((h) => `\n  ${ist(h.at)} ${h.event}: ${h.cell.verdict}${h.cell.to !== h.from ? ` → ${h.cell.to}` : ""}`).join("")}`);
    } else if (cmd === "unarmed" && issue) {
      for (const id of unarmed(issue)) console.log(id);
    } else if (cmd === "withdraw" && issue && idArg) {
      const r = withdraw(issue, idArg);
      console.log(`${r.id}: ${r.from} → ${r.to}`);
    } else if (cmd === "supersede" && issue && idArg) {
      const q = supersede(issue, idArg, askOf());
      console.log(`${idArg} superseded by ${q.id}: ${q.url}\nfingerprint ${q.fp}\nexpires ${q.expires}`);
    } else if (cmd === "tidy" && issue) {
      const r = tidy(issue);
      console.log(`tidied: ${r.tidied.join(", ") || "none"}; claim ${r.released ? "freed" : "kept"}; waiting: ${r.waiting.join(", ") || "none"}`);
    } else {
      console.error("usage: bun scripts/relay/ask.ts post|look|withdraw|supersede|tidy <issue> [Q-id] [--kind k --action \"...\" --option \"...\" --minutes N]");
      process.exit(2);
    }
  } catch (e) {
    if (e instanceof Refused || e instanceof Refusal) { console.error(`refused: ${e.message}`); process.exit(1); }
    throw e;
  }
}

export { LIFETIME_MS };
