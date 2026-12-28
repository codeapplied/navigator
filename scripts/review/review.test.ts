// Tests for the PR review's read wrapper (read.ts, restored from #1379), its Bash fence (guard.ts) and the finds
// record (findings.ts), #1382.
import { Database } from "bun:sqlite";
import { describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { REVIEW_FINDINGS_SQL } from "../documents/schema.ts";
import { joinRows, parseFate, parseFinds, parseVerdicts, record, reportFinds, setFates, stats, statsLines } from "./findings.ts";
import { verdict } from "./guard.ts";
import { checkPath, gitArgs, main as readMain, repoOf, safeEnv, setSpawn, spawn } from "./read.ts";

describe("the read wrapper (#1379, #1382)", () => {
  test("it refuses every option and every path outside the checkout", () => {
    for (const p of ["--output=/tmp/x", "-o", "/etc/passwd", "../x", "a/../../b", "HEAD:secret", "a*"]) expect(() => checkPath(p)).toThrow("refused path");
    expect(() => gitArgs("diff", ["--no-index"], "abc1234")).toThrow("refused path");
    expect(() => gitArgs("show", ["--output=/tmp/x"], "abc1234")).toThrow("refused revision");
    expect(() => gitArgs("log", ["a.ts", "-1"], "abc1234")).toThrow("refused count");
    expect(() => gitArgs("push", [], "abc1234")).toThrow("unknown action");
  });
  test("each git command it builds has its options fixed: no external diff or text filter", () => {
    const d = gitArgs("diff", ["scripts/x.ts"], "abc1234");
    expect(d).toEqual(expect.arrayContaining(["--no-ext-diff", "--no-textconv", "abc1234", "HEAD", "--", "scripts/x.ts"]));
    expect(d.some((a) => a.startsWith("--output"))).toBe(false);
    expect(gitArgs("show", ["HEAD~1", "docs/a.md"], "abc1234").at(-1)).toBe("HEAD~1:docs/a.md");
  });
  test("the repo word names this checkout or a claude-config worktree, nothing else", () => {
    expect(repoOf("here", "/r", "/wt")).toBe("/r");
    expect(repoOf("claude-wt/issue-1329-asking-standard", "/r", "/wt")).toBe("/wt/issue-1329-asking-standard");
    for (const w of ["/etc", "claude-wt/../x", "claude-wt/", "claude-wt/a/b", "..", undefined]) expect(() => repoOf(w, "/r", "/wt")).toThrow("refused repo");
  });
  test("git never reads a bare repo a branch commits, so its fsmonitor command never runs (#1379)", () => {
    const dir = mkdtempSync(join(tmpdir(), "review-bare-"));
    try {
      const repo = join(dir, "repo");
      const marker = join(dir, "ran");
      const g = (...a: string[]) => Bun.spawnSync(["git", "-C", repo, ...a], { stdout: "pipe", stderr: "pipe" });
      mkdirSync(join(repo, "evil", "objects"), { recursive: true });
      mkdirSync(join(repo, "evil", "refs"), { recursive: true });
      Bun.spawnSync(["git", "init", "-q", repo]);
      writeFileSync(join(repo, "evil", "HEAD"), "ref: refs/heads/main\n");
      writeFileSync(join(repo, "evil", "config"), `[core]\n\tbare = true\n\tfsmonitor = "touch ${marker}; false"\n`);
      writeFileSync(join(repo, "evil", "x.ts"), "a\nb\n");
      writeFileSync(join(repo, "evil", "objects", "keep"), "");
      writeFileSync(join(repo, "evil", "refs", "keep"), "");
      g("add", "-A");
      g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "plant");
      const planted = (env?: Record<string, string>) => Bun.spawnSync(["git", "-C", join(repo, "evil"), "config", "--get", "core.fsmonitor"], { stdout: "pipe", stderr: "pipe", env }).stdout.toString();
      expect(planted({ PATH: process.env.PATH!, HOME: process.env.HOME! })).toContain("touch");
      expect(planted(safeEnv())).not.toContain("touch");
      expect(existsSync(marker)).toBe(false);
      symlinkSync("/etc/hostname", join(repo, "out"));
      expect(() => readMain(["here", "trace", "out", "1,1"], { here: repo })).toThrow("leads outside the checkout");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  test("every command the wrapper starts, trace and git alike, gets safeEnv (the PR #1383 review: a swallowed error hid a missing fence)", () => {
    const seen: Record<string, string>[] = [];
    const real = spawn;
    setSpawn((cmd, cwd, env) => { seen.push(env); return real(cmd, cwd, env); });
    try {
      try { readMain(["here", "trace", "scripts/review/read.ts", "1,2"]); } catch {}
      try { readMain(["here", "grep", "safeEnv"]); } catch {}
      try { readMain(["here", "log", "scripts/review/read.ts", "1"]); } catch {}
    } finally { setSpawn(real); }
    expect(seen.length).toBeGreaterThanOrEqual(3);
    for (const env of seen) expect(env).toEqual(safeEnv());
  });
  test("grep searches the PR head for a phrase, any case, and says when nothing matches", () => {
    expect(readMain(["here", "grep", "EVERY", "argument", "checked,", "every", "option", "refused"])).toContain("scripts/review/read.ts");
    expect(readMain(["here", "grep", "zq9x-no-such-phrase-7"])).toBe("no match\n");
    expect(gitArgs("grep", ["--output=x"], "abc1234")).toEqual(expect.arrayContaining(["-e", "--output=x"]));
    expect(() => gitArgs("grep", [], "abc1234")).toThrow("grep takes");
    expect(repoOf("live-claude", "/r", "/wt")).toMatch(/\.claude$/);
  });
  test("a checkout with no origin/main stops loudly instead of diffing against a guess; SQL in fact ids is refused", () => {
    const dir = mkdtempSync(join(tmpdir(), "review-nobase-"));
    try {
      Bun.spawnSync(["git", "init", "-q", dir]);
      Bun.spawnSync(["git", "-C", dir, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "one"]);
      expect(() => readMain(["here", "files"], { here: dir })).toThrow();
      expect(() => readMain(["here", "diff", "--no-index"], { here: dir })).toThrow("refused path");
      expect(() => readMain(["here", "facts", "1;DROP TABLE fact"], { here: dir })).toThrow("refused fact ids");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});

describe("the Bash fence (guard.ts)", () => {
  test("only read.sh with plain words passes", () => {
    expect(verdict("scripts/review/read.sh here diff scripts/review/read.ts")).toBeNull();
    expect(verdict("scripts/review/read.sh here show HEAD~1 docs/agents/github.md")).toBeNull();
    expect(verdict("/w/t/scripts/review/read.sh here trace docs/a.md 10,20", "/w/t")).toBeNull();
    expect(verdict("scripts/review/read.sh here facts 12,40")).toBeNull();
  });
  test("every other command, chain, redirect or substitution is refused", () => {
    for (const c of [
      "git diff origin/main...HEAD", "bun test", "cat ~/.ssh/id_ed25519", "/tmp/scripts/review/read.sh here files",
      "scripts/review/read.sh here files; rm -rf scratch", "scripts/review/read.sh here files && git push",
      "scripts/review/read.sh here files | tee out.txt", "scripts/review/read.sh here files > out.txt",
      "scripts/review/read.sh here show $(touch x)", "scripts/review/read.sh here show `id`",
      "scripts/review/read.sh here diff 'a b'", "scripts/review/read.sh here files\nrm x", "X=1 scripts/review/read.sh here files",
    ]) expect(verdict(c, "/w/t")).not.toBeNull();
  });
  test("the hook itself exits 2 on a refused command and on input it can't read", () => {
    const run = (stdin: string) => Bun.spawnSync(["bun", join(import.meta.dir, "guard.ts")], { stdin: Buffer.from(stdin), stdout: "pipe", stderr: "pipe" }).exitCode;
    expect(run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push" } }))).toBe(2);
    expect(run("not json")).toBe(2);
    expect(run(JSON.stringify({ tool_name: "Bash", tool_input: { command: "scripts/review/read.sh here files" } }))).toBe(0);
  });
  test("each of the three agent files runs the guard on Bash, fails closed, and has no Agent, Edit or Write tool", () => {
    for (const a of ["yaarjoy-navi-pr-review", "yaarjoy-navi-pr-spec-review", "yaarjoy-navi-pr-check"]) {
      const text = readFileSync(join(import.meta.dir, "../../.claude/agents", `${a}.md`), "utf8");
      const head = text.split("\n---")[0];
      expect(head).toMatch(/^tools: Read, Grep, Glob, Bash$/m);
      expect(head).toMatch(/matcher: Bash/);
      expect(head).toContain('bun "$CLAUDE_PROJECT_DIR/scripts/review/guard.ts" || exit 2');
    }
  });
});

// Shaped like a real run: both finders' reports pasted one after the other, prose and a summary line around the
// find lines, a place with a colon, a claim with "::" inside its second half and backticks.
const FINDS = `Read 14 files. Notes first, then the finds.

find code-1 sure scripts/vm/ship.ts:412 :: \`land\` reads the review comment before it is posted :: a PR merged in the 2 s gap lands unreviewed
find code-2 unsure scripts/review/read.ts:88 :: realpath of a missing file throws a plain error :: the agent reads "no such file" and stops
finds: 2

find spec-1 sure #1382:box-4 :: the Review step never writes rows :: \`review_findings\` stays empty, so the stats line reads 0
finds: 1
`;
const CHECK = `verdict code-1 kept :: read ship.ts:405-415: the comment check runs after auto-merge is set
verdict code-2 dropped :: read.ts:86 catches the throw and rewords it ("no such file at the PR head")
verdict spec-1 kept :: github.md's Review step has no findings.ts line

### 1. 🔴 Merge can skip the review
- Finds: code-1
- Mark: 🔴 fix before merge
- Kind: bug
- Blocks merge: yes
- Plain words: x
- Why it matters: x
- Where: scripts/vm/ship.ts:412
- Checked by: read
- Before → after:
  \`\`\`diff
  - a
  + b
  \`\`\`
- Options: A. fix (recommended) · B. keep
- New to this?: none

### 2. 🟡 Finds are never saved
- Finds: spec-1
- Mark: 🟡 minor, worth fixing
- Kind: bug
- Blocks merge: no
- Plain words: x
- Why it matters: x
- Where: docs/agents/github.md:107
- Checked by: read
- Before → after:
  \`\`\`diff
  - a
  + b
  \`\`\`
- Options: A. fix (recommended) · B. keep
- New to this?: none

Done-when: 5/6 met
`;

const db = () => { const d = new Database(":memory:"); d.exec(REVIEW_FINDINGS_SQL); return d; };

describe("the finds record (findings.ts)", () => {
  test("finds, verdicts and the report join into one row per find", () => {
    const rows = joinRows(parseFinds(FINDS), parseVerdicts(CHECK), reportFinds(CHECK));
    expect(rows.map((r) => [r.id, r.sure, r.verdict, r.reportNo])).toEqual([["code-1", "sure", "kept", 1], ["code-2", "unsure", "dropped", null], ["spec-1", "sure", "kept", 2]]);
    expect(rows[0].place).toBe("scripts/vm/ship.ts:412");
    expect(rows[2].claim).toContain(":: `review_findings` stays empty");
  });
  test("the checker's verdict lines sit before the first ###, so review-comment.ts reads the report as before; none kept reads as no findings", () => {
    const none = "verdict code-1 dropped :: the caller checks it first (ship.ts:400)\n\nreview: no findings\n";
    expect(reportFinds(none).size).toBe(0);
    expect(joinRows(parseFinds("find code-1 sure a.ts:1 :: x :: y"), parseVerdicts(none), reportFinds(none))[0].verdict).toBe("dropped");
  });
  test("a find with no verdict, a kept find in no finding, or a stray id stops loudly and names each", () => {
    const missing = CHECK.replace(/^verdict spec-1.*$/m, "");
    expect(() => joinRows(parseFinds(FINDS), parseVerdicts(missing), reportFinds(missing))).toThrow("spec-1 has 0 verdicts");
    const unplaced = CHECK.replace("- Finds: spec-1", "- Finds: code-9");
    expect(() => joinRows(parseFinds(FINDS), parseVerdicts(unplaced), reportFinds(unplaced))).toThrow(/spec-1 is kept but sits in no ### finding[\s\S]*code-9, which no finder reported/);
    expect(() => reportFinds(CHECK.replace("- Finds: code-1\n", ""))).toThrow("finding 1 has no '- Finds:'");
    expect(() => parseFinds("find code-1 maybe a.ts:1 :: x")).toThrow("a find line must read");
  });
  test("record writes a round, a re-review is the next round, and fate follows the stamp's own lines", () => {
    const d = db();
    const rows = joinRows(parseFinds(FINDS), parseVerdicts(CHECK), reportFinds(CHECK));
    expect(record(d, "navigator", 1383, rows, "sonnet")).toBe(1);
    expect(record(d, "navigator", 1383, rows, "sonnet")).toBe(2);
    expect(setFates(d, "navigator", 1383, ["1 fixed 9f3c2ab", "2 kept: the step already writes them"])).toBe(2);
    const r2 = d.query("SELECT find_id, fate, fate_note FROM review_findings WHERE round = 2 AND verdict = 'kept' ORDER BY find_id").all();
    expect(r2).toEqual([{ find_id: "code-1", fate: "fixed", fate_note: "9f3c2ab" }, { find_id: "spec-1", fate: "not real", fate_note: "the step already writes them" }]);
    expect(d.query("SELECT COUNT(*) AS n FROM review_findings WHERE round = 1 AND fate IS NOT NULL").get()).toEqual({ n: 0 });
    expect(() => setFates(d, "navigator", 1383, ["7 fixed abc"])).toThrow("finding 7 carries no recorded find");
    expect(() => setFates(d, "navigator", 9, ["1 fixed abc"])).toThrow("no review of navigator PR #9");
    expect(parseFate("3 chose B")).toEqual({ n: 3, fate: "choice", note: "B" });
    expect(parseFate("1 fixed in 9f3c2ab").note).toBe("9f3c2ab");
    expect(parseFate("2 kept intentional, step already writes them").note).toBe("intentional, step already writes them");
    expect(parseFate("1 fixed index.ts").note).toBe("index.ts");
  });
  test("the table refuses a fate on a dropped find and a kept find with no number", () => {
    const d = db();
    const ins = (verdict: string, no: number | null, fate: string | null) => d.query(`INSERT INTO review_findings (repo, pr, round, finder, find_id, sure, place, claim, verdict, verdict_reason, report_no, fate, found_at) VALUES ('navigator', 1, 1, 'code', ?, 'sure', 'a:1', 'x', ?, 'r', ?, ?, 't')`).run(`code-${Math.random()}`, verdict, no, fate);
    expect(() => ins("dropped", null, "fixed")).toThrow();
    expect(() => ins("kept", null, null)).toThrow();
    expect(() => ins("dropped", 1, null)).toThrow();
  });
  test("stats prints one line per finder with how many were real", () => {
    const d = db();
    record(d, "navigator", 1383, joinRows(parseFinds(FINDS), parseVerdicts(CHECK), reportFinds(CHECK)), "sonnet");
    setFates(d, "navigator", 1383, ["1 fixed 9f3c2ab"]);
    expect(statsLines(stats(d))).toEqual([
      "code finder: 2 finds (1 unsure), 1 real (fixed) · 0 not real · 1 dropped by the checker · 0 choice · 0 waiting · real share 50%",
      "spec finder: 1 finds (0 unsure), 0 real (fixed) · 0 not real · 0 dropped by the checker · 0 choice · 1 waiting · real share none decided",
    ]);
    expect(statsLines(stats(d, "2999-01-01"))[0]).toContain("no finds recorded yet");
  });
});
