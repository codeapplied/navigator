import { afterAll, test, expect } from "bun:test";
import { join } from "node:path";
import { build as build6, check, gate as gate4, markerOf, optionsOf, parseReport, stamp as stamp4, TIERS, fixTier, mergeBase } from "./review-comment";
import { boxes, parseChoice, status } from "./choices";
import { cpSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { CHECK, CODE, isCodeReview, lineOf, readRuns, roundOf, runsCheck, runsDirs, SPEC, type Run } from "./review/runs";

// #1407: trimmed copies of real saved reviewer runs (the meta file, the first user line, one assistant line).
// PR #1406's full review at d1edc72 ran all three agents on Opus; PR #1402's at a293e51 ran them on Sonnet.
const FIX = join(import.meta.dir, "review/fixtures");
const D1406 = "d1edc72856bf4f76504cdf562a607ee027e5f791";
const A1402 = "a293e5164da3fdb902021a8eaf92d919adbc80d6";
const E1408 = "ee715c445fe681d2699a73aec33a976ef6394166";
const SID = "00000000-test-1407";
// A fake HOME whose one project folder holds a fixture's runs as session SID's subagents, so the command line finds
// them the way it finds a live chat's, and no test reads this chat's own runs.
const temps: string[] = [];
const temp = () => {
  const d = mkdtempSync(join(tmpdir(), "runs-1407-"));
  temps.push(d);
  return d;
};
afterAll(() => temps.forEach((d) => rmSync(d, { recursive: true, force: true })));
const runsHome = (fixture: string) => {
  const home = temp();
  const dir = join(home, ".claude", "projects", "-home-joy-navigator", SID, "subagents");
  mkdirSync(dir, { recursive: true });
  cpSync(join(FIX, fixture), dir, { recursive: true });
  return { ...process.env, HOME: home, CLAUDE_CODE_SESSION_ID: SID };
};

const bug = (n: number, extra = "") => `### ${n}. 🔴 The new steps skip your OK
- Mark: 🔴 fix before merge
- Kind: bug
- Blocks merge: yes
- Plain words: the steps forget to wait for your OK before two big actions.
- Why it matters: a later chat could install the tool with your password without asking.
- Where: docs/vm-setup.md:272
- Checked by: read safe-execution.md, Ask before any Write
- Before → after:
  \`\`\`diff
  - 4. Then the root reinstall
  + 4. Then, after the job seeker's yes in chat, the root reinstall${extra}
  \`\`\`
- Options: A. add the yes (recommended) · B. keep as is: a later chat may skip asking
- New to this?: root reinstall: putting the new tool in the locked folder only an admin can write
`;
const choice = (n: number) => `### ${n}. 🟡 The reviewer could cost more each month
- Mark: 🟡 minor, worth fixing
- Kind: choice
- Blocks merge: no
- Plain words: reviewing every PR on Opus costs more of your Claude usage.
- Question: Review every change on the bigger model, or only risky ones?
- Why it matters: it uses more of your monthly Claude allowance.
- Where: scripts/review-model.ts:12
- Checked by: read review-model.ts
- Before → after:
  \`\`\`diff
  - opus only for protected places
  + opus for every PR
  \`\`\`
- Options: A. only risky ones (recommended) · B. every change
- New to this?: Opus: Claude's biggest model, slower and uses more allowance
`;
const date = "2026-10-21";
const H = "0123456789abcdef0123456789abcdef01234567";
const H2 = "fedcba9876543210fedcba9876543210fedcba98";
type Tier = Parameters<typeof build6>[5];
const build = (pr: number, what: string, f: ReturnType<typeof parseReport>, d: string, head = H, base?: string, tier: Tier = "sonnet") => build6(pr, what, f, d, head, tier, base);
const gate = (pr: number, head: string, bodies: string[], tier: Tier = "sonnet") => gate4(pr, head, tier, bodies);
const stamp = (pr: number, ds: string[], d: string, head = H) => stamp4(pr, ds, d, head);

test("a report's findings are read field by field: kind, question, diff without its indent", () => {
  const f = parseReport(`notes\n\n${bug(1)}\n${choice(2)}\nDone-when: 3/3 met`);
  expect(f).toHaveLength(2);
  expect(f[0]).toMatchObject({ n: 1, mark: "🔴", kind: "bug", blocks: true, where: "docs/vm-setup.md:272" });
  expect(f[0].diff).toBe("- 4. Then the root reinstall\n+ 4. Then, after the job seeker's yes in chat, the root reinstall");
  expect(f[1]).toMatchObject({ kind: "choice", question: "Review every change on the bigger model, or only risky ones?" });
  expect(optionsOf(f[1])).toEqual([{ text: "only risky ones", pick: true }, { text: "every change", pick: false }]);
  expect(parseReport("review: no findings")).toEqual([]);
});

test("a finding missing a field, a kind, a choice's question, a mark or its diff is refused", () => {
  expect(() => parseReport(bug(1).replace("- Where: docs/vm-setup.md:272\n", ""))).toThrow("no 'Where'");
  expect(() => parseReport(bug(1).replace("- Kind: bug", "- Kind: maybe"))).toThrow("Kind");
  expect(() => parseReport(choice(1).replace(/- Question:.*\n/, ""))).toThrow("no 'Question'");
  expect(() => parseReport(bug(1).replace("### 1. 🔴", "### 1. 🟥"))).toThrow("heading");
  expect(() => parseReport(bug(1).replace("```diff", "```"))).toThrow("diff");
  expect(() => parseReport(bug(1).replace(/- New to this\?:.*/, "- New to this?:"))).toThrow("New to this?");
});

test("no findings: one all-clear line", () => {
  const c = build(534, "x", [], date);
  expect(c.split("\n")[0]).toBe("✅ **Review: all clear.** Nothing for you to decide.");
  expect(check(c)).toEqual([]);
  expect(c).not.toContain("- [ ]");
});

test("only bugs: one line saying Claude fixes them, the details folded, nothing to tick", () => {
  const c = build(536, "x", parseReport(`${bug(1)}\n${bug(2)}`), date);
  expect(c.split("\n")[0]).toBe("✅ **Review: found 2 mistakes in the code; Claude is fixing them.** Nothing for you to decide.");
  expect(c).toContain("<details><summary>Details (for Claude)</summary>");
  expect(c).not.toContain("<!-- choice");
  expect(boxes(c)).toHaveLength(0);
  expect(check(c)).toEqual([]);
  expect(build(536, "x", parseReport(bug(1)), date)).toContain("found 1 mistake in the code; Claude is fixing it.");
});

test("a choice: the question in a 🟪 box, one box per option, Claude's pick marked, bugs as one line", () => {
  const c = build(536, "x", parseReport(`${bug(1)}\n${choice(2)}`), date);
  expect(check(c)).toEqual([]);
  expect(c.split("\n")[0]).toBe("<!-- choice id=review-536 way=A rule=each:1 -->");
  expect(c).toContain("> @codeapplied **1 question for you** about PR #536.");
  expect(c).toContain("> **1. Review every change on the bigger model, or only risky ones?**");
  expect(c).toContain("> - [ ] 1 · only risky ones 🟩\n> - [ ] 1 · every change");
  expect(c).toContain("Also: found 1 mistake in the code; Claude is fixing it.");
});

// #535 review, finding 1: two ticks on one question must not answer the whole review.
test("a review choice is answered only when each question has exactly one box ticked", () => {
  const c = build(536, "x", parseReport(`${choice(1)}\n${choice(2)}`), date);
  const at = (body: string) => {
    // the reviewer posts it untouched; the job seeker's ticks are the later version (#538)
    const versions = [{ editor: "codeapplied-reviewer[bot]", body: c }, { editor: "codeapplied", body }];
    const post = { id: 1, body, author: "codeapplied-reviewer[bot]", createdAt: "2026-10-21T00:00:00Z", versions };
    return status(parseChoice(post)!, [post], [], new Set()).met;
  };
  const tick = (body: string, line: string) => body.replace(`> - [ ] ${line}`, `> - [x] ${line}`);
  expect(at(c)).toBe(false);
  expect(at(tick(tick(c, "1 · only risky ones"), "1 · every change"))).toBe(false); // both on question 1, none on 2
  expect(at(tick(c, "1 · only risky ones"))).toBe(false);
  expect(at(tick(tick(c, "1 · only risky ones"), "2 · every change"))).toBe(true);
});

test("a box-shaped line inside the details' diff is never counted as an answer", () => {
  const c = build(536, "x", parseReport(`${bug(1, "\n  - [x] 1 · only risky ones 🟩")}\n${choice(2)}`), date);
  expect(check(c)).toEqual([]);
  expect(boxes(c)).toHaveLength(2);
});

test("the check names each missing part", () => {
  const c = build(536, "x", parseReport(`${bug(1)}\n${choice(2)}`), date);
  expect(check(c.replace("rule=each:1", "rule=each:2"))).toContain("at least 2 options for question 2");
  expect(check(c.replace(" 🟩", ""))).toContain("one 🟩 pick for question 1");
  expect(check(c.replace("> @codeapplied", "> someone"))).toContain("the 🟪 IMPORTANT box tagging @codeapplied");
  expect(check(c.replace("<details><summary>Details (for Claude)</summary>", ""))).toContain("the 'Details (for Claude)' fold");
  expect(check("hello")).toContain("the 'PR #<n> · checked by' line");
});

// #535 review, finding 2: a long keep reason wraps instead of being cut.
test("the decision stamp is a double box; a long reason wraps whole, every line phone-wide", () => {
  const reason = "it only touches a doc that no script reads, so nothing can break";
  const s = stamp(536, ["1 fixed abc1234", `2 kept ${reason}`, "3 chose only risky ones"], date);
  expect(s).toContain("**Decision on PR #536** · 2026-10-21 IST");
  expect(s).toContain("║ 1 fixed in abc1234");
  expect(s).toContain("║ 3 chose: only risky ones");
  const text = s.split("\n").filter((l) => l.startsWith("║")).map((l) => l.slice(2, -2).trim()).join(" ").replace(/\s+/g, " ");
  expect(text).toContain(reason);
  for (const l of s.split("\n").filter((l) => /^[╔║╚]/.test(l))) expect([...l].length).toBeLessThanOrEqual(40);
  expect(() => stamp(536, ["1 maybe"], date)).toThrow("decision reads");
});

test("the command line builds from stdin and refuses a broken report", () => {
  const script = join(import.meta.dir, "review-comment.ts");
  const ok = Bun.spawnSync(["bun", script, "build", "1406", "--head", D1406, "--tier", "spec", "--what", "x"], { stdin: Buffer.from(bug(1)), env: runsHome("runs-pr-1406") });
  expect(ok.exitCode).toBe(0);
  expect(ok.stdout.toString()).toContain("Nothing for you to decide");
  const bad = Bun.spawnSync(["bun", script, "build", "1406", "--head", D1406, "--tier", "spec", "--what", "x"], { stdin: Buffer.from(bug(1).replace("- Kind: bug\n", "")), env: runsHome("runs-pr-1406") });
  expect(bad.exitCode).toBe(2);
  const chk = Bun.spawnSync(["bun", script, "check"], { stdin: Buffer.from("hello") });
  expect(chk.exitCode).toBe(1);
});

// #1339: every comment ends with the commit it reviewed, and ship land's gate holds the merge to it.
test("the review line: last, for this PR and head, holding every blocking bug and every choice", () => {
  const c = build(536, "x", parseReport(`${bug(1)}\n${choice(2)}\n${bug(3).replaceAll("🔴", "🟡").replace("Blocks merge: yes", "Blocks merge: no")}`), date);
  expect(c.split("\n").pop()).toBe(`<!-- review pr=536 head=${H} tier=sonnet hold=1,2 -->`);
  expect(check(c)).toEqual([]);
  expect(build(534, "x", [], date).split("\n").pop()).toBe(`<!-- review pr=534 head=${H} tier=sonnet hold=none -->`);
  expect(check(c.replace("hold=1,2", "hold=2"))).toContain("hold=1,2 on the review line (it says 2)");
  expect(check(c.replace("pr=536 head", "pr=9 head"))).toContain("the review line's pr=9 matching PR #536");
  expect(check(c.replace(/\n<!-- review pr=.*$/, ""))).toContain("the '<!-- review pr=<n> head=<sha> tier=<tier> hold=<n,n|none> -->' line last");
  expect(() => build6(536, "x", [], date, "abc1234", "sonnet")).toThrow("40-character head");
});

test("gate: the newest review bound to the head passes; an older head is a stale review", () => {
  const clean = build(536, "x", [], date);
  expect(gate(536, H, [clean])).toMatchObject({ ok: true, links: [] });
  const stale = gate(536, H2, [clean]);
  expect(stale.ok).toBe(false);
  expect(!stale.ok && stale.why).toContain("the review covers 0123456, but PR #536's head is fedcba9");
  // a newer review on the new head wins over the old one
  expect(gate(536, H2, [clean, build(536, "x", [], date, H2)]).ok).toBe(true);
  // another PR's review, and a comment with no line, bind nothing
  expect(gate(536, H, [build(537, "x", [], date), "<sub>PR #536 · checked by codeapplied-reviewer · 2026-12-26 IST</sub>"]).ok).toBe(false);
});

test("gate: a held finding needs a stamp on the reviewed head; kept or chose settle it there, fixed needs a fresh review", () => {
  const review = build(536, "x", parseReport(`${bug(1)}\n${bug(2)}`), date);
  const g = gate(536, H, [review]);
  expect(!g.ok && g.why).toContain("findings 1, 2 of the review at 0123456 hold the merge with no decision stamp");
  // kept (it proved wrong) and chose settle on the reviewed head
  expect(gate(536, H, [review, stamp(536, ["1 kept not real", "2 chose keep it"], date, H)])).toMatchObject({ ok: true, links: [] });
  const half = gate(536, H, [review, stamp(536, ["1 kept not real"], date, H)]);
  expect(!half.ok && half.why).toContain("finding 2 of the review at 0123456 holds the merge");
  // fixed on the reviewed head settles nothing: a fix is a new commit, and a new commit needs a review (#1386)
  const fixedHere = gate(536, H, [review, stamp(536, ["1 fixed a", "2 fixed b"], date, H)]);
  expect(!fixedHere.ok && fixedHere.why).toContain("findings 1, 2 of the review at 0123456 hold the merge");
  // a stamp on another head settles nothing for this review
  expect(gate(536, H, [review, stamp(536, ["1 kept x", "2 kept y"], date, H2)]).ok).toBe(false);
  // a stamp posted before the review settles nothing
  expect(gate(536, H, [stamp(536, ["1 kept a", "2 kept b"], date), review]).ok).toBe(false);
  // the fix commits moved the head: a stamp alone never carries the review there (#1339 D1)
  const fixes = stamp(536, ["1 fixed abc1234", "2 fixed abc1234"], date, H2);
  const stale = gate(536, H2, [review, fixes]);
  expect(!stale.ok && stale.why).toContain(`the review covers 0123456, but PR #536's head is fedcba9: the commits after it need a review (a fix review: review-comment.ts build --base ${H})`);
});

// #1339 D1 (the job seeker, 2026-12-28: "yes, C with the cap"): a fix review reads only the commits since the last review.
const H3 = "1111111111111111111111111111111111111111";
test("gate: a fix review stands on the earlier review, link by link, each link handed back for the history check", () => {
  const review = build(536, "x", parseReport(`${bug(1)}\n${bug(2)}`), date);
  const fixes = stamp(536, ["1 fixed abc1234", "2 fixed abc1234"], date, H2);
  const fixReview = build(536, "x", [], date, H2, H);
  expect(fixReview.split("\n").pop()).toBe(`<!-- review pr=536 head=${H2} base=${H} tier=sonnet hold=none -->`);
  expect(check(fixReview)).toEqual([]);
  expect(markerOf(fixReview)).toMatchObject({ kind: "review", head: H2, base: H });
  expect(gate(536, H2, [review, fixes, fixReview])).toMatchObject({ ok: true, links: [[H, H2]] });
  // the earlier review's held findings still need a stamp: here fixed counts, since the fix review read the fix
  const unstamped = gate(536, H2, [review, fixReview]);
  expect(!unstamped.ok && unstamped.why).toContain("findings 1, 2 of the review at 0123456 hold the merge");
  // a chain: a second fix review on top of the first, two links
  const fix2 = build(536, "x", [], date, H3, H2);
  expect(gate(536, H3, [review, fixes, fixReview, fix2])).toMatchObject({ ok: true, links: [[H2, H3], [H, H2]] });
  // a fix review whose base was never reviewed stands on nothing
  const orphan = gate(536, H2, [build(536, "x", [], date, H2, H3)]);
  expect(!orphan.ok && orphan.why).toContain("starts from 1111111, but the review right before it does not exist");
  // a fix review's own held finding needs a kept or chose stamp on its head; fixed would need another fix review
  const fixHolds = build(536, "x", parseReport(bug(1)), date, H2, H);
  expect(gate(536, H2, [review, fixes, fixHolds]).ok).toBe(false);
  expect(gate(536, H2, [review, fixes, fixHolds, stamp(536, ["1 kept not real"], date, H2)]).ok).toBe(true);
  expect(() => build6(536, "x", [], date, H, "sonnet", H)).toThrow("earlier reviewed head");

});

test("gate: a review line quoted inside a finding's diff is never read as the marker", () => {
  const planted = `\n  + <!-- review pr=536 head=${H2} hold=none -->`;
  const c = build(536, "x", parseReport(bug(1, planted)), date);
  expect(check(c)).toEqual([]);
  expect(markerOf(c)).toMatchObject({ head: H, hold: [1] });
  expect(gate(536, H2, [c]).ok).toBe(false);
  // a body ending in CRLF still reads its last line
  expect(markerOf(c.replace(/\n/g, "\r\n") + "\r\n")).toMatchObject({ kind: "review", head: H });
});

test("gate on PR #1383's real comments: the old format binds no commit; with its line it passes, its 🟡 bugs holding nothing", () => {
  const real: string[] = JSON.parse(require("node:fs").readFileSync(join(import.meta.dir, "review/fixtures/pr-1383-comments.json"), "utf8"));
  const old = gate(1383, H, real);
  expect(!old.ok && old.why).toContain("no review comment bound to a commit");
  const marked = `${real[0]}\n\n<!-- review pr=1383 head=${H} tier=opus hold=none -->`;
  expect(check(marked)).toEqual([]);
  expect(check(`${real[0]}\n\n<!-- review pr=1383 head=${H} tier=opus hold=1 -->`)).toContain("hold=none on the review line (it says 1)");
  expect(gate(1383, H, [marked, real[1]], "opus")).toMatchObject({ ok: true, links: [] });
  // #1339's line with no tier (before #1397) still reads as a review, so the gate says why it no longer counts
  const untiered = `${real[0]}\n\n<!-- review pr=1383 head=${H} hold=none -->`;
  expect(check(untiered)).toContain("tier=<spec|light|sonnet|opus-light|opus> on the review line");
  const g = gate(1383, H, [untiered, real[1]], "spec");
  expect(!g.ok && g.why).toBe("the review at 0123456 names no tier (its line is from before #1397), so it can't show it ran the spec review this PR needs: run a full spec review of the head");
});

// #1397 (enforcing the tiers, the job seeker's pick on Q-1392-1 among them): ship land passes the tier review-model.ts picked, and a lighter review is refused.
test("gate (#1397): a review lighter than the PR's tier is refused, the same tier or a heavier one passes", () => {
  const at = (tier: Tier) => build(536, "x", [], date, H, undefined, tier);
  expect(at("spec").split("\n").pop()).toBe(`<!-- review pr=536 head=${H} tier=spec hold=none -->`);
  const spec = gate(536, H, [at("spec")], "sonnet");
  expect(!spec.ok && spec.why).toBe("the review at 0123456 ran the spec tier, but PR #536's files need sonnet: run a full sonnet review of the head");
  expect(gate(536, H, [at("spec")], "opus").ok).toBe(false);
  const sonnet = gate(536, H, [at("sonnet")], "opus");
  expect(!sonnet.ok && sonnet.why).toContain("ran the sonnet tier, but PR #536's files need opus");
  expect(gate(536, H, [at("spec")], "spec")).toMatchObject({ ok: true });
  expect(gate(536, H, [at("sonnet")], "sonnet")).toMatchObject({ ok: true });
  expect(gate(536, H, [at("opus")], "opus")).toMatchObject({ ok: true });
  expect(gate(536, H, [at("opus")], "spec")).toMatchObject({ ok: true });
  // a newer, heavier review of the same head replaces a light one
  expect(gate(536, H, [at("spec"), at("opus")], "opus")).toMatchObject({ ok: true });
  expect(() => gate(536, H, [at("opus")], "skip" as Tier)).toThrow("spec, light, sonnet, opus-light, opus");
  expect(() => build(536, "x", [], date, H, undefined, "haiku" as Tier)).toThrow("spec, light, sonnet, opus-light, opus");
});

test("gate (#1397): every link of a fix-review chain must meet the tier, the full review as well as each fix review", () => {
  const full = (tier: Tier) => build(536, "x", [], date, H, undefined, tier);
  const fix = (tier: Tier) => build(536, "x", [], date, H2, H, tier);
  expect(gate(536, H2, [full("opus"), fix("opus")], "opus")).toMatchObject({ ok: true, links: [[H, H2]] });
  const lightFix = gate(536, H2, [full("opus"), fix("sonnet")], "opus");
  expect(!lightFix.ok && lightFix.why).toBe("the fix review at fedcba9 ran the sonnet tier, but PR #536's files need opus-light on a fix review (opus on the full one): run a full opus review of the head");
  // #1429 (#1425 D9): a fix review runs the light reviewer, opus-light on a protected PR; the full one still runs opus
  expect(gate(536, H2, [full("opus"), fix("opus-light")], "opus")).toMatchObject({ ok: true, links: [[H, H2]] });
  const lightOnFull = gate(536, H2, [full("opus-light"), fix("opus-light")], "opus");
  expect(!lightOnFull.ok && lightOnFull.why).toBe("the earlier review at 0123456 ran the opus-light tier, but PR #536's files need opus: run a full opus review of the head");
  expect(gate(536, H2, [full("light"), fix("light")], "light")).toMatchObject({ ok: true });
  expect(gate(536, H2, [full("opus-light"), fix("opus-light")], "opus-light")).toMatchObject({ ok: true });
  const sonnetLight = gate(536, H2, [full("opus-light"), fix("light")], "opus-light");
  expect(!sonnetLight.ok && sonnetLight.why).toContain("ran the light tier, but PR #536's files need opus-light on a fix review");
  // the fix commits made the PR heavier (a protected file): the earlier, lighter full review no longer stands
  const lightFull = gate(536, H2, [full("sonnet"), fix("opus")], "opus");
  expect(!lightFull.ok && lightFull.why).toBe("the earlier review at 0123456 ran the sonnet tier, but PR #536's files need opus: run a full opus review of the head");
  const untieredFull = `${full("opus").replace(/ tier=opus/, "")}`;
  expect(gate(536, H2, [untieredFull, fix("opus")], "opus").ok).toBe(false);
});

test("the stamp ends with its line; the command line takes --head anywhere and gates from JSON", () => {
  const s = stamp(536, ["2 kept x", "1 fixed abc1234"], date, H2);
  expect(s.split("\n").pop()).toBe(`<!-- review-stamp pr=536 head=${H2} settles=1:fixed,2:kept -->`);
  expect(markerOf(s)).toMatchObject({ kind: "stamp", settles: [{ n: 1, verb: "fixed" }, { n: 2, verb: "kept" }] });
  expect(() => stamp4(536, [], date, H)).toThrow("at least one");
  const script = join(import.meta.dir, "review-comment.ts");
  const st = Bun.spawnSync(["bun", script, "stamp", "536", "1 fixed abc1234", "--head", H2]);
  expect(st.stdout.toString().trim().split("\n").pop()).toBe(`<!-- review-stamp pr=536 head=${H2} settles=1:fixed -->`);
  const review = build(536, "x", parseReport(bug(1)), date);
  const run = (head: string, bodies: string[], tier = "sonnet") => Bun.spawnSync(["bun", script, "gate", "536", head, tier], { stdin: Buffer.from(JSON.stringify(bodies)) });
  const moved = run(H2, [review, st.stdout.toString()]);
  expect(moved.exitCode).toBe(1); // a stamp alone never moves the review (#1339 D1)
  expect(moved.stdout.toString()).toContain("the commits after it need a review");
  const linked = run(H2, [review, st.stdout.toString(), build(536, "x", [], date, H2, H)]);
  expect(linked.exitCode).toBe(0);
  expect(linked.stdout.toString()).toBe(`links ${H}:${H2} reviewed at fedcba9 (fix reviews back to the full one at 0123456)\n`);
  expect(run(H, [build(536, "x", [], date)]).stdout.toString()).toBe("ok reviewed by codeapplied-reviewer at 0123456\n");
  const no = run(H, [review]);
  expect(no.exitCode).toBe(1);
  expect(no.stdout.toString()).toContain("finding 1 of the review at 0123456 holds the merge");
  expect(Bun.spawnSync(["bun", script, "gate", "536", "abc", "sonnet"], { stdin: Buffer.from("[]") }).exitCode).toBe(2);
  // #1397: the tier is required and is a verdict word; a too-light review is exit 1 with why
  const light = run(H, [build(536, "x", [], date, H, undefined, "spec")], "opus");
  expect(light.exitCode).toBe(1);
  expect(light.stdout.toString()).toContain("ran the spec tier, but PR #536's files need opus");
  expect(run(H, [build(536, "x", [], date)], "").exitCode).toBe(2);
  expect(run(H, [build(536, "x", [], date)], "skip").exitCode).toBe(2);
  const bt = Bun.spawnSync(["bun", script, "build", "536", "--head", H, "--what", "x"], { stdin: Buffer.from("review: no findings"), env: runsHome("runs-pr-1406") });
  expect(bt.exitCode).toBe(2);
  expect(bt.stderr.toString()).toContain("--tier <light|opus-light|opus>");
  const bo = Bun.spawnSync(["bun", script, "build", "1406", "--head", D1406, "--tier", "opus", "--what", "x"], { stdin: Buffer.from("review: no findings"), env: runsHome("runs-pr-1406") });
  expect(bo.stdout.toString().trim().split("\n").pop()).toBe(`<!-- review pr=1406 head=${D1406} tier=opus hold=none -->`);
});

// #1386: the security review of PR #1384's first push.
test("a report with a vague Blocks merge, a 🔴 that does not block, or a repeated number is refused", () => {
  expect(() => parseReport(bug(1).replace("Blocks merge: yes", "Blocks merge: probably"))).toThrow("Blocks merge is yes or no");
  expect(() => parseReport(bug(1).replace("Blocks merge: yes", "Blocks merge: no"))).toThrow("is 🔴 fix before merge, so Blocks merge is yes");
  expect(() => parseReport(`${bug(1)}\n${bug(1)}`)).toThrow("finding number 1 is used twice");
  expect(parseReport(bug(1).replace("Blocks merge: yes", "Blocks merge: Yes, it stops the merge"))[0].blocks).toBe(true);
  const c = build(536, "x", parseReport(`${bug(1)}\n${bug(2)}`), date);
  expect(check(c.replace("### 2. 🔴", "### 1. 🔴"))).toContain("each finding number once");
  expect(check(c.replace("🔴 fix before merge · bug · blocks the merge", "🔴 fix before merge · bug · does not block the merge"))).toContain("every 🔴 finding blocking the merge");
});

// #1386, second round (security review of PR #1384 at 0eee10a).
test("a Mark unlike its heading, a 'no' with words after it, or a leading-zero number is refused", () => {
  expect(() => parseReport(bug(1).replace("- Mark: 🔴 fix before merge", "- Mark: 🟡 minor"))).toThrow("does not match its heading");
  expect(() => parseReport(choice(1).replace("Blocks merge: no", "Blocks merge: no, but it should"))).toThrow("Blocks merge is yes or no");
  expect(parseReport(choice(1).replace("Blocks merge: no", "Blocks merge: No."))[0].blocks).toBe(false);
  expect(() => parseReport(bug(1).replace("### 1.", "### 01."))).toThrow("heading");
  expect(() => stamp4(536, ["01 kept x"], date, H)).toThrow("leading zero");
  const c = build(536, "x", parseReport(`${bug(1)}\n${bug(2)}`), date);
  expect(check(c.replace("### 2. 🔴", "### 02. 🔴"))).toContain("finding numbers with no leading zero");
  expect(check(c.replace("### 2. 🔴", "### 02. 🔴"))).not.toContain("each finding number once");
  expect(check(c.replace("### 2. 🔴", "### 1. 🔴"))).toContain("each finding number once");
  // the status line must sit under its own heading with the heading's mark
  expect(check(c.replace("### 2. 🔴", "### 2. 🟡"))).toContain("finding 2's status line with its heading's mark 🟡");
  expect(check(c.replace(/(### 2\. 🔴 .*)\n.*\n/, "$1\n\n"))).toContain("a status line under finding 2");
});

// #1386 rows 13-15 (security review of PR #1384 at 19cae85).
test("gate: a stamp answers only its own review, a fixed counts only on the fix review's head, and no review is skipped", () => {
  const H3 = "1111111111111111111111111111111111111111";
  const r0 = build(536, "x", parseReport(bug(1)), date, H);         // full review at H holds 1
  const r1 = build(536, "x", parseReport(bug(1)), date, H2, H);     // fix review at H2 holds its own 1
  const r2 = build(536, "x", [], date, H3, H2);                    // fix review at H3
  // row 13: one "1 fixed" (for r1, posted on H3) must not also settle r0's finding 1
  const one = gate(536, H3, [r0, r1, stamp(536, ["1 fixed abc"], date, H3), r2]);
  expect(!one.ok && one.why).toContain("finding 1 of the review at 0123456 holds the merge");
  // each answered in its own window: r0's before r1 (on H2), r1's before r2 (on H3)
  const both = [r0, stamp(536, ["1 fixed abc"], date, H2), r1, stamp(536, ["1 fixed def"], date, H3), r2];
  expect(gate(536, H3, both)).toMatchObject({ ok: true, links: [[H2, H3], [H, H2]] });
  // row 14: a fixed on an unrelated head settles nothing, nor one posted after the fix review
  expect(gate(536, H2, [r0, stamp(536, ["1 fixed abc"], date, H3), build(536, "x", [], date, H2, H)]).ok).toBe(false);
  expect(gate(536, H2, [r0, build(536, "x", [], date, H2, H), stamp(536, ["1 fixed abc"], date, H2)]).ok).toBe(false);
  // the review finder's case: one stamp on the new head, a fix and a keep together, settles both
  const two = build(536, "x", parseReport(`${bug(1)}\n${bug(2)}`), date, H);
  expect(gate(536, H2, [two, stamp(536, ["1 fixed abc", "2 kept not real"], date, H2), build(536, "x", [], date, H2, H)]).ok).toBe(true);
  // row 15: a fix review can't skip the review posted right before it
  const skip = gate(536, H3, [build(536, "x", [], date, H), r1, build(536, "x", [], date, H3, H)]);
  expect(!skip.ok && skip.why).toContain("starts from 0123456, but the review right before it covers fedcba9");
});

// #1407, #1410: build checks the typed tier against the reviewer runs Claude Code saved. The fixtures are real runs,
// trimmed, with the review line added on top of each brief (those runs predate it).
test("runs (#1407): PR #1406's real Opus runs meet opus, and a lighter typed tier too", () => {
  const runs = readRuns(join(FIX, "runs-pr-1406"));
  expect(runs.map((r) => r.type).sort()).toEqual([CHECK, CODE, SPEC].sort());
  expect(roundOf(runs, 1406, D1406)).toHaveLength(3);
  for (const tier of ["opus", "sonnet", "spec"] as const) expect(runsCheck(runs, 1406, D1406, tier).ok).toBe(true);
  const ok = runsCheck(runs, 1406, D1406, "opus");
  expect(ok.ok && ok.note).toContain("the code finder a283d9526c5f5096e on claude-opus-5-5");
  const spec = runsCheck(runs, 1406, D1406, "spec");
  expect(spec.ok && spec.note).not.toContain("the code finder");
});

test("runs (#1407): a typed opus on PR #1402's real Sonnet runs stops, naming each light run", () => {
  const runs = readRuns(join(FIX, "runs-pr-1402"));
  expect(runsCheck(runs, 1402, A1402, "sonnet").ok).toBe(true);
  const r = runsCheck(runs, 1402, A1402, "opus");
  expect(r.ok).toBe(false);
  if (r.ok) return;
  expect(r.why).toContain("needs the code finder and the spec finder and the checker on opus");
  expect(r.why).toContain("the code finder run a9a591a4e0d1da1e2 ran on claude-sonnet-5-5");
});

test("runs (#1410): the round is the review line's PR, head and base only; a brief without the line counts for none", () => {
  const runs = readRuns(join(FIX, "runs-pr-1406"));
  expect(roundOf(runs, 1406, A1402)).toHaveLength(0);
  expect(roundOf(runs, 140, D1406)).toHaveLength(0);
  // a full review's runs never back a fix review, nor a fix review's runs a full one, nor its base its head
  expect(roundOf(runs, 1406, D1406, A1402)).toHaveLength(0);
  const fix = runs.map((r) => ({ ...r, line: { pr: 1406, head: A1402, base: D1406 } }));
  expect(roundOf(fix, 1406, A1402)).toHaveLength(0);
  expect(roundOf(fix, 1406, D1406)).toHaveLength(0);
  expect(runsCheck(fix, 1406, A1402, "opus", D1406).ok).toBe(true);
  const none = runsCheck(fix, 1406, A1402, "opus");
  expect(!none.ok && none.why).toContain(`each brief must open with the line 'review: PR #1406 head ${A1402} full'`);
  // the line must be the brief's first line, exactly; a sha elsewhere in the brief counts for nothing
  const read = (content: string) => lineOf([{ type: "user", message: { content } }]);
  expect(read(`review: PR #1406 head ${D1406} full\nrepo: here`)).toEqual({ pr: 1406, head: D1406 });
  expect(read(`review: PR #1406 head ${A1402} base ${D1406}`)).toEqual({ pr: 1406, head: A1402, base: D1406 });
  expect(read(`repo: here\nreview: PR #1406 head ${D1406} full`)).toBeNull();
  expect(read(`repo: here\nPR: #1406 (navigator), reviewed head ${D1406}, base origin/main. Full review`)).toBeNull();
  expect(read(`review: PR #1406 head ${D1406.slice(0, 7)} full`)).toBeNull();
  expect(read(`review: PR #1406 head ${D1406}`)).toBeNull();
});

test("runs (#1410): a checker that started before a finder's run ended judged no finds of it, so it never counts", () => {
  const real = readRuns(join(FIX, "runs-pr-1406"));
  const code = real.find((r) => r.type === CODE)!;
  const checker = real.find((r) => r.type === CHECK)!;
  // the slipped code finder's redo ends after the only checker started
  const slip: Run = { ...code, id: "slipped", models: ["claude-sonnet-5-5"] };
  const redo: Run = { ...code, id: "redo", start: checker.start + 1, end: checker.start + 2 };
  const stale = runsCheck([slip, redo, ...real.filter((r) => r !== code)], 1406, D1406, "opus");
  expect(!stale.ok && stale.why).toContain("has no checker run that started after every run of the code finder and the spec finder had ended");
  expect(!stale.ok && stale.why).toContain("run the checker again");
  const again: Run = { ...checker, id: "checker2", start: redo.end + 1, end: redo.end + 2 };
  const fresh = runsCheck([slip, redo, ...real.filter((r) => r !== code), again], 1406, D1406, "opus");
  expect(fresh.ok && fresh.note).toContain("the code finder redo on claude-opus-5-5");
  expect(fresh.ok && fresh.note).toContain("the checker checker2");
  expect(fresh.ok && fresh.note).toContain("redone after a slip: the code finder run slipped ran on claude-sonnet-5-5");
});

test("runs (#1407): an unfinished, empty or unknown-model run never counts, and a good redo still passes beside it", () => {
  const real = readRuns(join(FIX, "runs-pr-1406"));
  const code = real.find((r) => r.type === CODE)!;
  const others = real.filter((r) => r !== code);
  const only = (r: Run) => runsCheck([r, ...others], 1406, D1406, "opus");
  const unfinished = only({ ...code, finished: false });
  expect(!unfinished.ok && unfinished.why).toContain(`the code finder run ${code.id} did not finish`);
  const empty = only({ ...code, models: [] });
  expect(!empty.ok && empty.why).toContain("has no reply");
  const odd = only({ ...code, models: ["<synthetic>"] });
  expect(!odd.ok && odd.why).toContain("answered on '<synthetic>', a model this check can't rank");
  const redone = runsCheck([{ ...code, id: "synth", models: ["claude-opus-5-5", "<synthetic>"], end: code.end - 1 }, ...real], 1406, D1406, "opus");
  expect(redone.ok && redone.note).toContain("redone after a slip: the code finder run synth answered on '<synthetic>'");
});

test("runs (#1407): a missing folder, a run with no .jsonl, a broken line or no time stops loudly; other agents are skipped", () => {
  expect(() => readRuns(join(FIX, "no-such-folder"))).toThrow("no saved reviewer runs");
  const dir = temp();
  writeFileSync(join(dir, "agent-x1.meta.json"), JSON.stringify({ agentType: "Explore", finished: true }));
  expect(readRuns(dir)).toEqual([]);
  writeFileSync(join(dir, "agent-x2.meta.json"), JSON.stringify({ agentType: CHECK, finished: true }));
  expect(() => readRuns(dir)).toThrow("can't read");
  writeFileSync(join(dir, "agent-x2.jsonl"), '{"type":"user","message":{"content":"PR #1"}}\n{"type":"assist');
  expect(() => readRuns(dir)).toThrow("the run file of the checker run x2");
  writeFileSync(join(dir, "agent-x2.jsonl"), '{"type":"user","message":{"content":"PR #1"}}\n');
  expect(() => readRuns(dir)).toThrow("has no brief with a time");
  writeFileSync(join(dir, "agent-x2.jsonl"), '{"type":"user","timestamp":"2026-12-29T00:00:00Z","message":{"content":"PR #1"}}\n');
  expect(readRuns(dir)).toHaveLength(1);
  writeFileSync(join(dir, "agent-x3.meta.json"), "{not json");
  expect(() => readRuns(dir)).toThrow("can't read");
});

test("runs (#1407): the chat's folder comes from CLAUDE_CODE_SESSION_ID under HOME; none set or none there stops", () => {
  const env = runsHome("runs-pr-1406");
  expect(runsDirs(env)).toHaveLength(1);
  expect(() => runsDirs({ HOME: env.HOME })).toThrow("CLAUDE_CODE_SESSION_ID is not set");
  expect(() => runsDirs({ HOME: env.HOME, CLAUDE_CODE_SESSION_ID: "../x" })).toThrow("CLAUDE_CODE_SESSION_ID is not set");
  expect(() => runsDirs({ HOME: env.HOME, CLAUDE_CODE_SESSION_ID: "another" })).toThrow("no saved reviewer runs for this chat");
});

test("build (#1407): a typed tier or scope the saved runs don't back is exit 2 with why, and nothing on stdout to post", () => {
  const script = join(import.meta.dir, "review-comment.ts");
  const typed = (pr: string, head: string, tier: string, fixture: string, more: string[] = []) =>
    Bun.spawnSync(["bun", script, "build", pr, "--head", head, "--tier", tier, "--what", "x", ...more], { stdin: Buffer.from("review: no findings"), env: runsHome(fixture) });
  const light = typed("1402", A1402, "opus", "runs-pr-1402");
  expect(light.exitCode).toBe(2);
  expect(light.stdout.toString()).toBe("");
  expect(light.stderr.toString()).toContain("ran on claude-sonnet-5-5");
  const ok = typed("1402", A1402, "sonnet", "runs-pr-1402");
  expect(ok.exitCode).toBe(0);
  expect(ok.stderr.toString()).toContain("runs checked for the sonnet review of PR #1402 at a293e51 (a full review)");
  const other = typed("1402", A1402, "sonnet", "runs-pr-1406");
  expect(other.exitCode).toBe(2);
  expect(other.stderr.toString()).toContain("no saved reviewer run of PR #1402");
  // full-review runs typed as a fix review: refused
  const asFix = typed("1406", D1406, "opus", "runs-pr-1406", ["--base", A1402]);
  expect(asFix.exitCode).toBe(2);
  expect(asFix.stderr.toString()).toContain(`'review: PR #1406 head ${D1406} base ${A1402}'`);
  const noSession = Bun.spawnSync(["bun", script, "build", "1406", "--head", D1406, "--tier", "opus", "--what", "x"], {
    stdin: Buffer.from("review: no findings"),
    env: { ...runsHome("runs-pr-1406"), CLAUDE_CODE_SESSION_ID: "" },
  });
  expect(noSession.exitCode).toBe(2);
  expect(noSession.stderr.toString()).toContain("CLAUDE_CODE_SESSION_ID is not set");
});

test("runs (PR #1408 review, finding 1): a real run's start is its brief, not the older attachment line before it", () => {
  const runs = readRuns(join(FIX, "runs-pr-1408"));
  expect(runs).toHaveLength(3);
  // every live run opens with an attachment line stamped 10:32:42, the main chat's time, before any of them began
  for (const r of runs) expect(new Date(r.start).toISOString() > "2026-12-29T10:45").toBe(true);
  const ok = runsCheck(runs, 1408, E1408, "opus");
  expect(ok.ok && ok.note).toContain("the checker a4e732eae01f65976 on claude-opus-5-5");
});

test("runs (PR #1408 review, finding 2): the checker judged the newest finder runs, so each must be good and end first", () => {
  const real = readRuns(join(FIX, "runs-pr-1408"));
  const code = real.find((r) => r.type === CODE)!;
  const checker = real.find((r) => r.type === CHECK)!;
  // a good run, then a lighter rerun, then the checker: the checker read the light report
  const light: Run = { ...code, id: "light", models: ["claude-sonnet-5-5"], end: code.end + 1 };
  const r1 = runsCheck([...real, light], 1408, E1408, "opus");
  expect(!r1.ok && r1.why).toContain("the newest run of the code finder (light)");
  expect(!r1.ok && r1.why).toContain("run that finder again on the opus tier's model, then the checker");
  // a second good run ending after the checker started: the checker never saw it
  const late: Run = { ...code, id: "late", start: checker.start + 1, end: checker.start + 2 };
  const r2 = runsCheck([...real, late], 1408, E1408, "opus");
  expect(!r2.ok && r2.why).toContain("never resume a finder once the checker is dispatched");
});

test("runs (PR #1408 reviews): an unfinished run still being written is skipped and named; a finished one never is", () => {
  const dir = temp();
  cpSync(join(FIX, "runs-pr-1408"), dir, { recursive: true });
  const at = (t: string) => '{"type":"user","timestamp":"2026-12-29T' + t + 'Z","message":{"content":"review: PR #9 head ' + D1406 + ' full"}}';
  // another PR's agents, starting now: a meta file with no .jsonl; a .jsonl with only its attachment line; a broken last line
  writeFileSync(join(dir, "agent-z1.meta.json"), JSON.stringify({ agentType: CODE, finished: false }));
  writeFileSync(join(dir, "agent-z2.meta.json"), JSON.stringify({ agentType: SPEC, finished: false }));
  writeFileSync(join(dir, "agent-z2.jsonl"), '{"type":"attachment","timestamp":"2026-12-29T10:32:42.664Z"}\n');
  writeFileSync(join(dir, "agent-z3.meta.json"), JSON.stringify({ agentType: CHECK, finished: false }));
  writeFileSync(join(dir, "agent-z3.jsonl"), at("11:00:00") + '\n{"type":"assist');
  const skipped: string[] = [];
  const runs = readRuns(dir, skipped);
  expect(runs.map((r) => r.id).sort()).toEqual(["a4e732eae01f65976", "a8c8587348fad3470", "ae504cb7ade51df94", "z3"]);
  expect(skipped).toEqual([
    "the code finder run z1 (unfinished, no run file yet)",
    "the spec finder run z2 (unfinished, no brief yet)",
    "the checker run z3 (unfinished, its last line half-written)",
  ]);
  expect(runsCheck(runs, 1408, E1408, "opus").ok).toBe(true);
  // finished (#1411 bug 1): a cut-off last line of another PR's run no longer stops the build; one in the round is refused
  writeFileSync(join(dir, "agent-z3.meta.json"), JSON.stringify({ agentType: CHECK, finished: true }));
  const fin = readRuns(dir);
  expect(runsCheck(fin, 1408, E1408, "opus").ok).toBe(true);
  const own = runsCheck(fin, 9, D1406, "opus");
  expect(!own.ok && own.why).toContain("has a cut-off last line");
  expect(!own.ok && own.why).toContain("the checker run z3");
  writeFileSync(join(dir, "agent-z3.jsonl"), at("11:00:00") + "\n");
  writeFileSync(join(dir, "agent-z2.meta.json"), JSON.stringify({ agentType: SPEC, finished: true }));
  expect(() => readRuns(dir)).toThrow("the run file of the spec finder run z2, has no brief with a time");
  writeFileSync(join(dir, "agent-z2.jsonl"), at("11:00:00") + "\n");
  writeFileSync(join(dir, "agent-z1.meta.json"), JSON.stringify({ agentType: CODE, finished: true }));
  expect(() => readRuns(dir)).toThrow("the run file of the code finder run z1");
  // a broken middle line is never a run still writing
  writeFileSync(join(dir, "agent-z1.meta.json"), JSON.stringify({ agentType: CODE, finished: false }));
  writeFileSync(join(dir, "agent-z1.jsonl"), at("11:00:00") + '\n{"type":"assist\n{"type":"user","timestamp":"2026-12-29T11:00:01Z"}');
  expect(() => readRuns(dir)).toThrow("can't read line 2 of");
});

test("runs (fix review of PR #1408, finding 4): an unfinished newest finder run in the round is refused, not skipped", () => {
  const dir = temp();
  cpSync(join(FIX, "runs-pr-1408"), dir, { recursive: true });
  writeFileSync(join(dir, "agent-z4.meta.json"), JSON.stringify({ agentType: SPEC, finished: false }));
  const brief = '{"type":"user","timestamp":"2026-12-29T10:47:00Z","message":{"content":"review: PR #1408 head ' + E1408 + ' full"}}';
  writeFileSync(join(dir, "agent-z4.jsonl"), brief + '\n{"type":"user","timestamp":"2026-12-29T10:48:00Z"}\n{"type":"assist');
  const r = runsCheck(readRuns(dir), 1408, E1408, "opus");
  expect(!r.ok && r.why).toContain("the newest run of the spec finder (z4)");
  expect(!r.ok && r.why).toContain("the spec finder run z4 did not finish");
});

test("runs (fix review of PR #1408, finding 2): a lighter checker rerun after a good one is refused; its report is the one posted", () => {
  const real = readRuns(join(FIX, "runs-pr-1408"));
  const checker = real.find((r) => r.type === CHECK)!;
  const rerun: Run = { ...checker, id: "c2", models: ["claude-sonnet-5-5"], start: checker.end + 1, end: checker.end + 2 };
  const r = runsCheck([...real, rerun], 1408, E1408, "opus");
  expect(!r.ok && r.why).toContain("the newest checker run (c2)");
  expect(!r.ok && r.why).toContain("the checker run c2 ran on claude-sonnet-5-5");
  // a good checker rerun after a slipped one passes, as for the finders (D2)
  const redo: Run = { ...checker, id: "c3", start: rerun.end + 1, end: rerun.end + 2 };
  const ok = runsCheck([...real, rerun, redo], 1408, E1408, "opus");
  expect(ok.ok && ok.note).toContain("the checker c3 on claude-opus-5-5");
});

test("build (fix review of PR #1408, finding 1): the runs skipped as still being written are named on stderr", () => {
  const env = runsHome("runs-pr-1408");
  const dir = join(env.HOME!, ".claude", "projects", "-home-joy-navigator", SID, "subagents");
  writeFileSync(join(dir, "agent-z1.meta.json"), JSON.stringify({ agentType: CODE, finished: false }));
  const b = Bun.spawnSync(["bun", join(import.meta.dir, "review-comment.ts"), "build", "1408", "--head", E1408, "--tier", "opus", "--what", "x"], { stdin: Buffer.from("review: no findings"), env });
  expect(b.exitCode).toBe(0);
  expect(b.stderr.toString()).toContain("; skipped: the code finder run z1 (unfinished, no run file yet)");
});

test("runs (#1411 bug 3): an unfinished run whose brief is half-written is named once", () => {
  const dir = temp();
  cpSync(join(FIX, "runs-pr-1408"), dir, { recursive: true });
  writeFileSync(join(dir, "agent-y1.meta.json"), JSON.stringify({ agentType: CODE, finished: false }));
  writeFileSync(join(dir, "agent-y1.jsonl"), '{"type":"attachment","timestamp":"2026-12-29T10:32:42.664Z"}\n{"type":"user","timest');
  const skipped: string[] = [];
  readRuns(dir, skipped);
  expect(skipped).toEqual(["the code finder run y1 (unfinished, its brief half-written)"]);
});

test("runs (review of PR #1419): a cut-off finished run is a slip a redo clears; one whose brief was cut off is skipped and named", () => {
  const dir = temp();
  cpSync(join(FIX, "runs-pr-1408"), dir, { recursive: true });
  const brief = (t: string) => '{"type":"user","timestamp":"2026-12-29T' + t + 'Z","message":{"content":"review: PR #1408 head ' + E1408 + ' full"}}';
  // code-1: a finished checker of this round, cut off, then a good redo of it: the redo counts
  const real = readRuns(dir);
  const good = real.find((r) => r.type === CHECK)!;
  writeFileSync(join(dir, "agent-w1.meta.json"), JSON.stringify({ agentType: CHECK, finished: true }));
  writeFileSync(join(dir, "agent-w1.jsonl"), brief("10:20:00") + '\n{"type":"assist');
  const at1020 = new Date("2026-12-29T10:20:00Z"); // a cut-off run ends at its file's last-changed time (round 2, find 4)
  utimesSync(join(dir, "agent-w1.jsonl"), at1020, at1020);
  const r = readRuns(dir);
  expect(r.find((x) => x.id === "w1")?.cutOff).toContain("agent-w1.jsonl");
  const ok = runsCheck(r, 1408, E1408, "opus");
  expect(ok.ok && ok.note).toContain(`the checker ${good.id}`);
  expect(ok.ok && ok.note).toContain("the checker run w1 has a cut-off last line");
  // ...but a cut-off checker that is the newest is refused, loudly
  const late: Run[] = real.concat({ ...good, id: "w2", start: good.end + 1, end: good.end + 2, cutOff: "x.jsonl" });
  const bad = runsCheck(late, 1408, E1408, "opus");
  expect(!bad.ok && bad.why).toContain("the checker run w2 has a cut-off last line");
  // code-2 and code-4: a finished run whose cut-off line was its brief, or its only line, can name no round
  const skipped: string[] = [];
  writeFileSync(join(dir, "agent-w3.meta.json"), JSON.stringify({ agentType: SPEC, finished: true }));
  writeFileSync(join(dir, "agent-w3.jsonl"), '{"type":"attachment","timestamp":"2026-12-29T10:32:42.664Z"}\n{"type":"user","timest');
  writeFileSync(join(dir, "agent-w4.meta.json"), JSON.stringify({ agentType: CODE, finished: true }));
  writeFileSync(join(dir, "agent-w4.jsonl"), '{"type":"user","timest');
  const runs = readRuns(dir, skipped);
  expect(runs.some((x) => x.id === "w3" || x.id === "w4")).toBe(false);
  expect(skipped).toEqual([
    "the spec finder run w3 (finished, its brief half-written: its round can't be read)",
    "the code finder run w4 (finished, its brief half-written: its round can't be read)",
  ]);
  expect(runsCheck(runs, 1408, E1408, "opus").ok).toBe(true);
  // code-3: an unfinished run whose cut line was not a brief is not called a half-written brief
  writeFileSync(join(dir, "agent-w5.meta.json"), JSON.stringify({ agentType: CODE, finished: false }));
  writeFileSync(join(dir, "agent-w5.jsonl"), '{"type":"attachment","timestamp":"2026-12-29T10:32:42.664Z"}\n{"type":"attachment","timest');
  const s2: string[] = [];
  readRuns(dir, s2);
  expect(s2).toContain("the code finder run w5 (unfinished, no brief yet)");
});

test("runs (fix review of PR #1419, round 2): which finished cut-off runs are skipped, which stop the build, and when a cut-off run ends", () => {
  const dir = temp();
  cpSync(join(FIX, "runs-pr-1408"), dir, { recursive: true });
  const att = '{"type":"attachment","timestamp":"2026-12-29T10:32:42.664Z"}';
  const fin = (id: string, text: string, finished = true) => {
    writeFileSync(join(dir, `agent-${id}.meta.json`), JSON.stringify({ agentType: SPEC, finished }));
    writeFileSync(join(dir, `agent-${id}.jsonl`), text);
  };
  // find 3: a real line writes "type" late, so a brief cut early has no type to show; still its brief
  const skipped: string[] = [];
  fin("v1", att + '\n{"parentUuid":null,"isSidechain":true,"userType":"external","cwd":"/ho');
  readRuns(dir, skipped);
  expect(skipped).toEqual(["the spec finder run v1 (finished, its brief half-written: its round can't be read)"]);
  // find 2: a cut line that shows it is not a brief, with no brief anywhere, stops loudly
  fin("v1", att + '\n{"type":"assistant","timest');
  expect(() => readRuns(dir)).toThrow("has no brief with a time");
  // find 5: a cut brief that already shows its review line may be this round's: stop, never skip
  fin("v1", att + '\n{"type":"user","message":{"content":"review: PR #1408 head ');
  expect(() => readRuns(dir, [], 1408)).toThrow("may still be the review line of PR #1408");
  // round 3: another PR's cut brief, even with its number in full, is skipped; so is one cut before its number if it can't be this PR's
  fin("v1", att + '\n{"type":"user","message":{"content":"review: PR #999 head ');
  expect(readRuns(dir, [], 1408).some((r) => r.id === "v1")).toBe(false);
  // ...but a brief cut inside the first words, or inside this PR's number, may be this PR's: stop
  fin("v1", att + '\n{"type":"user","message":{"content":"review: PR ');
  expect(() => readRuns(dir, [], 1408)).toThrow("may still be the review line");
  fin("v1", att + '\n{"type":"user","message":{"content":"review: PR #14');
  expect(() => readRuns(dir, [], 1408)).toThrow("may still be the review line");
  // a cut line of another kind (system, progress) is no brief: stop
  fin("v1", att + '\n{"type":"system","timest');
  expect(() => readRuns(dir, [], 1408)).toThrow("has no brief with a time");
  // a type cut inside its own word is still a possible brief
  fin("v1", att + '\n{"type":"us');
  expect(readRuns(dir, [], 1408).some((r) => r.id === "v1")).toBe(false);
  // find 4: a cut-off run ends at its file's last-changed time, not at its last readable line
  const brief = '{"type":"user","timestamp":"2026-12-29T10:00:00Z","message":{"content":"review: PR #9 head ' + D1406 + ' full"}}';
  fin("v1", brief + '\n{"type":"assist');
  const later = new Date("2026-12-29T12:00:00Z");
  utimesSync(join(dir, "agent-v1.jsonl"), later, later);
  expect(readRuns(dir).find((r) => r.id === "v1")?.end).toBe(later.getTime());
});

test("#1429: the tier order, lightest first; a review passes for any tier at or below its own", () => {
  expect([...TIERS]).toEqual(["spec", "light", "sonnet", "opus-light", "opus"]);
  const at = (tier: Tier) => build(536, "x", [], date, H, undefined, tier);
  expect(markerOf(at("opus-light"))).toMatchObject({ kind: "review", tier: "opus-light" });
  expect(markerOf(at("light"))).toMatchObject({ kind: "review", tier: "light" });
  expect(gate(536, H, [at("light")], "light")).toMatchObject({ ok: true });
  expect(gate(536, H, [at("sonnet")], "light")).toMatchObject({ ok: true }); // a full sonnet review covers light
  expect(gate(536, H, [at("light")], "opus-light").ok).toBe(false);
  expect(gate(536, H, [at("opus-light")], "opus").ok).toBe(false);
  expect(gate(536, H, [at("spec")], "light").ok).toBe(false);
  expect(fixTier("opus")).toBe("opus-light");
  expect(fixTier("light")).toBe("light");
});

// #1429: the light review's runs, cut down from real #1428 test runs (session 0fe09173), kept here rather than in a
// fixtures folder so PR 1 holds only protected files and their tests: the metas are verbatim, each run keeps its
// first line's, brief's and replies' times and models. /code-review on rt-1395 twice, once with its real branch-name
// target and once with the brief's first line changed to the range form; the spec finder's PR #1395 run, its review
// line changed to PR #1429's.
const CR_META = { agentType: "general-purpose", isBuiltIn: true, description: "/code-review high rt-1395", name: "code-review", spawnDepth: 1, requestShape: "background", requestNonInteractive: true, model: "claude-sonnet-5-5", modelNotNamed: true, pickedEffortModel: "claude-opus-5-5", finished: true };
const SPEC_META = { agentType: "yaarjoy-navi-pr-spec-review", isBuiltIn: false, launchedOnNamedModel: true, description: "Candidate c spec finder on 1395", toolUseId: "toolu_01SWFb7LqxmEbyMEHr49AvFJ", spawnDepth: 1, requestShape: "background", requestNonInteractive: true, model: "opus", pickedEffortModel: "claude-opus-5-5", finished: true };
function lightRuns(B: string, H: string): string {
  const dir = temp();
  const run = (id: string, meta: object, brief: string, times: [string, string, string, string], model: string) => {
    writeFileSync(join(dir, `agent-${id}.meta.json`), JSON.stringify(meta) + "\n");
    const [first, user, reply, last] = times;
    writeFileSync(join(dir, `agent-${id}.jsonl`), [
      { type: "attachment", timestamp: first, agentId: id, isSidechain: true },
      { type: "user", timestamp: user, agentId: id, isSidechain: true, message: { role: "user", content: `${brief}\n\nIf that target is a branch, tag, commit or range that is not checked out here, read it in place through git` } },
      { type: "assistant", timestamp: reply, agentId: id, isSidechain: true, message: { role: "assistant", model, content: [{ type: "text", text: "(cut)" }] } },
      { type: "assistant", timestamp: last, agentId: id, isSidechain: true, message: { role: "assistant", model, content: [{ type: "text", text: "(cut)" }] } },
    ].map((l) => JSON.stringify(l)).join("\n") + "\n");
  };
  // Claude Code writes this beside a forked /code-review run (verbatim from run a9698dae4e7273d67).
  const forked = (id: string) => writeFileSync(join(dir, `agent-${id}.forked-skill.json`), JSON.stringify({ skillName: "code-review", attributionName: "code-review", originalCwd: "/home/joy/navigator/.claude/worktrees/issue-1428-reviewer-test", launchAllowedTools: [], launchDisallowedTools: [], heldNoRules: true, effort: "high" }) + "\n");
  forked("cr0branch");
  forked("cr1range");
  const cr: [string, string, string, string] = ["2026-12-30T23:52:16.140Z", "2026-12-31T00:12:24.550Z", "2026-12-31T00:12:26.166Z", "2026-12-31T00:12:51.047Z"];
  run("cr0branch", CR_META, "Review target: `rt-1395`", cr, "claude-sonnet-5-5");
  run("cr1range", CR_META, `Review target: \`${B}..${H}\``, cr, "claude-sonnet-5-5");
  run("spec1light", SPEC_META, `review: PR #1429 head ${H} full`, ["2026-12-30T23:52:16.140Z", "2026-12-31T00:12:24.386Z", "2026-12-31T00:12:26.588Z", "2026-12-31T00:13:06.244Z"], "claude-opus-5-5");
  return dir;
}

test("#1429: a light review needs /code-review on the PR's range and the spec finder, no checker", () => {
  const B = "1".repeat(40), H = "2".repeat(40), OTHER = "3".repeat(40);
  const skipped: string[] = [];
  const runs = readRuns(lightRuns(B, H), skipped, 1429);
  expect(skipped).toEqual([]);
  expect(runs.map((r) => [r.id, r.type]).sort()).toEqual([["cr0branch", "code-review"], ["cr1range", "code-review"], ["spec1light", SPEC]]);
  expect(runs.find((r) => r.id === "cr0branch")!.line).toBeNull(); // a branch name binds no range (#1428's slip)
  expect(runs.find((r) => r.id === "cr1range")!.line).toEqual({ pr: null, head: H, base: B });
  expect(runs.find((r) => r.id === "cr1range")!.models).toContain("claude-sonnet-5-5");
  const ok = runsCheck(runs, 1429, H, "light", undefined, B);
  expect(ok).toMatchObject({ ok: true });
  expect(ok.ok && ok.note).toContain("/code-review cr1range on claude-sonnet-5-5");
  // no merge base given, or another one: the /code-review run is not this round's
  expect(runsCheck(runs, 1429, H, "light")).toMatchObject({ ok: false });
  const wrong = runsCheck(runs, 1429, H, "light", undefined, OTHER);
  expect(!wrong.ok && wrong.why).toContain("needs /code-review on sonnet or heavier");
  // a fix review from B: the spec finder's line says full, so it is not that round's
  const fix = runsCheck(runs, 1429, H, "light", B);
  expect(!fix.ok && fix.why).toContain("needs the spec finder");
  // opus-light needs our code finder, not /code-review; the full tiers still need the checker
  expect(runsCheck(runs, 1429, H, "opus-light")).toMatchObject({ ok: false });
  const full = runsCheck(runs, 1429, H, "sonnet");
  expect(!full.ok && full.why).toContain("the code finder and the checker");
});

test("#1429: only Claude Code's bundled /code-review at high counts, read from the skill file it writes (review of PR #1440, finding 5)", () => {
  const meta = { agentType: "general-purpose", isBuiltIn: true, name: "code-review", description: "/code-review high 1111..2222" };
  const forked = { skillName: "code-review", effort: "high" };
  expect(isCodeReview(meta, forked)).toBe(true);
  expect(isCodeReview(meta, { ...forked, effort: "medium" })).toBe(false);
  expect(isCodeReview(meta, null)).toBe(false); // a plain Agent call labelled like it: no skill file
  expect(isCodeReview({ ...meta, isBuiltIn: false }, forked)).toBe(false);
  expect(isCodeReview({ ...meta, agentType: "Explore" }, forked)).toBe(false);
  // In a folder: the labelled look-alike is skipped, and a Haiku helper started during the real run makes it a slip.
  const B = "1".repeat(40), H = "2".repeat(40);
  const dir = lightRuns(B, H);
  rmSync(join(dir, "agent-cr1range.forked-skill.json"));
  expect(readRuns(dir, [], 1429).some((r) => r.id === "cr1range")).toBe(false);
  const dir2 = lightRuns(B, H);
  writeFileSync(join(dir2, "agent-helper1.meta.json"), JSON.stringify({ agentType: "general-purpose", isBuiltIn: true, spawnDepth: 2, finished: true }) + "\n");
  writeFileSync(join(dir2, "agent-helper1.jsonl"), JSON.stringify({ type: "assistant", timestamp: "2026-12-31T00:12:30.000Z", message: { role: "assistant", model: "claude-haiku-5-5", content: [] } }) + "\n");
  const slip = runsCheck(readRuns(dir2, [], 1429), 1429, H, "light", undefined, B);
  expect(!slip.ok && slip.why).toContain("ran on claude-haiku-5-5");
});

test("#1429 (review of PR #1440, finding 1): build reads a light review's merge base in the PR's own checkout", () => {
  const g = (dir: string, ...a: string[]) => {
    const r = Bun.spawnSync(["git", "-C", dir, ...a], { env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" } });
    return r.stdout.toString().trim();
  };
  // A second repo standing in for claude-config: its head is in no other clone.
  const other = temp();
  g(other, "init", "-q");
  g(other, "commit", "-q", "--allow-empty", "-m", "main");
  const base = g(other, "rev-parse", "HEAD");
  g(other, "update-ref", "refs/remotes/origin/main", base);
  g(other, "commit", "-q", "--allow-empty", "-m", "the PR");
  const head = g(other, "rev-parse", "HEAD");
  expect(mergeBase(head, other)).toBe(base);
  const lone = temp();
  g(lone, "init", "-q");
  expect(() => mergeBase(head, lone)).toThrow(`can't read the merge base of origin/main and ${head} in ${lone}`);
});
