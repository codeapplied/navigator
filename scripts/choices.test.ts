import { test, expect } from "bun:test";
import { parseChoice, parseRule, status, answeredIds, boxes, trustedBoxes, formTarget, answeredNote, unmarkedChoices, postsFromRecord, nameOf, type Post, type Version } from "./choices";
import { fingerprint } from "./relay/check.ts";

const post = (id: number, body: string, author = "codeapplied-navigator[bot]", createdAt = "2026-10-15T05:00:00Z", reactors?: string[]): Post =>
  ({ id, body, author, createdAt, reactors });

// The job seeker's own tick list, unless a test hands it other versions.
const tickList = (ticks: string, author = "codeapplied") => {
  const [a, b, c, done] = ticks.split("").map((t) => (t === "x" ? "x" : " "));
  return post(1, tickBody(a, b, c, done), author);
};
const tickBody = (a: string, b: string, c: string, done: string) =>
  [
    '<!-- choice id=area1 way=A rule="box:Done choosing" -->',
    "> [!IMPORTANT]",
    `> - [${a}] 1 Run \`/doctor prompt-audit\``,
    `> - [${b}] 2 Move procedures`,
    `> - [${c}] 3 Move the list`,
    `> - [${done}] **Done choosing** (anything unticked counts as Out)`,
  ].join("\n");

test("rules parse; an unknown rule or way makes no choice", () => {
  expect(parseRule("count:2")).toEqual({ kind: "count", n: 2 });
  expect(parseRule("box:Done choosing")).toEqual({ kind: "box", label: "Done choosing" });
  expect(parseRule("most")).toBeNull();
  expect(parseChoice(post(1, "<!-- choice id=x way=Z rule=any -->"))).toBeNull();
  expect(parseChoice(post(1, "<!-- choice id=x way=C rule=sometimes -->"))).toBeNull();
  expect(parseChoice(post(1, "no marker"))).toBeNull();
});

test("tick boxes read inside a 🟪 box, bold and code stripped", () => {
  expect(boxes(tickList("x--x").body).map((b) => [b.label.slice(0, 12), b.ticked])).toEqual([
    ["1 Run /docto", true], ["2 Move proce", false], ["3 Move the l", false], ["Done choosin", true],
  ]);
});

test("A with box rule: a partial answer stays open, the named box answers it", () => {
  const c = parseChoice(tickList("x---"))!;
  expect(status(c, [], [], new Set()).met).toBe(false);
  const done = status(parseChoice(tickList("x--x"))!, [], [], new Set());
  expect(done.met).toBe(true);
  expect(done.total).toBe(3);
});

test("A with all: every box needed; with count: N boxes", () => {
  const all = (t: string) => tickList(t).body.replace('rule="box:Done choosing"', "rule=all");
  expect(status(parseChoice(post(1, all("xxx-"), "codeapplied"))!, [], [], new Set()).met).toBe(false);
  expect(status(parseChoice(post(1, all("xxxx"), "codeapplied"))!, [], [], new Set()).met).toBe(true);
  const two = tickList("x-x-").body.replace('rule="box:Done choosing"', "rule=count:2");
  expect(status(parseChoice(post(1, two, "codeapplied"))!, [], [], new Set()).met).toBe(true);
});

test("B counts the job seeker's reactions on the choice's own option comments", () => {
  const c = parseChoice(post(1, "<!-- choice id=route way=B rule=any -->\nPick one route:"))!;
  const opts = [
    post(2, "<!-- choice-option of=route -->\n**Route 1**: keep", undefined, undefined, ["someone-else"]),
    post(3, "<!-- choice-option of=route -->\n**Route 2**: move", undefined, undefined, ["codeapplied"]),
    post(4, "<!-- choice-option of=other -->\nRoute 9", undefined, undefined, ["codeapplied"]),
  ];
  const s = status(c, [c.post, ...opts], [], new Set());
  expect([s.met, s.total, s.given]).toEqual([true, 2, ["Route 2: move"]]);
});

test("C counts only the job seeker's comments after the choice", () => {
  const c = parseChoice(post(1, "<!-- choice id=why way=C rule=reply -->\nWhy?", undefined, "2026-10-15T05:00:00Z"))!;
  const before = post(2, "earlier note", "codeapplied", "2026-10-15T04:00:00Z");
  const bot = post(3, "a bot comment", "codeapplied-navigator[bot]", "2026-10-15T06:00:00Z");
  expect(status(c, [before, bot], [], new Set()).met).toBe(false);
  const reply = post(4, "Because the board is mine", "codeapplied", "2026-10-15T07:00:00Z");
  expect(status(c, [before, bot, reply], [], new Set()).given).toEqual(["Because the board is mine"]);
});

