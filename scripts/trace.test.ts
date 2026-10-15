import { test, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chatIssues, parseRefs, trace } from "./trace";

const dir = mkdtempSync(join(tmpdir(), "navigator-trace-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const repo = join(dir, "repo");
const projects = join(dir, "projects");
mkdirSync(repo);
mkdirSync(join(projects, "-home-joy-navigator"), { recursive: true });

function git(...args: string[]) {
  const r = Bun.spawnSync(["git", "-C", repo, "-c", "user.name=t", "-c", "user.email=t@t", ...args]);
  if (r.exitCode !== 0) throw new Error(r.stderr.toString());
}
function commit(file: string, text: string, message: string) {
  writeFileSync(join(repo, file), text);
  git("add", file);
  git("commit", "-q", "-m", message);
}

git("init", "-q");
writeFileSync(join(repo, ".gitignore"), "secret.json\n");
commit("rule.md", "one\ntwo\n", "Back up the rules");
commit("rule.md", "one\nTWO\n", "rule.md: second line decided (#12), see ADR 0007");
commit("rule.md", "ONE\nTWO\n", "rule.md: edited by session ab12cd34");
writeFileSync(join(repo, "secret.json"), "{}");
writeFileSync(join(projects, "-home-joy-navigator", "ab12cd34-0000.jsonl"),
  '{"cwd":"/home/joy/navigator/.claude/worktrees/issue-230-review"}\n{"cwd":"/x/worktrees/issue-157-y"}\n');

test("parseRefs reads issues, chats and records, not pull requests", () => {
  expect(parseRefs("Merge pull request #15 from x\nfix (#91, #93) ADR 0009, spec decision 4")).toEqual({
    issues: [91, 93], sessions: [], records: ["ADR 0009", "spec decision 4"],
  });
  expect(parseRefs("uncommitted edits from sessions ebabbf25, 93a68e0a (and others)").sessions)
    .toEqual(["ebabbf25", "93a68e0a"]);
  expect(parseRefs("Claude-Session: https://claude.ai/code/session_018nezvNV6").sessions).toEqual([]);
});

test("chatIssues lists the issue worktrees a saved chat worked in", () => {
  expect(chatIssues("ab12cd34", projects)).toEqual([157, 230]);
  expect(chatIssues("ffffffff", projects)).toBeNull();
});

test("a line range names the issue and record behind that line only", () => {
  const out = trace(join(repo, "rule.md"), "2,2", projects);
  expect(out).toContain("issues #12");
  expect(out).toContain("ADR 0007");
  expect(out).not.toContain("ab12cd34");
});

test("a whole file traces chats to their issues and flags commits naming none", () => {
  const out = trace(join(repo, "rule.md"), undefined, projects);
  expect(out).toContain("chat ab12cd34 worked on #157 #230");
  expect(out).toContain("names no issue: read the commit itself");
  expect(out).toContain("issues: #12 #157 #230");
});

test("ignored and new files say so instead of staying silent", () => {
  expect(trace(join(repo, "secret.json"), undefined, projects)).toContain("git ignores this file");
  expect(trace(join(repo, "new.md"), undefined, projects)).toContain("new file, nothing to trace");
});
