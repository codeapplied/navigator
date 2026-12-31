import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build as buildTiered, parseReport, stamp as stampReview, type Tier } from "../review-comment";

// ship (#382): push, PR, checks, merge and cleanup in one command. A fake gh-app and git log every call;
// files in $dir steer them: origin (the remote URL), states (one PR state per `pr view` read, the last
// repeats), checks (what `pr checks` prints, `checks-rc` its exit code), fail (a call's text that makes
// it fail, its output in fail-out), lock (a config.lock to wait out), branch-out (what `branch -d` prints).

const SCRIPT = join(import.meta.dir, "ship");
const dir = mkdtempSync(join(tmpdir(), "navigator-ship-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));
const log = join(dir, "calls.log");
const f = (n: string) => join(dir, n);

function fake(name: string, body: string) {
  writeFileSync(f(name), `#!/bin/bash\n${body}`);
  chmodSync(f(name), 0o755);
}
// Shared: log the call, fail when it holds the text in $dir/fail.
const common = (who: string) => `echo "${who} $*" | tr "\\n" " " >> "${log}"; echo >> "${log}"
if [ -e "${f("fail")}" ] && [[ "$*" == *"$(cat "${f("fail")}")"* ]]; then cat "${f("fail-out")}" >&2; exit 1; fi
`;
fake("gh-app", `${common("gh-app")}
case "$1 $2" in
  "gh pr")
    case "$3" in
      create) echo "https://github.com/codeapplied/navigator/pull/77" ;;
      view)
        if [[ "$*" == *commits* ]]; then cat "${f("drop-pr")}" 2>/dev/null
        elif [[ "$*" == *closingIssuesReferences* ]]; then
          if [ -e "${f("closing-fail-after-edit")}" ] && grep -q "pr edit" "${log}"; then echo "HTTP 502" >&2; exit 1; fi
          # closing-by-edits: line k+1 is the set (comma-joined, "-" for none) once k description edits are logged
          if [ -e "${f("closing-by-edits")}" ]; then k=$(grep -c "pr edit" "${log}"); sed -n "$((k+1))p" "${f("closing-by-edits")}" | tr ',' '\n' | grep -v '^-$'; exit 0; fi
          if [ -e "${f("closing-after")}" ] && grep -q "pr edit" "${log}"; then cat "${f("closing-after")}"; else cat "${f("closing")}" 2>/dev/null; fi
        elif [[ "$*" == *"--json body"* ]]; then cat "${f("pr-body")}" 2>/dev/null
        elif [[ "$*" == *"--json changedFiles"* ]]; then cat "${f("pr-count")}" 2>/dev/null || grep -c . "${f("pr-files")}" 2>/dev/null || echo 0
        elif [[ "$*" == *"--json comments"* ]]; then cat "${f("pr-comments")}" 2>/dev/null
        elif [[ "$*" == *"--json mergeable,mergeStateStatus --jq"* ]]; then # ship wait's timeout reason (review of PR #1398, round 2)
          [ -e "${f("why-fail")}" ] && { echo "HTTP 502" >&2; exit 1; }
          # Answers only the exact fields and filter ship asks for, so a typo in either fails the test.
          [[ "$*" == *'"\\(.mergeable) \\(.mergeStateStatus)"'* ]] && echo "MERGEABLE BEHIND" || echo "wrong filter: $*"
        elif [[ "$*" == *mergeable* ]]; then
          if [ -e "${f("mergeable")}" ]; then m=$(head -1 "${f("mergeable")}"); [ "$(wc -l < "${f("mergeable")}")" -gt 1 ] && sed -i 1d "${f("mergeable")}"; echo "$m"; else echo MERGEABLE; fi
        elif [[ "$*" == *isDraft* ]]; then cat "${f("draft")}" 2>/dev/null || echo false
        elif [[ "$*" == *headRefOid* ]]; then
          if [ -s "${f("heads")}" ]; then h=$(head -1 "${f("heads")}"); sed -i 1d "${f("heads")}"; echo "$h"; else echo 0123456789abcdef0123456789abcdef01234567; fi
        elif [[ "$*" == *headRefName* ]]; then cat "${f("head-name")}" 2>/dev/null || echo issue-382-ship-command; else
          s=$(head -1 "${f("states")}"); [ "$(wc -l < "${f("states")}")" -gt 1 ] && sed -i 1d "${f("states")}"; echo "$s"; fi ;;
      checks) cat "${f("checks")}"; exit $(cat "${f("checks-rc")}") ;;
      list) cat "${f("pr-open")}" 2>/dev/null ;;
    esac ;;
  "gh issue") echo "Claims are draft PRs: ship open at the start" ;;
  # The helper's review status (#1345): <repo> <pr> posts on the head in posted-head (default HEAD); with old-helper,
  # it answers as the helper before #1345, which refuses that form and takes <repo> <sha> success <text>.
  "review status")
    if [ $# -eq 4 ] && [ ! -e "${f("old-helper")}" ]; then echo "review status posted on $(cat "${f("posted-head")}" 2>/dev/null || echo 0123456789abcdef0123456789abcdef01234567): reviewed (helper)"
    elif [ $# -eq 4 ]; then echo "gh-app: usage: gh-app review status <navigator|claude-config> <40-character commit id> success <description>" >&2; exit 2; fi ;;
  "gh api") if [[ "$*" == *git/ref/heads* ]]; then cat "${f("ref-sha")}" 2>/dev/null || echo abc123
    elif [[ "$*" == *"/pulls/"*"/files"*".[].filename"* ]]; then cat "${f("pr-files")}" 2>/dev/null; true # ship land's note cleanup: names only
    elif [[ "$*" == *"/pulls/"*"/files"* ]]; then # the paginated files list (#1339): F <path>, then P <old path> for a rename
      sed "s/^/F\t/" "${f("pr-files")}" 2>/dev/null; sed "s/^/P\t/" "${f("pr-renames")}" 2>/dev/null; sed "s/^/A\t/" "${f("pr-added")}" 2>/dev/null; true
    elif [[ "$*" == *"/compare/"* ]]; then cat "${f("compare")}" 2>/dev/null || echo ahead
    else cat "${f("subs")}" 2>/dev/null; fi ;;
esac
exit 0`);
fake("git", `${common("git")}
case "$1" in
  remote) cat "${f("origin")}" ;;
  branch) if [ "$2" = --show-current ]; then cat "${f("branch")}"
    elif [[ "$*" == *"--set-upstream-to=origin/main"* ]]; then touch "${f("retargeted")}"; exit 0
    elif [ -e "${f("needs-retarget")}" ] && [ ! -e "${f("retargeted")}" ]; then echo "error: the branch 'issue-382-ship-command' is not fully merged." >&2; exit 1
    else cat "${f("branch-out")}"; exit $(cat "${f("branch-rc")}"); fi ;;
  merge-base) [ -e "${f("not-ancestor")}" ] && exit 1; exit 0 ;;
  log) echo "Add the thing (#382)" ;;
  rev-parse) echo "${dir}/gitdir" ;;
  diff) cat "${f("changed")}" 2>/dev/null ;;
  rev-list) cat "${f("ahead")}" 2>/dev/null ;;
  for-each-ref) [[ "$*" == *refs/heads/* ]] && cat "${f("heads")}" 2>/dev/null; [[ "$*" == *refs/remotes/* ]] && cat "${f("remotes")}" 2>/dev/null; true ;;
  show-ref) grep -qxF "\${@: -1}" "${f("refs")}" 2>/dev/null; exit $? ;;
  commit-tree) echo c1a1m ;;
  cat-file) [ -e "${f("no-head")}" ] && exit 1; exit 0 ;; # the PR head missing from this folder (review of PR #1404, code-2)
esac
exit 0`);
fake("slug", `echo claims-are`);
// The gates' helpers (#1326): each prints what a file in $dir holds and exits with the code in its -rc file.
fake("tests", `echo "tests $*" >> "${log}"; cat "${f("tests-out")}" 2>/dev/null; exit $(cat "${f("tests-rc")}" 2>/dev/null || echo 0)`);
// --mixed (#1429): "not mixed" unless the test writes a mixed-out file; logged as mixed-check, apart from the verdict reads.
fake("review-model", `if [ "$1" = --mixed ]; then echo "mixed-check $*" >> "${log}"; [ -f "${f("mixed-out")}" ] && { cat "${f("mixed-out")}"; exit 1; }; echo "not mixed"; exit 0; fi; echo "review-model $*" >> "${log}"; cat "${f("verdict")}"`);
fake("boxes", `echo "boxes $*" >> "${log}"; cat "${f("boxes-out")}" 2>/dev/null; exit $(cat "${f("boxes-rc")}" 2>/dev/null || echo 0)`);
fake("change-map", `echo "change-map $*" >> "${log}"; cat "${f("map-out")}" 2>/dev/null || echo "| file | row |"; exit $(cat "${f("map-rc")}" 2>/dev/null || echo 0)`);
fake("drift", `echo "drift $*" >> "${log}"; cat "${f("drift-out")}" 2>/dev/null; exit $(cat "${f("drift-rc")}" 2>/dev/null || echo 0)`);
fake("main-ff", `echo "main-ff $*" >> "${log}"; echo "main-ff: the main folder is current"`);
chmodSync(f("main-ff"), 0o644); // like the real main-ff.sh (git mode 100644): ship must run it through bash

const env = { PATH: "/usr/bin:/bin", SHIP_GH: f("gh-app"), SHIP_GIT: f("git"), SHIP_MAIN_FF: f("main-ff"),
  SHIP_POLL: "0", SHIP_TIMEOUT: "0", SHIP_LOCK_WAIT: "0", SHIP_CLAIMS: `cat ${f("claims")}`, SHIP_SLUG: f("slug"),
  SHIP_TESTS: f("tests"), SHIP_REVIEW_MODEL: f("review-model"), SHIP_BOXES: f("boxes"), SHIP_CHANGE_MAP: f("change-map"), SHIP_DRIFT: f("drift"),
  SHIP_SETTLE: "0", SHIP_REVIEW_GATE: `${process.execPath} ${join(import.meta.dir, "../review-comment.ts")} gate` };
function run(args: string[], extra: Record<string, string> = {}) {
  const p = Bun.spawnSync(["bash", SCRIPT, ...args], { env: { ...env, ...extra }, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
}
const calls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((l) => l.trim()) : []);

beforeEach(() => {
  for (const n of ["why-fail", "head-name", "calls.log", "fail", "fail-out", "lock", "closing", "subs", "draft", "mergeable", "pr-open", "pr-body", "drop-pr", "ref-sha", "heads", "remotes", "refs", "retargeted", "needs-retarget", "not-ancestor", "pr-files", "pr-renames", "pr-added", "pr-count", "compare", "pr-comments", "changed", "tests-out", "tests-rc", "boxes-out", "boxes-rc", "map-out", "map-rc", "closing-after", "drift-out", "drift-rc", "no-head", "old-helper", "posted-head", "mixed-out"]) rmSync(f(n), { force: true });
  rmSync(f("gitdir"), { recursive: true, force: true });
  Bun.spawnSync(["mkdir", "-p", f("gitdir")]);
  writeFileSync(f("origin"), "https://github.com/codeapplied/navigator.git\n");
  writeFileSync(f("branch"), "issue-382-ship-command\n");
  writeFileSync(f("states"), "OPEN\nOPEN\nMERGED\n");
  writeFileSync(f("checks"), "test\tpass\n");
  writeFileSync(f("checks-rc"), "0");
  writeFileSync(f("branch-out"), "Deleted branch issue-382-ship-command (was abc).\n");
  writeFileSync(f("branch-rc"), "0");
  writeFileSync(f("claims"), "");
  writeFileSync(f("ahead"), "abc\n");
  // The gates (#1326) start open: a review-exempt PR with a change map in its description and no open boxes.
  writeFileSync(f("verdict"), "skip: notes only\n");
  writeFileSync(f("pr-body"), "## Change map\n| a | b |\n");
});

test("open: pushes through gh-app, opens the PR with a Closes line per issue, prints the number last", () => {
  const r = run(["open", "382", "#652"]);
  expect(r.code).toBe(0);
  expect(r.out.split("\n").pop()).toBe("77");
  const c = calls();
  const push = c.findIndex((l) => l === "gh-app git push navigator origin issue-382-ship-command");
  expect(push).toBeGreaterThan(-1);
  const up = c.findIndex((l) => l === "git branch --set-upstream-to=origin/issue-382-ship-command issue-382-ship-command");
  expect(up).toBeGreaterThan(push); // the upstream is recorded after the push and refresh, so stop-check sees it pushed
  expect(c.findIndex((l) => l.includes("pr create"))).toBeGreaterThan(up);
  const create = c.find((l) => l.includes("pr create"))!;
  expect(create).toContain("--head issue-382-ship-command --base main --title Add the thing (#382)");
  expect(readFileSync(log, "utf8")).toContain("Closes #382");
  expect(readFileSync(log, "utf8")).toContain("Closes #652");
  expect(create).not.toContain(" -R ");
});

test("open: claude-config pushes through gh-app and adds -R to the gh call", () => {
  writeFileSync(f("origin"), "https://github.com/codeapplied/claude-config.git\n");
  const r = run(["open", "382"]);
  expect(r.code).toBe(0);
  const c = calls();
  expect(c).toContain("gh-app git push claude-config origin issue-382-ship-command");
  expect(c.some((l) => l.startsWith("git push"))).toBe(false);
  expect(c).toContain("git branch --set-upstream-to=origin/issue-382-ship-command issue-382-ship-command");
  const create = c.find((l) => l.includes("pr create"))!;
  expect(create).toContain("-R codeapplied/claude-config");
  // claude-config's #382 is another issue: never `Closes #382` there.
  expect(create).toContain("Part of navigator #382");
  expect(create).not.toContain("Closes #");
});

test("open: a failed push stops before the PR and names the step", () => {
  writeFileSync(f("fail"), "git push");
  writeFileSync(f("fail-out"), "403 forbidden");
  const r = run(["open", "382"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at push: 403 forbidden");
  expect(calls().some((l) => l.includes("pr create"))).toBe(false);
});

test("open: claude-config refuses main; both refuse a missing issue number", () => {
  writeFileSync(f("origin"), "https://github.com/codeapplied/claude-config.git\n");
  writeFileSync(f("branch"), "main\n");
  expect(run(["open", "382"]).out).toContain("FAILED at branch");
  writeFileSync(f("branch"), "issue-382-x\n");
  expect(run(["open"]).out).toContain("FAILED at arguments");
  writeFileSync(f("origin"), "https://github.com/codeapplied/navigator.git\n");
  expect(run(["open"]).out).toContain("FAILED at arguments");
});

// The start form (#938): the claim is a draft PR, made from the main folder before any worktree.
test("start form: from main, one empty commit on origin/main, no checkout, a draft PR named for the issue", () => {
  writeFileSync(f("branch"), "main\n");
  const r = run(["open", "938"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("ship: #938 claimed by draft PR #77");
  expect(r.out.split("\n").pop()).toBe("77");
  const c = calls();
  const tree = c.findIndex((l) => l.startsWith("git commit-tree origin/main^{tree} -p origin/main"));
  expect(tree).toBeGreaterThan(c.findIndex((l) => l.startsWith("git fetch /var/lib/navi-keys")));
  expect(c).toContain("git branch issue-938-claims-are c1a1m");
  expect(c.some((l) => l.startsWith("git checkout") || l.startsWith("git switch") || l.startsWith("git commit "))).toBe(false);
  expect(c).toContain("gh-app git push navigator origin issue-938-claims-are");
  const create = c.find((l) => l.includes("pr create"))!;
  expect(create).toContain("pr create --draft --head issue-938-claims-are --base main --title Claims are draft PRs: ship open at the start");
  expect(create).toContain("Closes #938");
  expect(c.findIndex((l) => l.includes("pr create"))).toBeGreaterThan(c.findIndex((l) => l.includes("git push")));
});

test("start form: --slug names the branch; one claim from the main folder takes one issue", () => {
  writeFileSync(f("branch"), "main\n");
  expect(run(["open", "938", "--slug", "draft-pr-claims"]).code).toBe(0);
  expect(calls()).toContain("git branch issue-938-draft-pr-claims c1a1m");
  expect(run(["open", "938", "939"]).out).toContain("FAILED at arguments: a claim from the main folder takes one issue");
  expect(run(["open", "938", "--slug", "Bad_Slug"]).out).toContain("FAILED at arguments");
});

test("start form: a stopped chat's pushed branch is taken up, never a new one (#579)", () => {
  writeFileSync(f("branch"), "main\n");
  writeFileSync(f("remotes"), "origin/issue-938-old-slug\n");
  writeFileSync(f("refs"), "refs/remotes/origin/issue-938-old-slug\n");
  writeFileSync(f("pr-open"), "51\n");
  const r = run(["open", "938"]);
  expect(r.code).toBe(0);
  const c = calls();
  expect(c).toContain("git branch --no-track issue-938-old-slug origin/issue-938-old-slug");
  expect(c.some((l) => l.includes("commit-tree") || l.includes("pr create"))).toBe(false);
  expect(r.out).toContain("ship: #938 claimed by draft PR #51");
  writeFileSync(f("remotes"), "origin/issue-938-old-slug\norigin/issue-938-other\n");
  expect(run(["open", "938"]).out).toContain("FAILED at branch: several branches for #938");
});

test("refuses an issue claimed by an open PR from another branch (#213), before any push", () => {
  writeFileSync(f("claims"), "#938\tPR #60\tdraft\tissue-938-someone-else\t2026-11-12T06:00:00Z\n");
  writeFileSync(f("branch"), "main\n");
  const r = run(["open", "938", "--slug", "mine"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at claim: #938 is claimed by PR #60 on issue-938-someone-else");
  expect(calls().some((l) => l.includes("git push") || l.includes("pr create") || l.includes("commit-tree") || /^git branch issue-/.test(l))).toBe(false);
});

test("end form: the PR already open from this branch is pushed, never a second one; --title retitles it", () => {
  writeFileSync(f("branch"), "issue-938-draft-pr-claims\n");
  writeFileSync(f("claims"), "#938\tPR #77\tdraft\tissue-938-draft-pr-claims\t2026-11-12T06:00:00Z\n");
  writeFileSync(f("pr-open"), "77\n");
  writeFileSync(f("pr-body"), "Closes #938\n");
  const r = run(["open", "938", "--title", "Claims are draft PRs"]);
  expect(r.code).toBe(0);
  expect(r.out.split("\n").pop()).toBe("77");
  const c = calls();
  expect(c).toContain("gh-app git push navigator origin issue-938-draft-pr-claims");
  expect(c.some((l) => l.includes("pr create") || l.startsWith("git commit "))).toBe(false);
  expect(c).toContain("gh-app gh pr edit 77 --title Claims are draft PRs");
});

test("a work branch with no commit of its own gets the empty claim commit first", () => {
  writeFileSync(f("ahead"), "");
  const r = run(["open", "382"]);
  expect(r.code).toBe(0);
  const c = calls();
  const commit = c.findIndex((l) => l.startsWith("git commit --allow-empty -q -m #382 claimed"));
  expect(commit).toBeGreaterThan(-1);
  expect(commit).toBeLessThan(c.findIndex((l) => l.includes("git push")));
  expect(c.find((l) => l.includes("pr create"))).toContain("--draft");
});

test("claude-config: no claims read, no draft", () => {
  writeFileSync(f("origin"), "https://github.com/codeapplied/claude-config.git\n");
  writeFileSync(f("claims"), "#382\tPR #60\tdraft\tissue-382-other\tx\n");
  writeFileSync(f("ahead"), "");
  const r = run(["open", "382"]);
  expect(r.code).toBe(0);
  const c = calls();
  expect(c.find((l) => l.includes("pr create"))).not.toContain("--draft");
  expect(c.some((l) => l.startsWith("git commit "))).toBe(false);
  expect(r.out).not.toContain("claimed by");
});

test("land: a draft is marked ready before auto-merge", () => {
  writeFileSync(f("draft"), "true");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  const c = calls();
  const ready = c.findIndex((l) => l.includes("pr ready 77"));
  expect(ready).toBeGreaterThan(-1);
  expect(ready).toBeLessThan(c.findIndex((l) => l.includes("pr merge 77")));
  writeFileSync(f("draft"), "false");
  rmSync(log, { force: true });
  writeFileSync(f("states"), "OPEN\nMERGED\n");
  run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(calls().some((l) => l.includes("pr ready"))).toBe(false);
});

test("land: auto-merge, checks, wait for MERGED, refresh, ff main, delete branch, in that order", () => {
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  expect(r.out).toContain("PR #77 landed");
  const c = calls().filter((l) => !l.includes("pr view") && !l.startsWith("git remote") && !l.includes("rev-parse"));
  const order = ["pr merge 77 --auto --merge", "pr checks 77 --watch", "git fetch navigator origin", "git fetch /var/lib/navi-keys/mirrors/navigator.git", "main-ff", "branch -d issue-382-ship-command"];
  let at = -1;
  for (const o of order) {
    const i = c.findIndex((l, ix) => ix > at && l.includes(o));
    expect(i, o).toBeGreaterThan(at);
    at = i;
  }
  expect(c.find((l) => l.includes("pr merge"))).not.toContain("--delete-branch"); // GitHub deletes it (#172)
});

test("land: names a helper copy behind the repo after the merge, and a failing check never stops it (#1327)", () => {
  writeFileSync(f("drift-out"), "helper-drift: installed copies behind the repo\n  differs: /usr/local/lib/navi-keys/gh-app\n");
  writeFileSync(f("drift-rc"), "1");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  expect(r.out).toContain("differs: /usr/local/lib/navi-keys/gh-app");
  expect(r.out).toContain("PR #77 landed");
  const c = calls();
  const at = (o: string) => c.findIndex((l) => l.includes(o));
  expect(at("drift navigator")).toBeGreaterThan(at("main-ff"));
  expect(at("drift navigator")).toBeLessThan(at("branch -d"));
});
test("land: a red check stops there; nothing after it runs", () => {
  writeFileSync(f("checks"), "test\tfail\n");
  writeFileSync(f("checks-rc"), "1");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at checks");
  expect(calls().some((l) => l.includes("main-ff") || l.includes("branch -d"))).toBe(false);
});

test("land: 'no checks reported' is retried once, then taken as a repo with none", () => {
  writeFileSync(f("checks"), "no checks reported on the 'x' branch\n");
  writeFileSync(f("checks-rc"), "1");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  expect(calls().filter((l) => l.includes("pr checks")).length).toBe(2);
});

test("land: a PR with a merge conflict stops at once and hands back (#1156)", () => {
  writeFileSync(f("mergeable"), "CONFLICTING\n");
  writeFileSync(f("checks"), "no checks reported on the 'x' branch\n");
  writeFileSync(f("checks-rc"), "1");
  writeFileSync(f("states"), "OPEN\n");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(1);
  expect(r.out).toContain("PR #77 has a merge conflict");
  expect(r.out).not.toContain("wait for the merge");
  expect(calls().some((l) => l.includes("pr checks") || l.includes("pr merge"))).toBe(false);
  expect(calls().some((l) => l.includes("review status"))).toBe(false); // the status waits for the last gate (review of PR #1343)
});

test("land: a conflict GitHub reports only after the first read (UNKNOWN, then CONFLICTING) still stops at once (#1156)", () => {
  writeFileSync(f("mergeable"), "UNKNOWN\nCONFLICTING\n");
  writeFileSync(f("checks"), "no checks reported on the 'x' branch\n");
  writeFileSync(f("checks-rc"), "1");
  writeFileSync(f("states"), "OPEN\n");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(1);
  expect(r.out).toContain("PR #77 has a merge conflict");
  expect(r.out).not.toContain("wait for the merge");
});

test("land: a merge that doesn't come in time fails saying a re-run continues", () => {
  writeFileSync(f("states"), "OPEN\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at wait for the merge");
  expect(r.out).toContain("run ship land 77 again");
  expect(calls().some((l) => l.includes("branch -d"))).toBe(false);
});

test("land: an already merged PR only cleans up (the re-run)", () => {
  writeFileSync(f("states"), "MERGED\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("already merged");
  const c = calls();
  expect(c.some((l) => l.includes("pr merge") || l.includes("pr checks"))).toBe(false);
  expect(c.some((l) => l.includes("branch -d issue-382-ship-command"))).toBe(true);
});

test("land: a closed, unmerged PR fails", () => {
  writeFileSync(f("states"), "CLOSED\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("closed without merging");
});

test("land: a config.lock that stays fails and leaves the file alone", () => {
  writeFileSync(f("states"), "MERGED\n");
  writeFileSync(join(dir, "gitdir", "config.lock"), "");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at config.lock");
  expect(existsSync(join(dir, "gitdir", "config.lock"))).toBe(true);
  expect(calls().some((l) => l.includes("branch -d"))).toBe(false);
});

test("land: 'could not lock config' in branch -d's output fails even at exit 0", () => {
  writeFileSync(f("states"), "MERGED\n");
  writeFileSync(f("branch-out"), "error: could not lock config file .git/config\nDeleted branch x\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("could not lock config");
});

test("land: a branch checked out in this worktree is kept, not a failure", () => {
  writeFileSync(f("states"), "MERGED\n");
  writeFileSync(f("branch-out"), "error: cannot delete branch 'issue-382-ship-command' checked out at '/x'\n");
  writeFileSync(f("branch-rc"), "1");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("kept");
  expect(r.out).toContain("merged on main");
  expect(r.out).not.toContain("error:");
});

// #1177: the branch's own GitHub copy is deleted on merge, so `branch -d` judged it against the checked-out
// branch and refused. The fake refuses until the branch is pointed at origin/main.
test("land: a merged branch whose upstream is gone is pointed at origin/main, then deleted with plain -d", () => {
  writeFileSync(f("states"), "MERGED\n");
  writeFileSync(f("needs-retarget"), "");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  expect(r.out).not.toContain("not fully merged");
  expect(r.out).toContain("PR #77 landed");
  const c = calls();
  const anc = c.findIndex((l) => l === "git merge-base --is-ancestor issue-382-ship-command origin/main");
  const up = c.findIndex((l) => l === "git branch --set-upstream-to=origin/main issue-382-ship-command");
  const del = c.findIndex((l) => l === "git branch -d issue-382-ship-command");
  expect(anc).toBeGreaterThan(-1);
  expect(up).toBeGreaterThan(anc);
  expect(del).toBeGreaterThan(up);
  expect(c.some((l) => l.includes("branch -D"))).toBe(false);
});

test("land: a branch that is not inside origin/main is never retargeted and stays the one real failure", () => {
  writeFileSync(f("states"), "MERGED\n");
  writeFileSync(f("needs-retarget"), "");
  writeFileSync(f("not-ancestor"), "");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at delete the local branch");
  expect(r.out).toContain("not fully merged");
  expect(calls().some((l) => l.includes("--set-upstream-to=origin/main"))).toBe(false);
});

test("land: claude-config adds -R to every gh call, --delete-branch, fetches through gh-app, no main-ff", () => {
  writeFileSync(f("origin"), "git@github.com:codeapplied/claude-config.git\n");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  const c = calls();
  const ghCalls = c.filter((l) => l.startsWith("gh-app gh"));
  expect(ghCalls.length).toBeGreaterThan(3);
  // gh api takes no -R: its path names the repo instead (the files list, #1339)
  for (const l of ghCalls) expect(l).toMatch(/-R codeapplied\/claude-config|^gh-app gh api (--paginate )?repos\/codeapplied\/claude-config\//);
  expect(c.some((l) => l.includes("repos/codeapplied/claude-config/pulls/77/files"))).toBe(true);
  expect(c.find((l) => l.includes("pr merge"))).toContain("--delete-branch");
  expect(c).toContain("gh-app git fetch claude-config origin");
  expect(c.some((l) => l.startsWith("git fetch origin"))).toBe(false);
  expect(c.some((l) => l.includes("main-ff"))).toBe(false);
});

test("land: a failing auto-merge names the step", () => {
  writeFileSync(f("fail"), "pr merge");
  writeFileSync(f("fail-out"), "not mergeable");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at auto-merge: not mergeable");
});

test("land: a repo with auto-merge off gets a direct merge commit, then carries on", () => {
  writeFileSync(f("origin"), "https://github.com/codeapplied/claude-config.git\n");
  writeFileSync(f("fail"), "pr merge 77 --auto");
  writeFileSync(f("fail-out"), "GraphQL: Auto merge is not allowed for this repository (enablePullRequestAutoMerge)");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  const merges = calls().filter((l) => l.includes("pr merge"));
  expect(merges.length).toBe(2);
  expect(merges[1]).toContain("--merge --match-head-commit 0123456789abcdef0123456789abcdef01234567 --delete-branch");
  expect(merges[1]).not.toContain("--auto");
  expect(r.out).toContain("PR #77 landed");
});

test("open: a failing upstream step warns and the PR still opens", () => {
  writeFileSync(join(dir, "gitdir", "config.lock"), "");
  const r = run(["open", "382"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("FAILED at config.lock");
  expect(r.out).toContain("warning: upstream not recorded");
  expect(r.out.split("\n").pop()).toBe("77");
  expect(calls().some((l) => l.includes("pr create"))).toBe(true);
});

test("land: a PR that closes an issue with an open sub-issue is refused before auto-merge, naming it and the two ways out (#918)", () => {
  writeFileSync(f("closing"), "830\n");
  writeFileSync(f("subs"), "918 Follow-ups never sub-issues\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at open sub-issues");
  expect(r.out).toContain("#918 Follow-ups never sub-issues (under #830)");
  expect(r.out).toContain("close it first");
  expect(r.out).toContain("follow-up");
  expect(calls().some((l) => l.includes("pr merge"))).toBe(false);
});

test("land: a sub-issue the same PR closes does not block it; no sub-issues lands as before (#918)", () => {
  writeFileSync(f("closing"), "830\n918\n");
  writeFileSync(f("subs"), "918 Follow-ups never sub-issues\n");
  writeFileSync(f("states"), "OPEN\nMERGED\n");
  expect(run(["land", "77"]).code).toBe(0);
  rmSync(f("subs"), { force: true });
  writeFileSync(f("states"), "OPEN\nMERGED\n");
  expect(run(["land", "77"]).code).toBe(0);
});

test("the end of the work prints no claim line, so each claim is counted once", () => {
  writeFileSync(f("branch"), "issue-938-draft-pr-claims\n");
  writeFileSync(f("pr-open"), "77\n");
  expect(run(["open", "938"]).out).not.toContain("claimed by");
});

test("end form: a second issue and the note reach the open PR's body, keeping what is there (review of #938)", () => {
  writeFileSync(f("branch"), "issue-938-draft-pr-claims\n");
  writeFileSync(f("pr-open"), "77\n");
  writeFileSync(f("pr-body"), "Closes #938\n\nThe job seeker's words.\n");
  expect(run(["open", "938", "939", "--note", "Review: none"]).code).toBe(0);
  const edit = readFileSync(log, "utf8").split("\n").find((l) => l.includes("pr edit 77"))!;
  expect(edit).toContain("Closes #939");
  expect(edit).toContain("The job seeker's words.");
  expect(edit).toContain("Review: none");
  expect(edit.match(/Closes #938/g)).toHaveLength(1);
});

test("end form: nothing new leaves the PR untouched", () => {
  writeFileSync(f("branch"), "issue-938-draft-pr-claims\n");
  writeFileSync(f("pr-open"), "77\n");
  writeFileSync(f("pr-body"), "Closes #938\n");
  expect(run(["open", "938"]).code).toBe(0);
  expect(calls().some((l) => l.includes("pr edit"))).toBe(false);
});

test("--slug on a work branch refuses: it is the start form, run from the main folder (review of #938)", () => {
  writeFileSync(f("branch"), "issue-840-board\n");
  const r = run(["open", "939", "--slug", "x"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at arguments: --slug is the start form");
  expect(calls().some((l) => l.includes("git push") || l.startsWith("git commit "))).toBe(false);
});

test("small change: --no-issue from main makes small-<slug>, a draft PR with no Closes line, reads no claims (#1207)", () => {
  writeFileSync(f("branch"), "main\n");
  const r = run(["open", "--no-issue", "--title", "Fix a typo in the glossary"], { SHIP_CLAIMS: "false" });
  expect(r.code).toBe(0);
  expect(r.out).toContain("ship: small change claimed by draft PR #77");
  expect(r.out.split("\n").pop()).toBe("77");
  const c = calls();
  expect(c).toContain("git branch small-claims-are c1a1m");
  expect(c).toContain("gh-app git push navigator origin small-claims-are");
  const create = c.find((l) => l.includes("pr create"))!;
  expect(create).toContain("pr create --draft --head small-claims-are --base main --title Fix a typo in the glossary");
  expect(create).not.toContain("Closes");
  expect(create).toContain("Small change: no issue");
  expect(c.some((l) => l.includes("gh-app gh issue view"))).toBe(false);
});

test("small change: an issue number with --no-issue, or no title and no slug from main, is refused (#1207)", () => {
  expect(run(["open", "--no-issue", "938", "--title", "x"]).out).toContain("FAILED at arguments: --no-issue takes no issue number");
  writeFileSync(f("branch"), "main\n");
  expect(run(["open", "--no-issue"]).out).toContain("FAILED at arguments: --no-issue from the main folder needs --title or --slug");
  expect(run(["open", "--no-issue", "--slug", "my-fix"]).code).toBe(0);
  expect(calls()).toContain("git branch small-my-fix c1a1m");
});

test("small change: claude-config refuses --no-issue (#1207)", () => {
  writeFileSync(f("origin"), "https://github.com/codeapplied/claude-config.git\n");
  expect(run(["open", "--no-issue", "--title", "x"]).out).toContain("FAILED at arguments: --no-issue is navigator's");
});

test("small change: turned into an issue on the same branch, the open PR gains Closes #n and no second PR opens (#1207)", () => {
  writeFileSync(f("branch"), "small-claims-are\n");
  writeFileSync(f("pr-open"), "77\n");
  writeFileSync(f("pr-body"), "Small change: no issue (docs/agents/issue-rules.md, Small changes).\n");
  const r = run(["open", "1300"]);
  expect(r.code).toBe(0);
  expect(r.out.split("\n").pop()).toBe("77");
  const c = calls();
  expect(c.some((l) => l.includes("pr create"))).toBe(false);
  expect(c.find((l) => l.includes("pr edit 77"))).toContain("Closes #1300");
  expect(c.find((l) => l.includes("pr edit 77"))).not.toContain("Small change: no issue");
  expect(c).toContain("gh-app git push navigator origin small-claims-are");
});

test("small change: land works on a PR with no Closes line, as on any draft (#1207)", () => {
  writeFileSync(f("draft"), "true\n");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  expect(r.out).toContain("PR #77 landed");
  expect(calls().some((l) => l.includes("pr ready 77"))).toBe(true);
});

test("small change: a taken small-<slug> is refused, never reused; --slug gets a fresh one (review of #1208)", () => {
  writeFileSync(f("branch"), "main\n");
  writeFileSync(f("refs"), "refs/remotes/origin/small-claims-are\n");
  const r = run(["open", "--no-issue", "--title", "Fix a typo"]);
  expect(r.out).toContain("FAILED at claim: small-claims-are is taken");
  expect(calls().some((l) => l.includes("pr create") || l.includes("git push"))).toBe(false);
  expect(run(["open", "--no-issue", "--title", "Fix a typo", "--slug", "other-typo"]).code).toBe(0);
});

// ship drop-claim (#1245): an unused claim is closed and its branch deleted; anything else is refused.
const claimRow = (o: Partial<Record<"state" | "draft" | "branch" | "files" | "cross" | "owner" | "oid" | "heads", string>> = {}) => {
  const r = { state: "OPEN", draft: "true", branch: "issue-1233-top-line", files: "0", cross: "false", owner: "codeapplied", oid: "abc123", heads: "#1233 claimed: draft PR opened at the start (#938)", ...o };
  writeFileSync(f("drop-pr"), [r.state, r.draft, r.branch, r.files, r.cross, r.owner, r.oid, r.heads].join("\t") + "\n");
};

test("drop-claim: closes an open draft claim with a comment and prints the typed delete, running none", () => {
  claimRow();
  const r = run(["drop-claim", "1237"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("claim PR #1237 closed");
  expect(r.out).toContain("gh-app gh api --write -X DELETE repos/codeapplied/navigator/git/refs/heads/issue-1233-top-line");
  const c = calls();
  expect(c.some((l) => l.includes("pr close 1237 --comment"))).toBe(true);
  expect(c.some((l) => l.includes("DELETE"))).toBe(false);
  expect(c.some((l) => l.startsWith("gh-app git push"))).toBe(false);
});

test("drop-claim: an already closed claim only loses its branch; a small change's claim commit counts", () => {
  claimRow({ state: "CLOSED", branch: "small-fix-it", heads: "fix it (small change, claimed at the start)" });
  const r = run(["drop-claim", "#1237"]);
  expect(r.code).toBe(0);
  expect(calls().some((l) => l.includes("pr close"))).toBe(false);
  expect(r.out).toContain("--write -X DELETE repos/codeapplied/navigator/git/refs/heads/small-fix-it");
});

test("drop-claim: a branch already gone is told, not an error", () => {
  claimRow();
  writeFileSync(f("fail"), "git/ref/heads");
  writeFileSync(f("fail-out"), "gh: Not Found (HTTP 404)");
  const r = run(["drop-claim", "1237"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("was already gone");
});

test("drop-claim: an unreadable branch (not a 404) stops before closing", () => {
  claimRow();
  writeFileSync(f("fail"), "git/ref/heads");
  writeFileSync(f("fail-out"), "gh: Resource not accessible (HTTP 403)");
  const r = run(["drop-claim", "1237"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at read branch issue-1233-top-line");
  expect(calls().some((l) => l.includes("pr close"))).toBe(false);
});

const refusals: [string, Parameters<typeof claimRow>[0], string][] = [
  ["a merged PR", { state: "MERGED" }, "is merged"],
  ["a PR ready for review", { draft: "false" }, "not a draft"],
  ["a PR that changes files", { files: "2" }, "changes 2 file(s)"],
  ["a branch with a commit that is not a claim", { heads: "#1233 claimed: draft PR opened at the start (#938)|Add the thing" }, "'Add the thing' is not a claim commit"],
  ["a PR with no commits", { heads: "" }, "lists no commits"],
  ["a PR from a fork", { cross: "true", owner: "someone" }, "does not come from a branch of codeapplied/navigator"],
  ["a PR from another owner's branch", { owner: "someone" }, "does not come from a branch of codeapplied/navigator"],
  ["main", { branch: "main" }, "is not issue-<n>-* or small-*"],
  ["a branch that is not a claim branch", { branch: "feature-x" }, "is not issue-<n>-* or small-*"],
];
for (const [name, row, why] of refusals) {
  test(`drop-claim: refuses ${name}, touching nothing`, () => {
    claimRow(row);
    const r = run(["drop-claim", "1237"]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("FAILED at not a claim");
    expect(r.out).toContain(why);
    expect(calls().some((l) => l.includes("pr close") || l.includes("DELETE"))).toBe(false);
  });
}

test("drop-claim: refuses a bad PR number and claude-config", () => {
  expect(run(["drop-claim", "abc"]).code).toBe(1);
  writeFileSync(f("origin"), "https://github.com/codeapplied/claude-config.git\n");
  claimRow();
  const r = run(["drop-claim", "5"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("navigator's");
});

test("drop-claim: a branch that moved since the PR's last commit is left alone", () => {
  claimRow({ oid: "abc123" });
  writeFileSync(f("ref-sha"), "def456\n");
  const r = run(["drop-claim", "1237"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("the branch moved");
  expect(calls().some((l) => l.includes("DELETE"))).toBe(false);
});

// The four gates (#1326). Each refusal has a case; each passes when its condition is met.
const merged = () => calls().some((l) => l.includes("pr merge"));
const openThenMerged = () => writeFileSync(f("states"), "OPEN\nMERGED\n");
// The reviewer account's comments, oldest first, as ship reads them (#1339); clean() is an all-clear review of the fake head.
const HEAD = "0123456789abcdef0123456789abcdef01234567";
const reviewed = (...bodies: string[]) => writeFileSync(f("pr-comments"), JSON.stringify(bodies));
// An opus review unless a test names its tier (#1397): opus meets every verdict, so the tests below are about other gates.
const buildReview = (pr: number, what: string, f: ReturnType<typeof parseReport>, d: string, head: string, base?: string, tier: Tier = "opus") =>
  buildTiered(pr, what, f, d, head, tier, base);
const clean = (head = HEAD, tier: Tier = "opus") => buildReview(77, "x", [], "2026-12-28", head, undefined, tier);

test("open (D20): red tests for the changed files stop the push and show the output", () => {
  writeFileSync(f("changed"), "scripts/vm/ship\n");
  writeFileSync(f("tests-rc"), "1");
  writeFileSync(f("tests-out"), "1 fail: ship.test.ts");
  const r = run(["open", "382"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at tests");
  expect(r.out).toContain("1 fail: ship.test.ts");
  expect(calls().some((l) => l.includes("git push"))).toBe(false);
  expect(readFileSync(log, "utf8")).toContain("tests scripts/vm/ship");
});

test("open (D20): green tests push; a change with no files (the claim) runs none", () => {
  writeFileSync(f("changed"), "scripts/vm/ship\n");
  expect(run(["open", "382"]).code).toBe(0);
  expect(readFileSync(log, "utf8")).toContain("tests scripts/vm/ship");
  rmSync(f("calls.log"));
  rmSync(f("changed"));
  expect(run(["open", "382"]).code).toBe(0);
  expect(readFileSync(log, "utf8")).not.toContain("tests ");
});

test("land (D23): a PR with no review comment is refused before it merges", () => {
  writeFileSync(f("verdict"), "sonnet: no protected place touched\n");
  writeFileSync(f("pr-files"), "scripts/vm/ship\n");
  reviewed("just a note");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at review");
  expect(merged()).toBe(false);
});

test("land (#1392): a spec verdict still needs the review comment; only skip goes without", () => {
  writeFileSync(f("verdict"), "spec: skills, rules, agents or agent docs, and no code\n");
  writeFileSync(f("pr-files"), ".claude/skills/x/SKILL.md\n");
  reviewed("just a note");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at review");
  expect(merged()).toBe(false);
});

test("land (Q-1392-1): a file the PR adds reaches review-model.ts as --added; an edited one doesn't", () => {
  reviewOn();
  writeFileSync(f("pr-files"), ".claude/skills/new/SKILL.md\n.claude/skills/old/SKILL.md\n");
  writeFileSync(f("pr-added"), ".claude/skills/new/SKILL.md\n");
  reviewed(clean());
  run(["land", "77"]);
  const line = calls().find((l) => l.startsWith("review-model"))!;
  expect(line).toContain("--added .claude/skills/new/SKILL.md");
  expect(line).not.toContain("--added .claude/skills/old/SKILL.md");
});

test("land (#1396 D2): review-model.ts gets the PR's head as --head, so a skill's frontmatter is read there", () => {
  reviewOn();
  writeFileSync(f("pr-files"), ".claude/skills/old/SKILL.md\n");
  reviewed(clean());
  run(["land", "77"]);
  const line = calls().find((l) => l.startsWith("review-model"))!;
  // options first, then `--`, so a file named like an option stays a file (security review of #1396)
  expect(line).toBe("review-model --head 0123456789abcdef0123456789abcdef01234567 -- .claude/skills/old/SKILL.md");
});

test("land (#1396, review of PR #1404 code-2): a skill-file PR whose head this folder lacks fetches it before the pick", () => {
  reviewOn();
  writeFileSync(f("pr-files"), ".claude/skills/old/SKILL.md\n");
  writeFileSync(f("no-head"), "");
  reviewed(clean());
  run(["land", "77"]);
  const all = calls();
  const fetch = all.findIndex((l) => l === "git fetch -q origin 0123456789abcdef0123456789abcdef01234567");
  const model = all.findIndex((l) => l.startsWith("review-model"));
  expect(fetch).toBeGreaterThan(-1);
  expect(model).toBeGreaterThan(fetch);
  // no skill file: no fetch, even with the head missing
  // the PR open again, so the second land reaches the review step (fix review of PR #1404, code-1)
  rmSync(log, { force: true });
  openThenMerged();
  writeFileSync(f("pr-files"), "scripts/disk-space.ts\n");
  run(["land", "77"]);
  expect(calls().some((l) => l.startsWith("review-model"))).toBe(true);
  expect(calls().some((l) => l.startsWith("git fetch -q origin 0123"))).toBe(false);
});

test("land (D23): a review comment lets it merge; a skip verdict needs none", () => {
  openThenMerged();
  writeFileSync(f("verdict"), "opus: touches gh-app\n");
  writeFileSync(f("pr-files"), "scripts/vm/gh-app\n");
  reviewed(clean());
  expect(run(["land", "77"]).code).toBe(0);
  expect(merged()).toBe(true);
  rmSync(f("calls.log"));
  writeFileSync(f("verdict"), "skip: notes only\n");
  rmSync(f("pr-comments"));
  openThenMerged();
  expect(run(["land", "77"]).code).toBe(0);
});

// #1328 (#1325 D28): the review passing posts the `review` status GitHub's ruleset on main requires.
test("land (#1328): a passed review posts the review status on the PR's head commit, before the merge", () => {
  openThenMerged();
  writeFileSync(f("verdict"), "opus: touches gh-app\n");
  writeFileSync(f("pr-files"), "scripts/vm/gh-app\n");
  reviewed(clean());
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  const calls = readFileSync(log, "utf8");
  // The helper checks the review itself (#1345): ship hands it the PR's number, never a commit id.
  expect(calls).toContain("gh-app review status navigator 77 \n");
  expect(calls).not.toContain("success reviewed");
  expect(r.out).toContain("review status posted on 0123456: reviewed (helper)");
  expect(calls.indexOf("review status")).toBeLessThan(calls.indexOf("pr merge"));
  // The head is read once, before the checks; the status and the merge both hold to it (security review of #1328).
  expect(calls.indexOf("--json headRefOid")).toBeLessThan(calls.indexOf("/pulls/77/files"));
  expect(calls.match(/--json headRefOid/g)).toHaveLength(2); // before the checks, and again just before the status
  expect(calls).toContain("pr merge 77 --auto --merge --match-head-commit 0123456789abcdef0123456789abcdef01234567");
});

test("land (#1328): a head that moves while the review is checked stops before any status or merge", () => {
  openThenMerged();
  writeFileSync(f("verdict"), "opus: touches gh-app\n");
  writeFileSync(f("pr-files"), "scripts/vm/gh-app\n");
  reviewed(clean());
  writeFileSync(f("heads"), "0123456789abcdef0123456789abcdef01234567\nfedcba9876543210fedcba9876543210fedcba98\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at review: PR #77's head moved from 0123456 to fedcba9");
  expect(calls().some((l) => l.includes("review status") || l.includes("pr merge"))).toBe(false);
  rmSync(f("heads"));
});

test("land (#1328): a skip verdict posts the status with the skip note; a failed post warns and goes on", () => {
  openThenMerged();
  writeFileSync(f("verdict"), "skip: notes only (docs)\n");
  rmSync(f("pr-comments"), { force: true });
  writeFileSync(f("fail"), "review status");
  writeFileSync(f("fail-out"), "gh-app: no installation permission");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("WARNING: the review status was not posted");
  expect(r.out).toContain("gh-app: no installation permission");
  // Any refusal but the old helper's usage line is final: no second try with a commit id (#1345).
  expect(readFileSync(log, "utf8")).not.toContain("success no review needed");
  rmSync(f("fail")); rmSync(f("fail-out"));
});

test("land (#1345): the helper before #1345 refuses the PR form, so the old form goes, with the skip note", () => {
  openThenMerged();
  writeFileSync(f("verdict"), "skip: notes only (docs)\n");
  rmSync(f("pr-comments"), { force: true });
  writeFileSync(f("old-helper"), "");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  const calls = readFileSync(log, "utf8");
  expect(calls).toContain("gh-app review status navigator 77 \n");
  expect(calls).toContain("gh-app review status navigator 0123456789abcdef0123456789abcdef01234567 success no review needed: notes only (docs)");
  expect(r.out).toContain("review status posted on 0123456 by the helper before #1345");
  expect(calls.indexOf("success no review")).toBeLessThan(calls.indexOf("pr merge"));
});

test("land (#1345): a status the helper posted on another commit stops the merge", () => {
  openThenMerged();
  writeFileSync(f("verdict"), "opus: touches gh-app\n");
  writeFileSync(f("pr-files"), "scripts/vm/gh-app\n");
  reviewed(clean());
  writeFileSync(f("posted-head"), "fedcba9876543210fedcba9876543210fedcba98");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at review: the helper posted the review status on fedcba9876543210fedcba9876543210fedcba98");
  expect(calls().some((l) => l.includes("pr merge"))).toBe(false);
});

test("land (D23): an unreadable review verdict is no verdict, so it stops", () => {
  writeFileSync(f("verdict"), "garbage\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at read the review verdict");
  expect(merged()).toBe(false);
});

test("land (D24): a PR of only data/resumes files passes on a resume-review record, not on resume/ build code", () => {
  writeFileSync(f("verdict"), "sonnet: no protected place touched\n");
  writeFileSync(f("pr-files"), "data/resumes/base.md\n");
  reviewed("nothing here");
  expect(run(["land", "77"]).out).toContain("FAILED at review");
  openThenMerged();
  reviewed("<!-- resume-review pr=77 -->\nclean");
  expect(run(["land", "77"]).code).toBe(0);
  rmSync(f("calls.log"));
  openThenMerged();
  writeFileSync(f("pr-files"), "data/resumes/base.md\nresume/build.ts\n");
  const r = run(["land", "77"]);
  expect(r.out).toContain("FAILED at review");
  expect(merged()).toBe(false);
});

test("land (D32): a closing issue with unticked boxes is refused and its boxes listed", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("boxes-rc"), "1");
  writeFileSync(f("boxes-out"), "- [ ] the gate");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at open boxes");
  expect(r.out).toContain("#1326:");
  expect(r.out).toContain("- [ ] the gate");
  expect(merged()).toBe(false);
});

test("land (D32): a failing box read is a stop, not a pass", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("boxes-rc"), "2");
  writeFileSync(f("boxes-out"), "open-boxes: gh failed");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at read #1326's boxes");
  expect(merged()).toBe(false);
});

test("land (D31): a small PR whose description has no change map is refused", () => {
  writeFileSync(f("pr-body"), "Small change: no issue.\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at change map");
  expect(merged()).toBe(false);
});

test("land (D31): a closing issue's change map is written into the PR before the merge and linked from the issue", () => {
  openThenMerged();
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\n");
  writeFileSync(f("map-out"), "| scripts/vm/ship | gates |");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  const c = calls();
  const edit = c.findIndex((l) => l.includes("pr edit 77 --body") && l.includes("<!-- change-map -->") && l.includes("| scripts/vm/ship | gates |"));
  expect(edit).toBeGreaterThan(-1);
  expect(c.findIndex((l) => l.includes("pr merge"))).toBeGreaterThan(edit);
  expect(c.some((l) => l.includes("issue comment 1326") && l.includes("## Change map") && l.includes("Change map: PR #77"))).toBe(true);
});

test("land (D31): a change map script that fails stops the merge", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("map-rc"), "1");
  writeFileSync(f("map-out"), "boom");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at change map");
  expect(merged()).toBe(false);
});

test("land (security review): only the reviewer account's comments are read, and a truncated file list stops", () => {
  writeFileSync(f("verdict"), "sonnet: no protected place touched\n");
  writeFileSync(f("pr-files"), "scripts/vm/ship\n");
  writeFileSync(f("pr-count"), "3001");
  const r = run(["land", "77"]);
  expect(r.out).toContain("FAILED at review");
  expect(r.out).toContain("changes 3001 files but GitHub listed 1");
  rmSync(f("pr-count"));
  reviewed(clean());
  openThenMerged();
  expect(run(["land", "77"]).code).toBe(0);
  expect(readFileSync(log, "utf8")).toContain('select(.author.login == "codeapplied-reviewer")');
});

test("land (security review): a map that changes the closing issues is refused", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("closing-after"), "1326\n5\n");
  const r = run(["land", "77"], { SHIP_CLOSING_TEST: "1" });
  expect(r.code).toBe(1);
  expect(r.out).toContain("changed PR #77's closing issues");
  expect(merged()).toBe(false);
});

// #1339: the review is bound to the commit it read.
const H2 = "fedcba9876543210fedcba9876543210fedcba98";
const blocking = `### 1. 🔴 The gate skips a check
- Mark: 🔴 fix before merge
- Kind: bug
- Blocks merge: yes
- Plain words: a step is missed.
- Why it matters: a merge goes through.
- Where: scripts/vm/ship:1
- Checked by: read it
- Before → after:
  \`\`\`diff
  - a
  + b
  \`\`\`
- Options: A. fix (recommended) · B. keep
- New to this?: none
`;
const reviewOn = () => { openThenMerged(); writeFileSync(f("verdict"), "opus: touches gh-app\n"); writeFileSync(f("pr-files"), "scripts/vm/gh-app\n"); };

test("land (#1339): a stale review, of a head before the PR's, is refused before any status or merge", () => {
  reviewOn();
  reviewed(clean(H2));
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at review: the review covers fedcba9, but PR #77's head is 0123456");
  expect(calls().some((l) => l.includes("review status") || l.includes("pr merge"))).toBe(false);
  // the old-format comment, with no reviewed commit, is no review either
  reviewed("<sub>PR #77 · checked by codeapplied-reviewer · 2026-12-26 IST</sub>");
  openThenMerged();
  expect(run(["land", "77"]).out).toContain("has no review comment bound to a commit");
});

test("land (#1397): the verdict's tier reaches the gate; a review lighter than it is refused, the right one lands", () => {
  reviewOn(); // verdict opus: touches gh-app
  reviewed(clean(HEAD, "sonnet"));
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at review: the review at 0123456 ran the sonnet tier, but PR #77's files need opus");
  expect(calls().some((l) => l.includes("review status") || l.includes("pr merge"))).toBe(false);
  // a sonnet: PR passes on a sonnet review; a spec review of it is refused
  openThenMerged();
  writeFileSync(f("verdict"), "sonnet: no protected place touched\n");
  reviewed(clean(HEAD, "spec"));
  expect(run(["land", "77"]).out).toContain("ran the spec tier, but PR #77's files need sonnet");
  openThenMerged();
  reviewed(clean(HEAD, "sonnet"));
  expect(run(["land", "77"]).code).toBe(0);
  expect(merged()).toBe(true);
});

test("land (#1339, #1386): a blocking finding with no stamp is refused; fix commits after the review need a fresh one", () => {
  reviewOn();
  reviewed(buildReview(77, "x", parseReport(blocking), "2026-12-28", HEAD));
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("finding 1 of the review at 0123456 holds the merge with no decision stamp");
  expect(merged()).toBe(false);
  const review = buildReview(77, "x", parseReport(blocking), "2026-12-28", H2);
  // the fix commit moved the head to HEAD; a stamp there is not a review of it (the default, #1386)
  openThenMerged();
  reviewed(review, stampReview(77, ["1 fixed abc1234"], "2026-12-28", HEAD));
  const stamped = run(["land", "77"]);
  expect(stamped.code).toBe(1);
  expect(stamped.out).toContain("the commits after it need a review (a fix review");
  // a fix review of the commits since fedcba9 lands, its link checked against GitHub's history (#1339 D1)
  openThenMerged();
  rmSync(f("calls.log"));
  reviewed(review, stampReview(77, ["1 fixed abc1234"], "2026-12-28", HEAD), buildReview(77, "x", [], "2026-12-28", HEAD, H2));
  expect(run(["land", "77"]).code).toBe(0);
  expect(readFileSync(f("calls.log"), "utf8")).toContain(`compare/${H2}...${HEAD}`);
});

test("land (#1339 D1): every fix-review link is checked against GitHub's history; a rewritten branch stops", () => {
  const H3 = "1111111111111111111111111111111111111111";
  fake("gate-links", `echo "links ${H3}:${H2},${H2}:${HEAD} reviewed at 0123456 (fix reviews back to the full one at 1111111)"`);
  reviewOn();
  const ok = run(["land", "77"], { SHIP_REVIEW_GATE: f("gate-links") });
  expect(ok.code).toBe(0);
  const log = readFileSync(f("calls.log"), "utf8");
  expect(log).toContain(`compare/${H3}...${H2}`);
  expect(log).toContain(`compare/${H2}...${HEAD}`);
  expect(ok.out).toContain("ship: review: reviewed at 0123456 (fix reviews back to the full one at 1111111)");
  openThenMerged();
  rmSync(f("calls.log"));
  writeFileSync(f("compare"), "diverged\n");
  const bad = run(["land", "77"], { SHIP_REVIEW_GATE: f("gate-links") });
  expect(bad.code).toBe(1);
  expect(bad.out).toContain("the reviewed commit 1111111 is not in the history of fedcba9 (compare: diverged)");
  expect(merged()).toBe(false);
  // a garbled links line is no answer
  fake("gate-bad", `echo "links nonsense note"`);
  openThenMerged();
  expect(run(["land", "77"], { SHIP_REVIEW_GATE: f("gate-bad") }).out).toContain("FAILED at read the review: unexpected gate output");
});

test("land (#1339): a renamed file's old path reaches review-model.ts, so moving a protected file keeps its review", () => {
  reviewOn();
  writeFileSync(f("pr-files"), "scripts/vm/elsewhere\n");
  writeFileSync(f("pr-renames"), "scripts/vm/gh-app\n");
  reviewed(clean());
  expect(run(["land", "77"]).code).toBe(0);
  const line = calls().find((l) => l.startsWith("review-model"))!;
  expect(line).toContain("scripts/vm/elsewhere");
  expect(line).toContain("scripts/vm/gh-app");
  expect(readFileSync(log, "utf8")).toContain("gh api --paginate repos/codeapplied/navigator/pulls/77/files");
  // the count is of new paths only: a rename is one changed file
  openThenMerged();
  expect(run(["land", "77"]).out).not.toContain("GitHub listed");
});

test("land (#1339): a map that changes the closing set puts the description back before it stops", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("closing-after"), "1326\n5\n");
  writeFileSync(f("pr-body"), "Closes #1326\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("so the description was put back without the map");
  const edits = calls().filter((l) => l.includes("pr edit 77 --body"));
  expect(edits).toHaveLength(2);
  expect(edits[0]).toContain("<!-- change-map -->");
  expect(edits[1]).not.toContain("change-map");
  expect(edits[1]).toContain("Closes #1326");
});

test("land (#1339): the baseline is the description without an earlier map, and quoted titles lose their closing words and markers", () => {
  openThenMerged();
  writeFileSync(f("closing"), "1326\n");
  // an earlier run left a map behind; the strip edit comes first, and the closing set is read after it
  writeFileSync(f("pr-body"), "Closes #1326\n\n<!-- change-map -->\n## Change map\n\nCloses #5\n<!-- /change-map -->\n");
  writeFileSync(f("map-out"), "  #1384 open Closes #5 and fixes o/r#6 <!-- /change-map --> scripts/review/fixtures/a.json");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  const c = calls();
  const edits = c.filter((l) => l.includes("pr edit 77 --body"));
  expect(edits[0]).not.toContain("change-map");
  expect(c.slice(c.indexOf(edits[0]), c.indexOf(edits[1])).some((l) => l.includes("closingIssuesReferences"))).toBe(true);
  const wj = "\u2060";
  expect(edits[1]).toContain(`C${wj}loses #5 and f${wj}ixes o/r#6 &lt;!-- /change-map --&gt;`);
  expect(edits[1]).toContain("scripts/review/fixtures/a.json"); // a path holding 'fix' is not a keyword
  expect(edits[1].match(/<!-- \/change-map -->/g)).toHaveLength(1);
});

test("land (#1339): an earlier map in a CRLF description is still taken out of the baseline", () => {
  openThenMerged();
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\r\n\r\n<!-- change-map -->\r\n## Change map\r\n\r\nCloses #5\r\n<!-- /change-map -->\r\n");
  expect(run(["land", "77"]).code).toBe(0);
  const edits = calls().filter((l) => l.includes("pr edit 77 --body"));
  expect(edits[0]).not.toContain("Closes #5");
  expect(edits[1].match(/<!-- change-map -->/g)).toHaveLength(1);
});

test("land (review of PR #1384): a map build that fails after the old map was taken out puts the description back as found", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\n\n<!-- change-map -->\n## Change map\n\nold\n<!-- /change-map -->\n");
  writeFileSync(f("map-rc"), "1");
  writeFileSync(f("map-out"), "boom");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at change map");
  const edits = calls().filter((l) => l.includes("pr edit 77 --body"));
  expect(edits).toHaveLength(2);
  expect(edits[0]).not.toContain("change-map");
  expect(edits[1]).toContain("<!-- change-map -->");
  expect(edits[1]).toContain("old");
});

// #1386 second round, review of PR #1384 round 2.
test("land (#1386): a failed build puts the old map back neutralised, so a closing word in it does not return", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\n\n<!-- change-map -->\n## Change map\n\nCloses #5\n<!-- /change-map -->\n");
  writeFileSync(f("map-rc"), "1");
  writeFileSync(f("map-out"), "boom");
  expect(run(["land", "77"]).code).toBe(1);
  const back = calls().filter((l) => l.includes("pr edit 77 --body"))[1];
  expect(back).toContain("<!-- change-map -->");
  expect(back).toContain("<!-- /change-map -->");
  expect(back).toContain("C\u2060loses #5");
  expect(back).toContain("Closes #1326"); // the PR's own line is outside the map, untouched
});

test("land (review of PR #1384 round 2): a failed closing read after the strip puts the map back", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\n\n<!-- change-map -->\n## Change map\n\nold\n<!-- /change-map -->\n");
  // the closing reads before any edit pass; the one after the strip edit fails
  writeFileSync(f("closing-fail-after-edit"), "");
  const r = run(["land", "77"]);
  rmSync(f("closing-fail-after-edit"));
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at read PR #77: HTTP 502");
  const edits = calls().filter((l) => l.includes("pr edit 77 --body"));
  expect(edits).toHaveLength(2);
  expect(edits[0]).not.toContain("change-map");
  expect(edits[1]).toContain("<!-- change-map -->");
  expect(edits[1]).toContain("old");
});

test("land (review of PR #1384 round 2): a change-map start line with no end line stops before any edit", () => {
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\n\n<!-- change-map -->\nnotes the builder wrote\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("lines that don't pair up in order");
  expect(calls().some((l) => l.includes("pr edit 77 --body"))).toBe(false);
  // equal counts in the wrong order stop too (#1386 row 10)
  writeFileSync(f("pr-body"), "Closes #1326\n<!-- /change-map -->\nmine\n<!-- change-map -->\nmore\n");
  rmSync(f("calls.log"));
  const end = run(["land", "77"]);
  expect(end.code).toBe(1);
  expect(end.out).toContain("lines that don't pair up in order");
  expect(calls().some((l) => l.includes("pr edit 77 --body"))).toBe(false);
});

test("land (review of PR #1384 round 3): a PR that no longer closes an issue gets its old map back, neutralised", () => {
  openThenMerged();
  // a map from an earlier run, and no closing issue now
  writeFileSync(f("pr-body"), "Small change now.\n\n<!-- change-map -->\n## Change map\n\n| a | b | Closes #5 |\n<!-- /change-map -->\n");
  const r = run(["land", "77"]);
  expect(r.code).toBe(0);
  const edits = calls().filter((l) => l.includes("pr edit 77 --body"));
  expect(edits).toHaveLength(2);
  expect(edits[0]).not.toContain("change-map");
  expect(edits[1]).toContain("## Change map");
  expect(edits[1]).toContain("C\u2060loses #5");
});

// #1386 rows 11 and 12 (security review of PR #1384 at 0f10487).
test("land (#1386): neutralise breaks keywords beside '_' and keeps entity-written ones as text", () => {
  openThenMerged();
  writeFileSync(f("closing"), "1326\n");
  writeFileSync(f("pr-body"), "Closes #1326\n");
  writeFileSync(f("map-out"), "  #9 open _Closes #5_ and &#67;loses #6, fix,fixes #7 scripts/review/fixtures/a.json");
  expect(run(["land", "77"]).code).toBe(0);
  const edit = calls().find((l) => l.includes("pr edit 77 --body") && l.includes("<!-- change-map -->"))!;
  const wj = "\u2060";
  expect(edit).toContain(`_C${wj}loses #5_`);
  expect(edit).toContain("&amp;#67;loses #6");
  expect(edit).toContain(`f${wj}ix,f${wj}ixes #7`);
  expect(edit).toContain("scripts/review/fixtures/a.json");
});

test("land (#1386): a put-back old map that makes the PR close an issue is taken out again, and ship stops", () => {
  // no closing issue before; the put-back (a missed keyword, say) makes GitHub report one
  writeFileSync(f("pr-body"), "Small.\n\n<!-- change-map -->\n## Change map\n\nrow\n<!-- /change-map -->\n");
  writeFileSync(f("closing-by-edits"), "-\n-\n5\n-\n");
  const r = run(["land", "77"]);
  rmSync(f("closing-by-edits"));
  expect(r.code).toBe(1);
  expect(r.out).toContain("the old map, put back, made PR #77 close 5");
  const edits = calls().filter((l) => l.includes("pr edit 77 --body"));
  expect(edits).toHaveLength(3); // strip, put back, take out again
  expect(edits[2]).not.toContain("change-map");
  expect(merged()).toBe(false);
});

test("land (#1386): a put-back that GitHub refuses stops ship instead of checking the local copy", () => {
  writeFileSync(f("pr-body"), "Small.\n\n<!-- change-map -->\n## Change map\n\nUNIQROW\n<!-- /change-map -->\n");
  writeFileSync(f("fail"), "UNIQROW");
  writeFileSync(f("fail-out"), "HTTP 502");
  const r = run(["land", "77"]);
  rmSync(f("fail")); rmSync(f("fail-out"));
  expect(r.code).toBe(1);
  expect(r.out).toContain("could not put the old map back into PR #77's description");
  expect(merged()).toBe(false);
});

// ship note (#1393): a real git repo stands in for the main folder, and a bare one for gh-app's mirror, so the
// commit built with no worktree is read back from git itself. GitHub stays the fake above.
const REVIEW_MODEL_REAL = `${process.execPath} ${join(import.meta.dir, "../review-model.ts")}`;
function noteRepo() {
  const root = mkdtempSync(join(tmpdir(), "navigator-ship-note-"));
  const g = (cwd: string, ...a: string[]) => {
    const r = Bun.spawnSync(["git", ...a], { cwd, env: gitEnv, stdout: "pipe", stderr: "pipe" });
    if (r.exitCode !== 0) throw new Error(`git ${a.join(" ")}: ${r.stderr}`);
    return r.stdout.toString().trim();
  };
  Bun.spawnSync(["mkdir", "-p", join(root, "mirrors")]);
  g(root, "init", "-q", "--bare", "-b", "main", join(root, "mirrors/navigator.git"));
  const main = join(root, "navigator");
  g(root, "init", "-q", "-b", "main", main);
  Bun.spawnSync(["mkdir", "-p", join(main, "docs/research"), join(main, "docs/slips"), join(main, ".claude/rules")]);
  writeFileSync(join(main, "docs/slips/2026-12.md"), "# Slips\n\n- one\n");
  writeFileSync(join(main, ".claude/rules/x.md"), "rule\n");
  writeFileSync(join(main, "CLAUDE.md"), "top\n");
  g(main, "add", "-A"); g(main, "commit", "-qm", "init");
  g(main, "remote", "add", "origin", "https://github.com/codeapplied/navigator.git");
  g(main, "push", "-q", join(root, "mirrors/navigator.git"), "main");
  g(main, "fetch", "-q", join(root, "mirrors/navigator.git"), "+refs/heads/*:refs/remotes/origin/*");
  return { root, main, g };
}
const gitEnv = { PATH: "/usr/bin:/bin", HOME: dir, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
function runNote(repo: { root: string; main: string }, args: string[], extra: Record<string, string> = {}, cwd = repo.main) {
  const p = Bun.spawnSync(["bash", SCRIPT, ...args], {
    cwd, timeout: 20000, stdin: "ignore", stdout: "pipe", stderr: "pipe",
    env: { ...env, ...gitEnv, SHIP_GIT: "git", SHIP_MAIN_ROOT: repo.main, SHIP_MIRRORS: join(repo.root, "mirrors"), SHIP_REVIEW_MODEL: REVIEW_MODEL_REAL, ...extra },
  });
  return { code: p.exitCode, out: p.stdout.toString().trim() + p.stderr.toString().trim() };
}
const ghCalls = () => calls().filter((l) => l.startsWith("gh-app"));

test("note (#1393, #1427 D6): a reworded rule is refused as wording before any GitHub call", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, ".claude/rules/x.md"), "rule, reworded\n");
  const r = runNote(r0, ["note", "--title", "Reword a rule", ".claude/rules/x.md"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at refused: wording is not a note (skip:");
  expect(ghCalls()).toEqual([]);
  expect(r0.g(r0.main, "branch", "--list", "note-*")).toBe("");
  // A note mixed with a code file falls to the fuller tier too.
  writeFileSync(join(r0.main, "docs/research/a.md"), "a\n");
  writeFileSync(join(r0.main, "x.ts"), "1\n");
  expect(runNote(r0, ["note", "--title", "Mixed", "docs/research/a.md", "x.ts"]).out).toContain("FAILED at refused: not all auto-stamp files (sonnet:");
  expect(ghCalls()).toEqual([]);
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (#1393): a path that climbs out, starts at /, or is a link is refused before the verdict is read", () => {
  const r0 = noteRepo();
  Bun.spawnSync(["ln", "-s", "../../CLAUDE.md", join(r0.main, "docs/research/link.md")]);
  Bun.spawnSync(["ln", "-s", "../.claude", join(r0.main, "docs/research/sub")]);
  for (const p of ["docs/research/../../CLAUDE.md", "/etc/passwd", "./docs/research/a.md", "docs/research//a.md", "docs/research/link.md", "docs/research/sub/rules/x.md", "docs/research/none.md"]) {
    const r = runNote(r0, ["note", "--title", "Sneak", p]);
    expect(r.code).toBe(1);
    expect(r.out).toContain("FAILED at refused");
  }
  expect(calls()).toEqual([]);
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (#1393): a note is committed on origin/main with no worktree, pushed, opened with its map, and auto-merge turned on", () => {
  const r0 = noteRepo();
  const messy = "# Agents' \"tiers\" — Ship/Show/Ask\r\n\nCloses #5 in a quote, a tab\there, ünïcode.\n";
  writeFileSync(join(r0.main, "docs/research/tiers.md"), messy);
  writeFileSync(join(r0.main, "docs/slips/2026-12.md"), "# Slips\n\n- one\n- two\n");
  writeFileSync(f("pr-files"), "docs/research/tiers.md\ndocs/slips/2026-12.md\n");
  writeFileSync(f("states"), "OPEN\n");
  const before = r0.g(r0.main, "status", "--porcelain");
  const r = runNote(r0, ["note", "--title", "Closes #9: research on tiers", "--slug", "tiers", "docs/research/tiers.md", "docs/slips/2026-12.md"]);
  expect(r.out).toContain("auto-merge is on for PR #77");
  expect(r.code).toBe(0);
  // The branch holds exactly the folder's bytes, on origin/main, and the folder itself is untouched.
  expect(r0.g(r0.main, "rev-parse", "note-tiers^")).toBe(r0.g(r0.main, "rev-parse", "origin/main"));
  expect(r0.g(r0.main, "show", "note-tiers:docs/research/tiers.md") + "\n").toBe(messy);
  expect(r0.g(r0.main, "diff", "--name-only", "origin/main", "note-tiers")).toBe("docs/research/tiers.md\ndocs/slips/2026-12.md");
  expect(r0.g(r0.main, "status", "--porcelain")).toBe(before);
  const c = ghCalls();
  expect(c).toContain("gh-app git push navigator origin note-tiers");
  const create = c.find((l) => l.startsWith("gh-app gh pr create"))!;
  expect(create).toContain("## Change map");
  expect(create).toContain("| 📝 Note | added | `docs/research/tiers.md` | revert this PR |");
  expect(create).toContain("| 📝 Note | edited | `docs/slips/2026-12.md` | revert this PR |");
  expect(create).not.toMatch(/Closes #9/); // neutralised in the PR's title and body, so the PR closes nothing
  expect(r0.g(r0.main, "log", "-1", "--format=%B", "note-tiers")).not.toMatch(/Closes #9/); // nor its commit on main
  expect(c.some((l) => l.includes("pr merge 77 --auto --merge"))).toBe(true);
  expect(c.some((l) => l.includes("pr checks"))).toBe(false); // no waiting: ship wait does that
  // The gates read this repo's file list, not one named by the note's slug (a local slug would hide the repo's).
  expect(c.some((l) => l.includes("api --paginate repos/codeapplied/navigator/pulls/77/files"))).toBe(true);
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (#1393): a file changed on origin/main since the folder's copy stops before anything is pushed", () => {
  const r0 = noteRepo();
  const other = join(r0.root, "other");
  r0.g(r0.root, "clone", "-q", join(r0.root, "mirrors/navigator.git"), other);
  writeFileSync(join(other, "docs/slips/2026-12.md"), "# Slips\n\n- someone else's\n");
  r0.g(other, "commit", "-qam", "theirs"); r0.g(other, "push", "-q", "origin", "main");
  writeFileSync(join(r0.main, "docs/slips/2026-12.md"), "# Slips\n\n- mine\n");
  const r = runNote(r0, ["note", "--title", "Mine", "docs/slips/2026-12.md"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at main moved");
  expect(ghCalls().some((l) => l.includes("git push") || l.includes("pr create"))).toBe(false);
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (#1393): red touched tests stop it before the push; it runs once, with no retry", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/a.md"), "a\n");
  writeFileSync(f("tests-rc"), "1"); writeFileSync(f("tests-out"), "1 fail\n");
  const r = runNote(r0, ["note", "--title", "A note", "docs/research/a.md"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at tests");
  expect(calls().filter((l) => l.startsWith("tests ")).length).toBe(1);
  expect(ghCalls().some((l) => l.includes("git push"))).toBe(false);
  rmSync(r0.root, { recursive: true, force: true });
});

test("wait (#1393): a failed check ends the wait with its output, after one read and no write", () => {
  writeFileSync(f("states"), "OPEN\n");
  writeFileSync(f("checks"), "test\tfail\t1m\thttps://x/run/1\n"); writeFileSync(f("checks-rc"), "1");
  const r = run(["wait", "77"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("FAILED at checks: test\tfail");
  const c = calls();
  expect(c.filter((l) => l.includes("pr checks")).length).toBe(1);
  expect(c.some((l) => /pr (merge|edit|create|ready|close)|api --write|git push/.test(l))).toBe(false);
});

test("wait (#1393): pending checks keep it waiting; a merge ends it with the cleanup line", () => {
  writeFileSync(f("states"), "OPEN\nOPEN\nMERGED\n");
  writeFileSync(f("checks"), "test\tpending\n"); writeFileSync(f("checks-rc"), "8");
  const r = run(["wait", "77"], { SHIP_TIMEOUT: "5" });
  expect(r.code).toBe(0);
  expect(r.out).toContain("PR #77 merged: run ship land 77 to clean up");
  // A run that times out says so and names the rerun.
  writeFileSync(f("states"), "OPEN\n");
  // A run that times out with green checks says GitHub's reason, so a repeat isn't blind (review of PR #1398, code-10).
  expect(run(["wait", "77"]).out).toContain("FAILED at wait for the merge: still OPEN after 0s (GitHub says: MERGEABLE BEHIND); run ship wait 77 again");
  // A reason GitHub won't give is said as unread, and the wait still ends.
  writeFileSync(f("why-fail"), "");
  const u = run(["wait", "77"]);
  expect(u.code).toBe(1);
  expect(u.out).toContain("(GitHub says: unread: HTTP 502); run ship wait 77 again");
});

test("land (#1393): a merged note's cleanup stages the main folder's matching copies, so main-ff can move it on", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/a.md"), "landed\n");
  writeFileSync(join(r0.main, "docs/slips/2026-12.md"), "# Slips\n\n- edited again after the PR\n");
  // main now holds the note's content for a.md, and an older edit of the slips file.
  const other = join(r0.root, "other");
  r0.g(r0.root, "clone", "-q", join(r0.root, "mirrors/navigator.git"), other);
  Bun.spawnSync(["mkdir", "-p", join(other, "docs/research")]);
  writeFileSync(join(other, "docs/research/a.md"), "landed\n");
  writeFileSync(join(other, "docs/slips/2026-12.md"), "# Slips\n\n- the PR's\n");
  r0.g(other, "add", "-A"); r0.g(other, "commit", "-qm", "note"); r0.g(other, "push", "-q", "origin", "main");
  writeFileSync(f("states"), "MERGED\n"); writeFileSync(f("head-name"), "note-a\n");
  writeFileSync(f("pr-files"), "docs/research/a.md\ndocs/slips/2026-12.md\n");
  const r = runNote(r0, ["land", "77"]);
  expect(r.out).toContain("PR #77 landed");
  const staged = r0.g(r0.main, "diff", "--cached", "--name-only");
  expect(staged).toBe("docs/research/a.md"); // the slips file differs from main, so it is left alone
  rmSync(r0.root, { recursive: true, force: true });
});

// Review of PR #1398 (round 1): each kept find, on real git.
test("note (review code-4): the commit and PR title keep '&' and lose only closing words; the body is neutralised", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/qa.md"), "q & a\n");
  const r = runNote(r0, ["note", "--title", "Q&A notes: fix list", "--slug", "qa", "--why", "Resolves #3 <!-- x -->", "docs/research/qa.md"]);
  expect(r.code).toBe(0);
  const wj = "\u2060";
  expect(r0.g(r0.main, "log", "-1", "--format=%s", "note-qa")).toBe(`Q&A notes: f${wj}ix list`);
  expect(r0.g(r0.main, "log", "-1", "--format=%b", "note-qa")).toContain(`R${wj}esolves #3 <!-- x -->`);
  const create = ghCalls().find((l) => l.startsWith("gh-app gh pr create"))!;
  expect(create).toContain(`--title Q&A notes: f${wj}ix list --body`);
  expect(create).toContain(`Q&amp;A notes: f${wj}ix list`);
  expect(create).toContain(`R${wj}esolves #3 &lt;!-- x --&gt;`);
  rmSync(r0.root, { recursive: true, force: true });
});

test("note, open (review code-2): an option with no value stops at once instead of looping", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/a.md"), "a\n");
  for (const o of ["--title", "--slug", "--why"]) {
    const r = runNote(r0, ["note", "--title", "T", "docs/research/a.md", o]);
    expect(r.out).toContain(`FAILED at arguments: ${o} needs a value`);
  }
  for (const o of ["--title", "--note", "--slug"]) {
    const p = Bun.spawnSync(["bash", SCRIPT, "open", "382", o], { env, timeout: 10000, stdout: "pipe", stderr: "pipe" });
    expect(p.stdout.toString()).toContain(`FAILED at arguments: ${o} needs a value`);
  }
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (review code-1): run from a subfolder, it still reads each path from the repo's top", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/a.md"), "the top's\n");
  Bun.spawnSync(["mkdir", "-p", join(r0.main, "docs/docs/research")]);
  writeFileSync(join(r0.main, "docs/docs/research/a.md"), "a decoy\n");
  const r = runNote(r0, ["note", "--title", "From below", "--slug", "below", "docs/research/a.md"], {}, join(r0.main, "docs"));
  expect(r.code).toBe(0);
  expect(r0.g(r0.main, "show", "note-below:docs/research/a.md")).toBe("the top's");
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (review code-5, code-8): a name with a space, '|' or a backtick is refused before any call", () => {
  const r0 = noteRepo();
  for (const n of ["docs/research/my note.md", "docs/research/a|b.md", "docs/research/a`b.md"]) {
    writeFileSync(join(r0.main, n), "x\n");
    const r = runNote(r0, ["note", "--title", "T", n]);
    expect(r.out).toContain("FAILED at refused");
    expect(r.out).toContain("no space, '|' or backtick");
  }
  expect(calls()).toEqual([]);
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (review code-7, code-3): a file keeps its mode on main, and the temporary index is removed", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/run.md"), "one\n");
  chmodSync(join(r0.main, "docs/research/run.md"), 0o755);
  r0.g(r0.main, "add", "docs/research/run.md"); r0.g(r0.main, "commit", "-qm", "exec");
  r0.g(r0.main, "push", "-q", join(r0.root, "mirrors/navigator.git"), "main");
  r0.g(r0.main, "fetch", "-q", join(r0.root, "mirrors/navigator.git"), "+refs/heads/*:refs/remotes/origin/*");
  writeFileSync(join(r0.main, "docs/research/run.md"), "two\n");
  writeFileSync(join(r0.main, "docs/research/new.md"), "new\n");
  const tmp = join(r0.root, "tmp"); Bun.spawnSync(["mkdir", "-p", tmp]);
  const r = runNote(r0, ["note", "--title", "Modes", "--slug", "modes", "docs/research/run.md", "docs/research/new.md"], { TMPDIR: tmp });
  expect(r.code).toBe(0);
  expect(r0.g(r0.main, "ls-tree", "note-modes", "docs/research/run.md").split(" ")[0]).toBe("100755");
  expect(r0.g(r0.main, "ls-tree", "note-modes", "docs/research/new.md").split(" ")[0]).toBe("100644");
  expect(Bun.spawnSync(["ls", "-A", tmp]).stdout.toString().trim()).toBe("");
  rmSync(r0.root, { recursive: true, force: true });
});

test("note (review code-9): where auto-merge is off and the PR merged at once, it says merged, not 'GitHub merges it'", () => {
  const r0 = noteRepo();
  writeFileSync(join(r0.main, "docs/research/a.md"), "a\n");
  writeFileSync(f("fail"), "--auto"); writeFileSync(f("fail-out"), "auto merge is not allowed for this repository\n");
  const r = runNote(r0, ["note", "--title", "Now", "--slug", "now", "docs/research/a.md"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("PR #77 is merged (auto-merge is off here)");
  expect(r.out).not.toContain("GitHub merges it once the checks pass");
  rmSync(r0.root, { recursive: true, force: true });
});

test("open (#1429): a protected file with plain files is refused before the tests and the push, naming the files to split out", () => {
  // The real picker, on claude-config PR #95's files (settings.json with skills and lavish.md).
  writeFileSync(f("changed"), "settings.json\nskills/yaarjoy-git/SKILL.md\nlavish.md\n");
  const r = run(["open", "382"], { SHIP_REVIEW_MODEL: REVIEW_MODEL_REAL });
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at mixed PR: protected settings.json with plain skills/yaarjoy-git/SKILL.md, lavish.md");
  expect(calls().some((l) => l.startsWith("tests ") || l.includes("git push"))).toBe(false);
  // Protected files with their own tests go on.
  rmSync(f("calls.log"));
  writeFileSync(f("changed"), "scripts/review-model.ts\nscripts/review-model.test.ts\nscripts/review/runs.ts\n");
  expect(run(["open", "382"], { SHIP_REVIEW_MODEL: REVIEW_MODEL_REAL }).code).toBe(0);
  expect(calls().some((l) => l.includes("git push"))).toBe(true);
});

test("open (#1429): a mixed-check answer that is neither 'not mixed' nor 'mixed:' stops loudly", () => {
  writeFileSync(f("changed"), "scripts/vm/ship\n");
  writeFileSync(f("mixed-out"), "error: something broke\n");
  const r = run(["open", "382"]);
  expect(r.code).toBe(1);
  expect(r.out).toContain("ship: FAILED at read the review verdict: error: something broke");
  expect(calls().some((l) => l.includes("git push"))).toBe(false);
});