test("D: the form's hidden choice field ties the new issue to its choice", () => {
  const body = "### Choice\n\n256/round2\n\n### Where should it live?\n\nGlobal";
  expect(formTarget(body)).toEqual({ issue: 256, id: "round2" });
  const c = parseChoice(post(1, "<!-- choice id=round2 way=D rule=any -->"))!;
  expect(status(c, [], [{ number: 300, title: "Answers", body, author: "codeapplied" }], new Set()).met).toBe(true);
  expect(status(c, [], [{ number: 301, title: "x", body: "### Choice\n\n256/other", author: "codeapplied" }], new Set()).met).toBe(false);
});

test("D: a form filed by anyone but the job seeker answers nothing", () => {
  const c = parseChoice(post(1, "<!-- choice id=round2 way=D rule=any -->"))!;
  const body = "### Choice\n\n256/round2";
  expect(status(c, [], [{ number: 302, title: "x", body, author: "someone-else" }], new Set()).met).toBe(false);
});

test("a way=E marker is not read: E was dropped (#621)", () => {
  expect(parseChoice(post(1, "<!-- choice id=b way=E rule=any -->"))).toBeNull();
});

test("A with box rule: the named box is not counted as an answer", () => {
  const s = status(parseChoice(tickList("x--x"))!, [], [], new Set());
  expect([s.given.length, s.total]).toEqual([1, 3]);
  expect(s.given.some((g) => g.startsWith("Done choosing"))).toBe(false);
});

test("a tick list asking the job seeker without a marker is flagged; marked ones and plain task lists are not", () => {
  const unmarked = tickList("x--x").body.replace(/^<!--.*-->\n/, "");
  expect(unmarkedChoices([post(5, unmarked)]).map((p) => p.id)).toEqual([5]);
  expect(unmarkedChoices([post(6, "@codeapplied pick:\n- [ ] A\n- [ ] B")]).map((p) => p.id)).toEqual([6]);
  expect(unmarkedChoices([tickList("x--x")])).toEqual([]);
  expect(unmarkedChoices([post(7, "## Done when\n\n- [ ] tests pass\n- [x] doc written")])).toEqual([]);
});

test("the answered note marks the choice answered for the next check", () => {
  const s = status(parseChoice(tickList("x--x"))!, [], [], new Set());
  expect([...answeredIds([post(9, answeredNote(s), "github-actions[bot]")])]).toEqual(["area1"]);
});

const ver = (editor: string, body: string): Version => ({ editor, body });
const withTicks = (ticks: string, marker = true) => {
  const [a, b, c, d] = ticks.split("").map((t) => (t === "x" ? "x" : " "));
  return (marker ? '<!-- choice id=area1 way=A rule="box:Done choosing" -->\n' : "") + tickBody(a, b, c, d);
};

test("a choice marker from any other account makes no choice (#538)", () => {
  expect(parseChoice(post(1, "<!-- choice id=x way=C rule=any -->", "someone-else"))).toBeNull();
  expect(parseChoice(post(1, "<!-- choice id=x way=C rule=any -->", "github-actions[bot]"))).toBeNull();
  expect(parseChoice(post(1, "<!-- choice id=x way=C rule=any -->", "codeapplied-reviewer[bot]"))).not.toBeNull();
});

test("an answered note counts only from github-actions[bot] (#538)", () => {
  const note = answeredNote(status(parseChoice(tickList("x--x"))!, [], [], new Set()));
  const edited = { ...post(9, note, "github-actions[bot]"), versions: [ver("github-actions[bot]", "x"), ver("codeapplied-navigator[bot]", note)] };
  expect(answeredIds([edited]).size).toBe(0);
  expect(answeredIds([{ ...edited, versions: undefined, unreadable: true }]).size).toBe(0);
  for (const who of ["codeapplied-navigator[bot]", "codeapplied", "someone-else"]) expect(answeredIds([post(9, note, who)]).size).toBe(0);
});

