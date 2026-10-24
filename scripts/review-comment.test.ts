import { test, expect } from "bun:test";
import { join } from "node:path";
import { build, check, optionsOf, parseReport, stamp } from "./review-comment";
import { boxes, parseChoice, status } from "./choices";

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
  const ok = Bun.spawnSync(["bun", script, "build", "536", "--what", "x"], { stdin: Buffer.from(bug(1)) });
  expect(ok.exitCode).toBe(0);
  expect(ok.stdout.toString()).toContain("Nothing for you to decide");
  const bad = Bun.spawnSync(["bun", script, "build", "536", "--what", "x"], { stdin: Buffer.from(bug(1).replace("- Kind: bug\n", "")) });
  expect(bad.exitCode).toBe(2);
  const chk = Bun.spawnSync(["bun", script, "check"], { stdin: Buffer.from("hello") });
  expect(chk.exitCode).toBe(1);
});
