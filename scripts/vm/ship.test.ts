import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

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
        if [[ "$*" == *closingIssuesReferences* ]]; then cat "${f("closing")}" 2>/dev/null
        elif [[ "$*" == *headRefName* ]]; then echo issue-382-ship-command; else
          s=$(head -1 "${f("states")}"); [ "$(wc -l < "${f("states")}")" -gt 1 ] && sed -i 1d "${f("states")}"; echo "$s"; fi ;;
      checks) cat "${f("checks")}"; exit $(cat "${f("checks-rc")}") ;;
    esac ;;
  "gh api") cat "${f("subs")}" 2>/dev/null ;;
esac
exit 0`);
fake("git", `${common("git")}
case "$1" in
  remote) cat "${f("origin")}" ;;
  branch) if [ "$2" = --show-current ]; then cat "${f("branch")}"; else cat "${f("branch-out")}"; exit $(cat "${f("branch-rc")}"); fi ;;
  log) echo "Add the thing (#382)" ;;
  rev-parse) echo "${dir}/gitdir" ;;
esac
exit 0`);
fake("main-ff", `echo "main-ff $*" >> "${log}"; echo "main-ff: the main folder is current"`);
chmodSync(f("main-ff"), 0o644); // like the real main-ff.sh (git mode 100644): ship must run it through bash

const env = { PATH: "/usr/bin:/bin", SHIP_GH: f("gh-app"), SHIP_GIT: f("git"), SHIP_MAIN_FF: f("main-ff"),
  SHIP_POLL: "0", SHIP_TIMEOUT: "0", SHIP_LOCK_WAIT: "0" };
function run(args: string[], extra: Record<string, string> = {}) {
  const p = Bun.spawnSync(["bash", SCRIPT, ...args], { env: { ...env, ...extra }, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
}
const calls = () => (existsSync(log) ? readFileSync(log, "utf8").trim().split("\n").map((l) => l.trim()) : []);

beforeEach(() => {
  for (const n of ["calls.log", "fail", "fail-out", "lock", "closing", "subs"]) rmSync(f(n), { force: true });
  rmSync(f("gitdir"), { recursive: true, force: true });
  Bun.spawnSync(["mkdir", "-p", f("gitdir")]);
  writeFileSync(f("origin"), "https://github.com/codeapplied/navigator.git\n");
  writeFileSync(f("branch"), "issue-382-ship-command\n");
  writeFileSync(f("states"), "OPEN\nOPEN\nMERGED\n");
  writeFileSync(f("checks"), "test\tpass\n");
  writeFileSync(f("checks-rc"), "0");
  writeFileSync(f("branch-out"), "Deleted branch issue-382-ship-command (was abc).\n");
  writeFileSync(f("branch-rc"), "0");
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

test("open: refuses main and a missing issue number", () => {
  writeFileSync(f("branch"), "main\n");
  expect(run(["open", "382"]).out).toContain("FAILED at branch");
  writeFileSync(f("branch"), "issue-382-x\n");
  expect(run(["open"]).out).toContain("FAILED at arguments");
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
});

test("land: claude-config adds -R to every gh call, --delete-branch, fetches through gh-app, no main-ff", () => {
  writeFileSync(f("origin"), "git@github.com:codeapplied/claude-config.git\n");
  const r = run(["land", "77"], { SHIP_TIMEOUT: "100" });
  expect(r.code).toBe(0);
  const c = calls();
  const ghCalls = c.filter((l) => l.startsWith("gh-app gh"));
  expect(ghCalls.length).toBeGreaterThan(3);
  for (const l of ghCalls) expect(l).toContain("-R codeapplied/claude-config");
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
  expect(merges[1]).toContain("--merge --delete-branch");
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