test("a tick counts only when the job seeker made its last tick or untick (#538)", () => {
  const ticked = (versions: Version[]) =>
    trustedBoxes({ body: versions.at(-1)!.body, author: versions[0].editor!, versions }).map((b) => b.ticked);
  // the job seeker ticks, then the bot adds the marker (#254): the tick stands
  expect(ticked([ver("codeapplied", withTicks("x---", false)), ver("codeapplied-navigator[bot]", withTicks("x---"))])).toEqual([true, false, false, false]);
  // a bot ticks box 2 after the job seeker ticked box 1: only box 1 counts
  expect(ticked([ver("codeapplied", withTicks("x---")), ver("codeapplied-navigator[bot]", withTicks("xx--"))])).toEqual([true, false, false, false]);
  // a bot tick then the job seeker ticking another box does not launder the bot's tick
  expect(ticked([ver("codeapplied-navigator[bot]", withTicks("x---")), ver("codeapplied", withTicks("xx--"))])).toEqual([false, true, false, false]);
  // the job seeker unticks a bot tick and ticks it again: theirs now
  expect(ticked([ver("codeapplied-navigator[bot]", withTicks("x---")), ver("codeapplied", withTicks("----")), ver("codeapplied", withTicks("x---"))])).toEqual([true, false, false, false]);
  // a bot unticks the job seeker's tick, then ticks it back: the bot's now
  expect(ticked([ver("codeapplied", withTicks("x---")), ver("codeapplied-navigator[bot]", withTicks("----")), ver("codeapplied-navigator[bot]", withTicks("x---"))])).toEqual([false, false, false, false]);
});

test("a tick list a bot wrote and ticked never answers; unreadable history counts nothing (#538)", () => {
  const forged = tickList("x--x", "codeapplied-navigator[bot]");
  expect(status(parseChoice(forged)!, [], [], new Set()).met).toBe(false);
  const unread = { ...tickList("x--x"), unreadable: true };
  expect(status(parseChoice(unread)!, [], [], new Set()).met).toBe(false);
});

test("a post whose newest saved version is not its live text counts nothing (#538, read by check.ts since #863)", () => {
  const p = raw(5, "b", SEEKER, [[SEEKER, "a", T0], [NAVI, "c", T1]]);
  expect(postsFromRecord(rec([p]))[1].unreadable).toBe(true);
  expect(postsFromRecord(rec([raw(5, "c", SEEKER, [[SEEKER, "a", T0], [NAVI, "c", T1]])]))[1].unreadable).toBeUndefined();
});

test("C and D count a reply or form only when every edit is the job seeker's (#538)", () => {
  const c = parseChoice(post(1, "<!-- choice id=why way=C rule=reply -->\nWhy?", undefined, "2026-10-15T05:00:00Z"))!;
  const reply = { ...post(4, "yes", "codeapplied", "2026-10-15T07:00:00Z"), versions: [ver("codeapplied", "no"), ver("codeapplied-navigator[bot]", "yes")] };
  expect(status(c, [reply], [], new Set()).met).toBe(false);
  expect(status(c, [{ ...reply, versions: undefined }], [], new Set()).met).toBe(true);
  expect(status(c, [{ ...reply, versions: undefined, unreadable: true }], [], new Set()).met).toBe(false);
  const d = parseChoice(post(1, "<!-- choice id=round2 way=D rule=any -->"))!;
  const form = { number: 300, title: "x", body: "### Choice\n\n256/round2", author: "codeapplied" };
  expect(status(d, [], [{ ...form, versions: [ver("codeapplied", "x"), ver("codeapplied-navigator[bot]", form.body)] }], new Set()).met).toBe(false);
  expect(status(d, [], [form], new Set()).met).toBe(true);
});

// --- GitHub's record, read through check.ts (#863) ---------------------------------------------------

