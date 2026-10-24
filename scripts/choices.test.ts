import { test, expect } from "bun:test";
import { parseChoice, parseRule, status, answeredIds, boxes, trustedBoxes, readHistory, formTarget, answeredNote, unmarkedChoices, type Post, type Version } from "./choices";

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

test("E is never met until the board is read, and says why", () => {
  const s = status(parseChoice(post(1, "<!-- choice id=b way=E rule=any -->"))!, [], [], new Set());
  expect(s.met).toBe(false);
  expect(s.why).toContain("board");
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

test("history is trusted only when the newest record equals the live text (#538)", () => {
  const v = [ver("codeapplied", "a"), ver("codeapplied-navigator[bot]", "b")];
  expect(readHistory("b", v)).toEqual({ versions: v });
  expect(readHistory("c", v)).toEqual({ unreadable: true });
  expect(readHistory("anything", null)).toEqual({});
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
