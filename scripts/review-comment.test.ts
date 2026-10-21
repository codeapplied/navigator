import { test, expect } from "bun:test";
import { join } from "node:path";
import { build, check, parseReport, stamp } from "./review-comment";
import { boxes, parseChoice, status } from "./choices";

const report = `Some notes before the findings.

### 1. 🔴 The new steps skip your OK
- Mark: 🔴 fix before merge
- Blocks merge: yes
- Plain words: the steps forget to wait for your OK before two big actions.
- Why it matters: a later chat could install the tool with your password without asking.
- Where: docs/vm-setup.md:272
- Checked by: read safe-execution.md, Ask before any Write
- Before → after:
  \`\`\`diff
  - 4. Then the root reinstall
  + 4. Then, after the job seeker's yes in chat, the root reinstall
  \`\`\`
- Options: A. add the yes (recommended) · B. keep as is: a later chat may skip asking
- New to this?: root reinstall: putting the new tool in the locked folder only an admin can write

### 2. 🟡 A typo in a heading
- Mark: 🟡 minor, worth fixing
- Blocks merge: no
- Plain words: a heading is misspelled.
- Why it matters: a search for the right word misses it.
- Where: docs/vm-setup.md:270
- Checked by: read the line
- Before → after:
  \`\`\`diff
  - Adding a bto
  + Adding a bot
  \`\`\`
- Options: A. fix the spelling (recommended) · B. keep: searches miss it
- New to this?: none

Done-when: 3/3 met
`;

test("a report's findings are read field by field, the diff without its indent", () => {
  const f = parseReport(report);
  expect(f).toHaveLength(2);
  expect(f[0]).toMatchObject({ n: 1, mark: "🔴", title: "The new steps skip your OK", blocks: true, where: "docs/vm-setup.md:272" });
  expect(f[0].diff).toBe("- 4. Then the root reinstall\n+ 4. Then, after the job seeker's yes in chat, the root reinstall");
  expect(f[1]).toMatchObject({ n: 2, mark: "🟡", blocks: false });
  expect(parseReport("review: no findings")).toEqual([]);
});

test("a finding missing a field, a mark or its diff is refused", () => {
  expect(() => parseReport(report.replace("- Where: docs/vm-setup.md:272\n", ""))).toThrow("no 'Where'");
  expect(() => parseReport(report.replace("### 1. 🔴", "### 1. 🟥"))).toThrow("heading");
  expect(() => parseReport(report.replace("```diff", "```"))).toThrow("diff");
  expect(() => parseReport(report.replace("- New to this?: none", "- New to this?:"))).toThrow("New to this?");
});

test("the built comment holds every part and passes the check", () => {
  const c = build(534, "Claude suggests a new bot for a new role.", "3 files against #531's plan", parseReport(report), "2026-10-21");
  expect(check(c)).toEqual([]);
  expect(c.split("\n")[0]).toBe("<!-- choice id=review-534 way=A rule=count:2 -->");
  expect(c).toContain("## 🟪 Your decision needed: 2 findings");
  expect(c).toContain("| 1 | 🔴 | The new steps skip your OK | **Yes** | **Yes** |");
  expect(c).toContain("```diff\n- 4. Then the root reinstall\n+ 4.");
  // Every line of the line-drawn box fits a phone: at most 40 characters.
  const boxLines = c.split("\n").filter((l) => /^[┌│└]/.test(l));
  expect(boxLines.length).toBeGreaterThan(2);
  for (const l of boxLines) expect([...l].length).toBeLessThanOrEqual(40);
});

test("the comment is a choice the choices check reads: answered once each finding has a box ticked", () => {
  const c = build(534, "x", "y", parseReport(report), "2026-10-21");
  const post = { id: 1, body: c, author: "codeapplied-reviewer[bot]", createdAt: "2026-10-21T00:00:00Z" };
  const choice = parseChoice(post)!;
  expect(choice).toMatchObject({ id: "review-534", way: "A", rule: { kind: "count", n: 2 } });
  expect(boxes(c)).toHaveLength(4);
  expect(status(choice, [post], [], new Set()).met).toBe(false);
  const ticked = c.replace("> - [ ] 1 · fix 🟩", "> - [x] 1 · fix 🟩").replace("> - [ ] 2 · keep", "> - [x] 2 · keep");
  const s = status(parseChoice({ ...post, body: ticked })!, [post], [], new Set());
  expect(s.met).toBe(true);
  expect(s.given).toEqual(["1 · fix 🟩", "2 · keep (reply with your reason)"]);
});

test("a box-shaped line inside the before → after diff is never counted as an answer", () => {
  const sneaky = report.replace("  - Adding a bto\n", "  - [x] 1 · fix 🟩\n  - [x] 2 · keep\n");
  const c = build(534, "x", "y", parseReport(sneaky), "2026-10-21");
  expect(check(c)).toEqual([]);
  const post = { id: 1, body: c, author: "codeapplied-reviewer[bot]", createdAt: "2026-10-21T00:00:00Z" };
  expect(boxes(c)).toHaveLength(4);
  expect(status(parseChoice(post)!, [post], [], new Set()).met).toBe(false);
});

test("the check names each missing part", () => {
  const c = build(534, "x", "y", parseReport(report), "2026-10-21");
  expect(check(c.replace(/```mermaid[\s\S]*?```\n/, ""))).toContain("the Mermaid path");
  expect(check(c.replace("rule=count:2", "rule=count:3"))).toContain("the marker's count:3 to match 2 findings");
  expect(check(c.replace("> - [ ] 2 · keep (reply with your reason)\n", "").replace(/> - \[ \] 2 · keep.*$/m, "")).join()).toContain("a fix and a keep box per finding");
  expect(check(c.replace("> @codeapplied", "> someone"))).toContain("the 🟪 IMPORTANT box tagging @codeapplied");
  expect(check("review: no findings")).toContain("the solid results box");
});

test("a review with no findings is a short note with no boxes", () => {
  const c = build(534, "x", "y", [], "2026-10-21");
  expect(check(c)).toEqual([]);
  expect(c).toContain("review: no findings");
  expect(c).not.toContain("- [ ]");
  expect(c).not.toContain("<!-- choice");
});

test("the decision stamp is a double box, one line per finding", () => {
  const s = stamp(534, ["1 fix abc1234", "2 keep only a typo"], "2026-10-21");
  expect(s).toContain("**Decision on PR #534** · 2026-10-21 IST");
  expect(s).toContain("║ 1 fixed in abc1234");
  expect(s).toContain("║ 2 kept: only a typo");
  expect(() => stamp(534, ["1 maybe"], "x")).toThrow("decision reads");
});

test("the command line builds from stdin and refuses a broken report", () => {
  const script = join(import.meta.dir, "review-comment.ts");
  const ok = Bun.spawnSync(["bun", script, "build", "534", "--what", "x", "--checked", "y"], { stdin: Buffer.from(report) });
  expect(ok.exitCode).toBe(0);
  expect(ok.stdout.toString()).toContain("## 🟪 Your decision needed");
  const bad = Bun.spawnSync(["bun", script, "build", "534", "--what", "x", "--checked", "y"], { stdin: Buffer.from(report.replace("- Where: docs/vm-setup.md:272\n", "")) });
  expect(bad.exitCode).toBe(2);
  const chk = Bun.spawnSync(["bun", script, "check"], { stdin: Buffer.from("hello") });
  expect(chk.exitCode).toBe(1);
  expect(chk.stderr.toString()).toContain("review comment misses");
});