const SEEKER = { __typename: "User", login: "codeapplied", databaseId: 108729460 };
const NAVI = { __typename: "Bot", login: "codeapplied-navigator", databaseId: 340750152 };
const ACTIONS = { __typename: "Bot", login: "github-actions", databaseId: 41898282 };
const T0 = "2026-11-08T05:00:00Z", T1 = "2026-11-08T06:00:00Z", T2 = "2026-11-08T07:00:00Z", LATE = "2026-11-09T06:00:00Z";
// One post as GitHub's GraphQL returns it; edits: [editor, text, time], oldest first, the first being the post.
const raw = (databaseId: number, body: string, author: object, edits: [object, string, string][] = [], createdAt = edits[0]?.[2] ?? T0) => ({
  databaseId, createdAt, body, author,
  lastEditedAt: edits.length ? edits.at(-1)![2] : null,
  editor: edits.length ? edits.at(-1)![0] : null,
  userContentEdits: {
    totalCount: edits.length, pageInfo: { hasNextPage: false, endCursor: null },
    nodes: edits.map(([editor, diff, editedAt]) => ({ editedAt, diff, editor, deletedAt: null })).reverse(),
  },
});
const rec = (comments: object[], body = raw(1, "issue text", SEEKER), __typename = "Issue") =>
  ({ data: { repository: { issue: { __typename, number: 863, title: "t", ...body, comments: { totalCount: comments.length, pageInfo: { hasNextPage: false }, nodes: comments } } } } });

test("accounts are named only when type, login and number all match (#863)", () => {
  expect(nameOf(SEEKER)).toBe("codeapplied");
  expect(nameOf(NAVI)).toBe("codeapplied-navigator[bot]");
  expect(nameOf(ACTIONS)).toBe("github-actions[bot]");
  expect(nameOf({ __typename: "Bot", login: "codeapplied", databaseId: 99 })).toBe("Bot:codeapplied:99");
  expect(nameOf({ ...NAVI, databaseId: 1 })).not.toBe("codeapplied-navigator[bot]");
  expect(nameOf(null)).toBe("none");
});

test("the issue or PR body is post 0, then each comment by its number; a cut-short list refuses (#863)", () => {
  const posts = postsFromRecord(rec([raw(7, "hi", NAVI)], raw(2, "pr text", SEEKER), "PullRequest"));
  expect(posts.map((p) => [p.id, p.author, p.body])).toEqual([[0, "codeapplied", "pr text"], [7, "codeapplied-navigator[bot]", "hi"]]);
  const cut = rec([raw(7, "hi", NAVI)]);
  cut.data.repository.issue.comments.totalCount = 2;
  expect(() => postsFromRecord(cut)).toThrow();
  const edited = raw(2, "text", SEEKER);
  Object.assign(edited, { lastEditedAt: T1, editor: SEEKER });
  expect(postsFromRecord(rec([], edited))[0].unreadable).toBe(true);
});

test("a look-alike codeapplied bot's marker, note or tick counts for nothing (#863)", () => {
  const fake = { __typename: "Bot", login: "codeapplied", databaseId: 99 };
  const [, marker, note] = postsFromRecord(rec([
    raw(3, '<!-- choice id=x way=A rule=any -->\n- [x] yes', fake),
    raw(4, "<!-- choice-answered of=x -->", { ...ACTIONS, databaseId: 1 }),
  ]));
  expect(parseChoice(marker)).toBeNull();
  expect(answeredIds([note]).size).toBe(0);
  const list = '<!-- choice id=x way=A rule=any -->\n- [ ] yes';
  const [, ticked] = postsFromRecord(rec([raw(3, list.replace("[ ]", "[x]"), NAVI, [[NAVI, list, T0], [fake, list.replace("[ ]", "[x]"), T1]])]));
  expect(status(parseChoice(ticked)!, [], [], new Set()).met).toBe(false);
});

test("the job seeker ticks, then the bot adds the marker: the tick stands, read from GitHub's shapes (#254, #863)", () => {
  const list = "- [ ] yes\n- [ ] no";
  const [, p] = postsFromRecord(rec([raw(3, `<!-- choice id=x way=A rule=any -->\n${list.replace("- [ ] yes", "- [x] yes")}`, SEEKER, [
    [SEEKER, list, T0], [SEEKER, list.replace("- [ ] yes", "- [x] yes"), T1], [NAVI, `<!-- choice id=x way=A rule=any -->\n${list.replace("- [ ] yes", "- [x] yes")}`, T2],
  ])]));
  expect(status(parseChoice(p)!, [], [], new Set())).toMatchObject({ met: true, given: ["yes"] });
});

// A Question's post: its marker carries the fingerprint of the post itself, fp= blanked (check.ts).
const qBody = (expires = "2026-11-09T05:00:00Z", way = "A", fp = "") => {
  const body = (f: string) => `<!-- choice id=merge way=${way} rule=any q=Q-863-1 fp=${f} expires=${expires} -->\n> [!IMPORTANT]\n> - [ ] Q-863-1 · merge it\n> - [ ] Q-863-1 · wait`;
  return body(fp || fingerprint(body("")));
};
const tick = (b: string) => b.replace("- [ ] Q-863-1 · merge", "- [x] Q-863-1 · merge");
const asked = (versions: [object, string, string][]) => postsFromRecord(rec([raw(3, versions.at(-1)![1], NAVI, versions)]))[1];

