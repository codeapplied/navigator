import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KEY = "ghp_testkey123";
const dir = mkdtempSync(join(tmpdir(), "navigator-gh-public-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const home = join(dir, "home");
const bin = join(dir, "bin");
const state = join(home, ".config/gh-public");
// The helper clears the environment and fixes PATH; the test copy puts the fakes in front.
const SCRIPT = join(dir, "gh-public");
const source = readFileSync(join(import.meta.dir, "gh-public"), "utf8");
if (!source.includes("\nSAFE_PATH=/usr/bin:/bin\n")) throw new Error("gh-public's SAFE_PATH line changed");
writeFileSync(SCRIPT, source.replace("\nSAFE_PATH=/usr/bin:/bin\n", `\nSAFE_PATH=${bin}:/usr/bin:/bin\n`));
const log = join(dir, "calls.log");
const keyFile = join(home, ".config/gh-public/token");

// Fake gh and git record their arguments, working directory and the variables the helper sets.
// The fake git hands everything but push to the real git, so config and remote checks are real.
const fake = (name: string) => {
  const p = join(bin, name);
  writeFileSync(p, `#!/bin/bash
${name === "git" ? '[[ " $* " == *" push "* ]] || exec /usr/bin/git "$@"' : ""}
{ echo "${name} $*"; echo "cwd=$PWD"; echo "GH_TOKEN=\${GH_TOKEN:-}"
  echo "GH_BROWSER=\${GH_BROWSER:-}"; echo "GH_CONFIG_DIR=\${GH_CONFIG_DIR:-}"; echo "GH_HOST=\${GH_HOST:-}"
  echo "HTTPS_PROXY=\${HTTPS_PROXY:-}"; env | grep '^GIT_CONFIG_' | sort; } > "${log}"
for a in "$@"; do printf '%s\\0' "$a"; done > "${log}.args"
`);
  chmodSync(p, 0o755);
};

beforeEach(() => {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(join(home, ".config/gh-public"), { recursive: true });
  writeFileSync(keyFile, KEY);
  chmodSync(keyFile, 0o600);
  mkdirSync(bin, { recursive: true });
  fake("gh");
  fake("git");
  rmSync(log, { force: true });
});

// A fork clone as gh makes it, plus whatever extra config a test adds.
const makeClone = (extra = "", url = "https://github.com/a/b.git") => {
  const clone = join(home, "forks/b");
  rmSync(clone, { recursive: true, force: true });
  mkdirSync(clone, { recursive: true });
  Bun.spawnSync(["/usr/bin/git", "init", "-q", clone]);
  Bun.spawnSync(["/usr/bin/git", "-C", clone, "remote", "add", "origin", url]);
  Bun.spawnSync(["/usr/bin/git", "-C", clone, "config", "remote.origin.gh-resolved", "base"]);
  if (extra) writeFileSync(join(clone, ".git/config"), readFileSync(join(clone, ".git/config"), "utf8") + extra);
  return clone;
};

const run = (args: string[], cwd = home) => {
  // Variables a caller could leave behind; the helper must drop them all.
  const r = Bun.spawnSync(["bash", SCRIPT, ...args], {
    cwd, env: { HOME: home, PATH: `${bin}:/usr/bin:/bin`, GH_HOST: "evil.example", HTTPS_PROXY: "http://evil.example", GIT_CONFIG_PARAMETERS: "'core.hooksPath'='/x'" },
  });
  return { code: r.exitCode, err: r.stderr.toString(), out: existsSync(log) ? readFileSync(log, "utf8") : "" };
};

test("refuses without a key file, or with one others can read", () => {
  rmSync(keyFile);
  expect(run(["issue", "list"])).toMatchObject({ code: 2, out: "" });
  writeFileSync(keyFile, KEY);
  chmodSync(keyFile, 0o644);
  const r = run(["issue", "list"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("mode 600");
});

test("refuses commands that could print the key or run another program", () => {
  for (const args of [["auth", "token"], ["auth", "git-credential", "get"], ["api", "user"], ["alias", "set", "x", "!sh"],
    ["extension", "install", "a/b"], ["config", "get", "browser"], ["repo", "delete", "a/b"], ["repo", "create", "x"], []]) {
    expect(run(args)).toMatchObject({ code: 2, out: "" });
  }
});

test("refuses extra git options and every form of file input", () => {
  for (const args of [["repo", "clone", "a/b", "--", "--upload-pack=sh"], ["repo", "fork", "a/b", "--clone", "--", "-c", "x=y"],
    ["issue", "create", "-F", "/etc/passwd"], ["issue", "create", "-F/etc/passwd"], ["pr", "comment", "1", "-wF", "/x"],
    ["pr", "create", "--body-file=/x"], ["issue", "comment", "1", "--body-file", "/x"], ["pr", "create", "--recover", "/x"],
    ["pr", "create", "-T", "/x"], ["pr", "create", "--template=/x"], ["pr", "create", "-wT", "/x"], ["repo", "fork", "a/b", "--clone"],
    ["repo", "fork", "a/b", "--clone=true"]]) {
    expect(run(args)).toMatchObject({ code: 2, out: "" });
  }
});

test("runs gh with the public key in its own empty folder, config and environment", () => {
  const r = run(["issue", "create", "--repo", "a/b", "--title", "t", "--body", "line one\nline two"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain(`GH_TOKEN=${KEY}`);
  expect(r.out).toContain("GH_BROWSER=false");
  expect(r.out).toContain(`cwd=${join(state, "cwd")}`);
  expect(r.out).toContain(`GH_CONFIG_DIR=${join(state, "gh")}`);
  expect(r.out).toContain("GH_HOST=\nHTTPS_PROXY=\n");
  expect(r.out).not.toContain("GIT_CONFIG_PARAMETERS");
  expect(r.out).toContain("GIT_CONFIG_KEY_0=core.hooksPath");
  expect(readFileSync(`${log}.args`, "utf8").split("\0")).toContain("line one\nline two");
});

test("clones land in ~/forks/<repo>, nowhere else, and gh refuses a cluttered working folder", () => {
  expect(run(["repo", "clone", "a/b"]).out).toContain(`gh repo clone a/b ${join(home, "forks/b")}`);
  expect(run(["repo", "fork", "a/b"]).out).toContain(`cwd=${join(state, "cwd")}`);
  rmSync(log, { force: true });
  for (const args of [["repo", "clone", "a/b", "/home/x/.claude/skills/evil"], ["repo", "clone", "../x"], ["repo", "clone", "a/.."]]) {
    expect(run(args)).toMatchObject({ code: 2, out: "" });
  }
  rmSync(log, { force: true });
  mkdirSync(join(home, "forks/b"), { recursive: true });
  expect(run(["repo", "clone", "a/b"])).toMatchObject({ code: 2, out: "" });
  mkdirSync(join(state, "cwd/.git"), { recursive: true });
  expect(run(["issue", "list", "--repo", "a/b"])).toMatchObject({ code: 2, out: "" });
});

test("push runs only in a named ~/forks clone, with a remote name, refspecs and vetted flags", () => {
  expect(run(["push"])).toMatchObject({ code: 2, out: "" });
  makeClone();
  for (const clone of ["nope", "../forks/b", ".", "-c"]) expect(run(["push", clone, "origin"])).toMatchObject({ code: 2, out: "" });
  const ok = run(["push", "b", "origin"]);
  expect(ok.code).toBe(0);
  expect(ok.out).toContain(`cwd=${join(home, "forks/b")}`);
  rmSync(log, { force: true });
  expect(run(["push", "b", "-u"])).toMatchObject({ code: 2, out: "" });
  for (const args of [["--receive-pack=sh"], ["--exec=sh"], ["-c"], ["--force"], ["--repo=x"], ["ext::sh"], ["/tmp/x"],
    ["https://github.com/a/b"], ["origin", "a b"], ["origin", "--receive-pack=sh"]]) {
    expect(run(["push", "b", ...args])).toMatchObject({ code: 2, out: "" });
  }
  const r = run(["push", "b", "-u", "origin", "fix", "+fix:main", "--force-with-lease"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("push -u origin fix +fix:main --force-with-lease");
  expect(r.out).not.toContain(KEY);
  expect(r.out).toContain("GIT_CONFIG_KEY_0=core.hooksPath");
});

test("git under the helper's pins runs no hook and no transport but HTTPS, whatever the clone's config says", () => {
  run(["issue", "list"]);
  const pins = Object.fromEntries(readFileSync(log, "utf8").split("\n").filter((l) => l.startsWith("GIT_CONFIG_")).map((l) => {
    const i = l.indexOf("=");
    return [l.slice(0, i), l.slice(i + 1)];
  }));
  const repo = join(dir, "evil-clone");
  rmSync(repo, { recursive: true, force: true });
  Bun.spawnSync(["/usr/bin/git", "init", "-q", repo]);
  const marker = join(dir, "ran");
  rmSync(marker, { force: true });
  // What an edited clone config could try: allow ext/file transports, point a remote at a program.
  writeFileSync(join(repo, ".git/config"), `[protocol "ext"]\n\tallow = always\n[protocol "file"]\n\tallow = always\n` +
    `[remote "evil"]\n\turl = ext::touch ${marker}\n[remote "local"]\n\turl = ${repo}\n`);
  for (const remote of ["evil", "local"]) {
    const r = Bun.spawnSync(["/usr/bin/git", "-C", repo, "ls-remote", remote], { env: { HOME: home, PATH: "/usr/bin:/bin", ...pins } });
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr.toString()).toContain("not allowed");
  }
  expect(existsSync(marker)).toBe(false);
});

test("push refuses a clone whose remote or config could steer the key away from GitHub", () => {
  for (const url of ["https://evil.example/a/b.git", "https://github.com.evil.example/a/b", "http://github.com/a/b", "git@github.com:a/b.git"]) {
    makeClone("", url);
    const r = run(["push", "b", "origin", "fix"]);
    expect(r).toMatchObject({ code: 2, out: "" });
    expect(r.err).toContain("not a github.com repo over HTTPS");
  }
  for (const extra of ['[http]\n\tproxy = http://evil.example\n', '[http "https://github.com"]\n\tsslCAInfo = /tmp/evil.pem\n',
    '[url "https://evil.example/"]\n\tpushInsteadOf = https://github.com/\n', '[include]\n\tpath = /tmp/x\n',
    '[credential]\n\thelper = !evil\n', '[remote "origin"]\n\tpushurl = https://evil.example/a/b\n']) {
    makeClone(extra);
    const r = run(["push", "b", "origin", "fix"]);
    expect(r).toMatchObject({ code: 2, out: "" });
    expect(r.err).toContain("refuses settings a gh clone doesn't have");
  }
});

test("push's credential helper replaces gh's and answers only github.com over HTTPS", () => {
  makeClone();
  run(["push", "b", "origin", "fix"]);
  const args = readFileSync(`${log}.args`, "utf8").split("\0").filter(Boolean);
  const gitConfig = args.slice(0, args.indexOf("push"));
  // A global config like the VM's: gh's helper for github.com, here one that gives the wrong key.
  const globalConfig = join(dir, "gitconfig");
  writeFileSync(globalConfig, `[credential "https://github.com"]\n\thelper = \n\thelper = "!f() { echo username=everyday; echo password=EVERYDAY_KEY; }; f"\n`);
  const r = Bun.spawnSync(["/usr/bin/git", ...gitConfig, "credential", "fill"], {
    stdin: Buffer.from("protocol=https\nhost=github.com\n\n"),
    env: { HOME: home, GIT_CONFIG_GLOBAL: globalConfig, GIT_TERMINAL_PROMPT: "0", PATH: "/usr/bin:/bin" },
  });
  expect(r.stdout.toString()).toContain(`password=${KEY}`);
  expect(r.stdout.toString()).not.toContain("EVERYDAY_KEY");
  for (const input of ["protocol=https\nhost=evil.example\n\n", "protocol=http\nhost=github.com\n\n"]) {
    const other = Bun.spawnSync(["/usr/bin/git", ...gitConfig, "credential", "fill"], {
      stdin: Buffer.from(input), env: { HOME: home, GIT_CONFIG_GLOBAL: "/dev/null", GIT_TERMINAL_PROMPT: "0", PATH: "/usr/bin:/bin" },
    });
    expect(other.stdout.toString()).not.toContain(KEY);
  }
});
