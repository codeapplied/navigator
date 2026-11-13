import { test, expect, afterAll } from "bun:test";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "navigator-git-shim-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const log = join(dir, "calls.log");
// Fake gh-app and fake real git: both only log their arguments; `remote get-url` answers from REMOTE_URL.
const fake = (name: string, body: string) => { writeFileSync(join(dir, name), `#!/bin/sh\n${body}\n`); chmodSync(join(dir, name), 0o755); };
fake("gh-app", `echo "gh-app $*" >> "${log}"`);
fake("git", `if [ "$1" = remote ]; then echo "$REMOTE_URL"; exit 0; fi\necho "git $*" >> "${log}"`);

const shim = join(import.meta.dir, "git-shim");
const run = (args: string[], url = "https://github.com/codeapplied/navigator.git") => {
  writeFileSync(log, "");
  const r = Bun.spawnSync(["sh", shim, ...args], {
    env: { PATH: "/usr/bin:/bin", GIT_SHIM_REAL: join(dir, "git"), GIT_SHIM_GHAPP: join(dir, "gh-app"), GIT_SHIM_MIRRORS: "/m", REMOTE_URL: url },
  });
  return { code: r.exitCode, calls: readFileSync(log, "utf8").trim().split("\n").filter(Boolean), err: r.stderr.toString() };
};

test("fetch of a navigator remote goes through gh-app, then reads the mirror", () => {
  const r = run(["fetch", "origin", "main"]);
  expect(r.code).toBe(0);
  expect(r.calls).toEqual(["gh-app git fetch navigator origin", "git fetch -q /m/navigator.git +refs/heads/*:refs/remotes/origin/*"]);
  expect(run(["fetch", "-q"]).calls[0]).toBe("gh-app git fetch navigator origin");
});

test("push goes through gh-app with the branch, the current one when none is named, and -n kept", () => {
  expect(run(["push", "origin", "issue-1-x"]).calls).toEqual(["gh-app git push navigator origin issue-1-x"]);
  expect(run(["push", "-n", "origin", "b"]).calls).toEqual(["gh-app git push navigator origin --dry-run b"]);
});

test("every other call goes straight to the real git", () => {
  expect(run(["status"]).calls).toEqual(["git status"]);
  expect(run(["fetch", "origin"], "https://github.com/someone-else/x.git").calls).toEqual(["git fetch origin"]);
  expect(run(["push", "--force", "origin", "main"]).calls).toEqual(["git push --force origin main"]);
  expect(run(["fetch", "--all"]).calls).toEqual(["git fetch --all"]);
});