test("a marker with q, fp and expires is a Question; some of them, or a bad one, makes no choice (#863)", () => {
  expect(parseChoice(post(1, qBody()))?.question).toEqual({ q: "Q-863-1", fp: fingerprint(qBody()), expires: "2026-11-09T05:00:00Z" });
  expect(parseChoice(post(1, "<!-- choice id=x way=A rule=any q=Q-863-1 -->"))).toBeNull();
  expect(parseChoice(post(1, qBody("soon")))).toBeNull();
  expect(parseChoice(post(1, qBody(undefined, "B")))).toBeNull();
  expect(parseChoice(post(1, qBody(undefined, "A", "abc")))).toBeNull();
  expect(fingerprint(qBody())).toBe(fingerprint(qBody(undefined, "A", "0".repeat(64))));
});

test("a Question counts the job seeker's tick in time, with its wording unchanged (#863)", () => {
  const b = qBody();
  expect(status(parseChoice(asked([[NAVI, b, T0], [SEEKER, tick(b), T1]]))!, [], [], new Set())).toMatchObject({ met: true, given: ["Q-863-1 · merge it"] });
  // spent by the relay afterwards: still the same wording
  expect(status(parseChoice(asked([[NAVI, b, T0], [SEEKER, tick(b), T1], [NAVI, `${tick(b)}\n\n<!-- relay-used id=Q-863-1 by=n -->`, T2]]))!, [], [], new Set()).met).toBe(true);
});

test("a Question refuses a tick after it expires, at its marker's time or 24 h, whichever is first (#863)", () => {
  const b = qBody();
  expect(status(parseChoice(asked([[NAVI, b, T0], [SEEKER, tick(b), LATE]]))!, [], [], new Set()).met).toBe(false);
  const short = qBody("2026-11-08T05:30:00Z");
  expect(status(parseChoice(asked([[NAVI, short, T0], [SEEKER, tick(short), T1]]))!, [], [], new Set()).met).toBe(false);
  const long = qBody("2026-11-12T00:00:00Z");
  expect(status(parseChoice(asked([[NAVI, long, T0], [SEEKER, tick(long), LATE]]))!, [], [], new Set()).met).toBe(false);
});

test("a Question whose wording does not match its fingerprint counts nothing (#863)", () => {
  const stale = qBody(undefined, "A", "f".repeat(64));
  const s = status(parseChoice(asked([[NAVI, stale, T0], [SEEKER, tick(stale), T1]]))!, [], [], new Set());
  expect(s).toMatchObject({ met: false, given: [], why: "Q-863-1's wording does not match its fingerprint" });
  const b = qBody();
  const reworded = tick(b).replace("wait", "never");
  expect(status(parseChoice(asked([[NAVI, b, T0], [SEEKER, tick(b), T1], [SEEKER, reworded, T2]]))!, [], [], new Set()).met).toBe(false);
});

test("a Question answered by reply counts only a reply made in time (#863)", () => {
  const draft = (f: string) => `<!-- choice id=why way=C rule=reply q=Q-863-2 fp=${f} expires=2026-11-09T05:00:00Z -->\nQ-863-2: why wait?`;
  const b = draft(fingerprint(draft("")));
  const c = parseChoice(asked([[NAVI, b, T0]]))!;
  const [, , inTime, late] = postsFromRecord(rec([raw(3, b, NAVI), raw(4, "merge it", SEEKER, [], T1), raw(5, "merge it", SEEKER, [], LATE)]));
  expect(status(c, [inTime], [], new Set()).met).toBe(true);
  expect(status(c, [late], [], new Set()).met).toBe(false);
});

test("a marker without q, fp and expires works as before (#863)", () => {
  const list = '<!-- choice id=x way=A rule=any -->\n- [ ] yes';
  const old = asked([[NAVI, list, T0], [SEEKER, list.replace("[ ]", "[x]"), "2026-12-30T00:00:00Z"]]);
  expect(status(parseChoice(old)!, [], [], new Set()).met).toBe(true);
});
