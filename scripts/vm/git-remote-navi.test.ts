import { test, expect, afterAll } from "bun:test";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "navigator-git-remote-navi-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const sh = (cmd: string, cwd = dir, env: Record<string, string> = {}) => {
  const r = Bun.spawnSync(["sh", "-c", cmd], { cwd, env: { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, GIT_CONFIG_NOSYSTEM: "1", ...env } });
  return { code: r.exitCode, out: r.stdout.toString().trim(), err: r.stderr.toString().trim() };
};
const bin = join(dir, "bin");
mkdirSync(bin);
const log = join(dir, "calls.log");
const mirrors = join(dir, "mirrors");

// The helper under its real name on PATH, and a fake gh-app that logs its arguments.
writeFileSync(join(bin, "git-remote-navi"), readFileSync(join(import.meta.dir, "git-remote-navi")));
chmodSync(join(bin, "git-remote-navi"), 0o755);
writeFileSync(join(bin, "gh-app"), `#!/bin/sh\necho "gh-app $*" >> "${log}"\n`);
chmodSync(join(bin, "gh-app"), 0o755);
const env = { NAVI_GHAPP: join(bin, "gh-app"), NAVI_MIRRORS: mirrors, NAVI_PROJECT: join(dir, "work") };

// The mirror holds one commit on main; the clone's origin is the https address, rewritten to navi:: at run time.
sh(`mkdir -p mirrors && git init -q --bare -b main mirrors/navigator.git && git init -q -b main work && cd work && git -c user.name=t -c user.email=t@t commit -q --allow-empty -m one && git push -q ../mirrors/navigator.git main`);
sh(`git remote add origin https://github.com/codeapplied/navigator.git && git config url.navi::navigator.insteadOf https://github.com/codeapplied/navigator.git`, join(dir, "work"));

test("plain git fetch origin refreshes through gh-app, then reads the mirror", () => {
  writeFileSync(log, "");
  const r = sh("git fetch -q origin && git rev-parse origin/main", join(dir, "work"), env);
  expect(r.code).toBe(0);
  expect(r.out).toBe(sh("git rev-parse main", join(dir, "work")).out);
  expect(readFileSync(log, "utf8")).toContain("gh-app git fetch navigator origin");
});

test("plain git push origin hands the branch to gh-app and reports ok", () => {
  writeFileSync(log, "");
  sh("git switch -q -c issue-1-x", join(dir, "work"));
  const r = sh("git push origin issue-1-x", join(dir, "work"), env);
  expect(r.code).toBe(0);
  expect(readFileSync(log, "utf8")).toContain("gh-app git push navigator origin issue-1-x:issue-1-x");
});

test("a repo outside the four is refused", () => {
  const r = sh("git-remote-navi origin navi::elsewhere </dev/null", dir, env);
  expect(r.code).toBe(1);
  expect(r.err).toContain("not one of navigator");
});

test("git push origin HEAD sends the branch HEAD is on", () => {
  writeFileSync(log, "");
  const r = sh("git push origin HEAD", join(dir, "work"), env);
  expect(r.code).toBe(0);
  expect(readFileSync(log, "utf8")).toContain("gh-app git push navigator origin issue-1-x:issue-1-x");
});

test("a push naming a commit id or deleting a branch is answered with the right words", () => {
  const sha = sh("git rev-parse HEAD", join(dir, "work")).out;
  const r = sh(`git push origin ${sha}:refs/heads/other`, join(dir, "work"), env);
  expect(r.code).not.toBe(0);
  expect(r.err).toContain("name a branch");
  const d = sh("git push origin :main", join(dir, "work"), env);
  expect(d.err).toContain("gh-app gh api --write -X DELETE repos/codeapplied/navigator/git/refs/heads/<branch>");
});

test("a push from a second copy of the repo is refused, since gh-app would push the project folder's branches", () => {
  sh("git clone -q work second && cd second && git remote set-url origin https://github.com/codeapplied/navigator.git && git config url.navi::navigator.insteadOf https://github.com/codeapplied/navigator.git");
  writeFileSync(log, "");
  const r = sh("git push origin issue-1-x", join(dir, "second"), env);
  expect(r.code).not.toBe(0);
  expect(r.err).toContain("push works only from");
  expect(readFileSync(log, "utf8")).not.toContain("git push");
});
