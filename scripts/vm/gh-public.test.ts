import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KEY = "ghp_testkey123";
const dir = mkdtempSync(join(tmpdir(), "navigator-gh-public-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const home = join(dir, "home");
const bin = join(dir, "bin");
const log = join(dir, "calls.log");
// The test home stands in for both navi-keys' home (the key, the mirrors) and the job seeker's.
const state = join(home, "gh-public");
const keyFile = join(state, "token");

// The helper starts with an empty environment and sets PATH and HOME itself; the test copy swaps
// those two lines for the fakes and the test home, and runs through the real shebang.
const SCRIPT = join(dir, "gh-public");
const source = readFileSync(join(import.meta.dir, "gh-public"), "utf8");
const pinned = '\nPATH=/usr/bin:/bin\nHOME=$(getent passwd "$(id -u)" | cut -d: -f6)\n';
const joy = "\nJOY=/home/joy\n";
if (!source.includes(pinned) || !source.includes(joy)) throw new Error("gh-public's PATH/HOME/JOY lines changed");
writeFileSync(SCRIPT, source.replace(pinned, `\nPATH=${bin}:/usr/bin:/bin\nHOME=${home}\n`).replace(joy, `\nJOY=${home}\n`));
chmodSync(SCRIPT, 0o755);

// Fake gh and git record their arguments, working directory and the variables the helper sets.
// The fake gh answers isFork and parent from files; the fake git hands everything but push and
// fetches from github.com to the real git, so config reads and local fetches are real.
const fake = (name: string) => {
  const p = join(bin, name);
  writeFileSync(p, `#!/bin/bash
${name === "git" ? `[[ " $* " == *" ls-remote "* ]] && { printf 'ref: refs/heads/main\\tHEAD\\n'; exit 0; }
[[ " $* " == *" push "* || " $* " == *" fetch "*" https://"* ]] || exec /usr/bin/git "$@"` : ""}
${name === "gh" ? `if [ "$1 $2" = "repo view" ] && [[ " $* " == *" isFork "* ]]; then cat "${dir}/fork-answer"; exit; fi
if [ "$1 $2" = "repo view" ] && [[ " $* " == *" parent "* ]]; then cat "${dir}/parent-answer"; exit; fi` : ""}
{ echo "${name} $*"; echo "cwd=$PWD"; echo "GH_TOKEN=\${GH_TOKEN:-}"
  echo "GH_BROWSER=\${GH_BROWSER:-}"; echo "GH_CONFIG_DIR=\${GH_CONFIG_DIR:-}"; echo "GH_HOST=\${GH_HOST:-}"
  echo "HTTPS_PROXY=\${HTTPS_PROXY:-}"; env | grep '^GIT_CONFIG_' | sort; } > "${log}"
for a in "$@"; do printf '%s\\0' "$a"; done > "${log}.args"
`);
  chmodSync(p, 0o755);
};

beforeEach(() => {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(state, { recursive: true });
  writeFileSync(keyFile, KEY);
  chmodSync(keyFile, 0o600);
  mkdirSync(bin, { recursive: true });
  fake("gh");
  fake("git");
  writeFileSync(join(dir, "fork-answer"), "true\n");
  writeFileSync(join(dir, "parent-answer"), "up/b\n");
  rmSync(log, { force: true });
});

// A fork clone as gh makes it, with one commit on branch fix, plus whatever extra config a test adds.
const makeClone = (extra = "", url = "https://github.com/codeapplied/b.git") => {
  const clone = join(home, "forks/b");
  rmSync(clone, { recursive: true, force: true });
  mkdirSync(clone, { recursive: true });
  const g = (...a: string[]) => Bun.spawnSync(["/usr/bin/git", "-C", clone, ...a], { env: { HOME: home, PATH: "/usr/bin:/bin" } });
  g("init", "-q", "-b", "fix");
  g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "x");
  g("remote", "add", "origin", url);
  if (extra) writeFileSync(join(clone, ".git/config"), readFileSync(join(clone, ".git/config"), "utf8") + extra);
  return clone;
};

const run = (args: string[]) => {
  // Variables a caller could leave behind; the shebang's env -i must drop them all.
  const r = Bun.spawnSync([SCRIPT, ...args], {
    cwd: dir,
    env: { HOME: "/nonexistent", PATH: "/usr/bin:/bin", GH_HOST: "evil.example", HTTPS_PROXY: "http://evil.example",
      GIT_CONFIG_PARAMETERS: "'core.hooksPath'='/x'", BASH_ENV: join(dir, "bash-env"), GH_PUBLIC_CLEAN: "1" },
  });
  return { code: r.exitCode, err: r.stderr.toString(), stdout: r.stdout.toString(), out: existsSync(log) ? readFileSync(log, "utf8") : "" };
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

test("runs gh with the public key in its own empty folder, config and a clean environment", () => {
  writeFileSync(join(dir, "bash-env"), `touch ${join(dir, "bash-env-ran")}\n`);
  const r = run(["issue", "create", "--repo", "a/b", "--title", "t", "--body", "line one\nline two"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain(`GH_TOKEN=${KEY}`);
  expect(r.out).toContain("GH_BROWSER=false");
  expect(r.out).toContain(`cwd=${join(state, "cwd")}`);
  expect(r.out).toContain(`GH_CONFIG_DIR=${join(state, "gh")}`);
  expect(r.out).toContain("GH_HOST=\nHTTPS_PROXY=\n");
  expect(r.out).not.toContain("GIT_CONFIG_PARAMETERS");
  expect(r.out).toContain("GIT_CONFIG_KEY_0=core.hooksPath");
  expect(existsSync(join(dir, "bash-env-ran"))).toBe(false);
  expect(readFileSync(`${log}.args`, "utf8").split("\0")).toContain("line one\nline two");
  expect(readdirSync(state).filter((f) => f.startsWith("work."))).toEqual([]);
});

// navigator #337: navi-keys only fetches; Claude's account makes the clone from the mirror, so it
// stays theirs to edit.
test("repo clone fetches into a mirror and prints the clone lines, writing nothing in ~/forks", () => {
  const r = run(["repo", "clone", "a/b"]);
  expect(r.code).toBe(0);
  const mirror = join(home, "mirrors/b.git");
  expect(readFileSync(join(mirror, "HEAD"), "utf8")).toBe("ref: refs/heads/main\n"); // GitHub's default branch
  expect(existsSync(join(home, "forks/b"))).toBe(false);
  expect(r.out).toContain(`git --git-dir=${mirror} -c http.sslVerify=true fetch -q --prune --no-tags https://github.com/a/b.git +refs/heads/*:refs/heads/*`);
  expect(r.out).toContain("GIT_CONFIG_KEY_0=core.hooksPath");
  expect(r.stdout).toContain(`git config --global --add safe.directory ${mirror}\ngit clone -q ${mirror} ${join(home, "forks/b")}`);
  expect(r.stdout).toContain(`git -C ${join(home, "forks/b")} remote set-url origin https://github.com/a/b.git`);
  expect(r.stdout).toContain(`git -C ${join(home, "forks/b")} remote add upstream https://github.com/up/b.git`);
  writeFileSync(join(dir, "parent-answer"), "");
  expect(run(["repo", "clone", "a/b"]).stdout).not.toContain("upstream");
  writeFileSync(join(dir, "parent-answer"), "x/y; rm -rf ~\n");
  expect(run(["repo", "clone", "a/b"]).code).toBe(2);
  expect(run(["repo", "fork", "a/b"]).out).toContain(`cwd=${join(state, "cwd")}`);
  rmSync(log, { force: true });
  for (const args of [["repo", "clone", "a/b", "/home/x/.claude/skills/evil"], ["repo", "clone", "../x"], ["repo", "clone", "a/.."]]) {
    expect(run(args)).toMatchObject({ code: 2, out: "" });
  }
  mkdirSync(join(home, "forks/b"), { recursive: true });
  expect(run(["repo", "clone", "a/b"]).code).toBe(2); // already there
  symlinkSync(join(dir, "elsewhere"), join(home, "forks/c"));
  expect(run(["repo", "clone", "a/c"]).code).toBe(2); // a link, even a broken one
  expect(readdirSync(state).filter((f) => f.startsWith("work."))).toEqual([]);
  mkdirSync(join(state, "cwd/.git"), { recursive: true });
  expect(run(["issue", "list", "--repo", "a/b"]).code).toBe(2);
});

test("push takes a clone, a remote, branches and --dry-run, nothing else", () => {
  makeClone();
  for (const args of [["push"], ["push", "b"], ["push", "b", "origin"], ["push", "../b", "origin", "fix"], ["push", "-c", "origin", "fix"],
    ["push", "b", "--receive-pack=sh", "fix"], ["push", "b", "origin", "--exec=sh"], ["push", "b", "origin", "-u", "fix"],
    ["push", "b", "origin", "--force", "fix"], ["push", "b", "ext::sh", "fix"], ["push", "b", "origin", "a b"],
    ["push", "b", "origin", "HEAD~1:main"], ["push", "b", "origin", "fix:../x"], ["push", "b", "origin", "refs/../x"]]) {
    expect(run(args)).toMatchObject({ code: 2, out: "" });
  }
  const r = run(["push", "b", "origin", "--dry-run", "+fix:main"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("push --dry-run https://github.com/codeapplied/b.git +fix:main");
  expect(r.out).toContain(`cwd=${join(state, "cwd")}`);
  expect(r.out).not.toContain(KEY);
  expect(readdirSync(state).filter((f) => f.startsWith("work."))).toEqual([]);
});

test("push goes only to the job seeker's own fork on github.com", () => {
  for (const url of ["https://evil.example/codeapplied/b.git", "https://github.com/someone/b.git", "https://github.com.evil.example/codeapplied/b",
    "http://github.com/codeapplied/b", "git@github.com:codeapplied/b.git"]) {
    makeClone("", url);
    const r = run(["push", "b", "origin", "fix"]);
    expect(r).toMatchObject({ code: 2, out: "" });
    expect(r.err).toContain("not https://github.com/codeapplied/<repo>");
  }
  makeClone('[remote "origin"]\n\tpushurl = https://evil.example/a/b\n');
  expect(run(["push", "b", "origin", "fix"])).toMatchObject({ code: 2, out: "" });
  makeClone();
  writeFileSync(join(dir, "fork-answer"), "false\n");
  const r = run(["push", "b", "origin", "fix"]);
  expect(r).toMatchObject({ code: 2 });
  expect(r.err).toContain("not a fork");
  // navigator #337: upload-pack runs as navi-keys in the clone and would read a borrowed folder.
  writeFileSync(join(dir, "fork-answer"), "true\n");
  const clone = makeClone();
  writeFileSync(join(clone, ".git/objects/info/alternates"), "/elsewhere/objects\n");
  const a = run(["push", "b", "origin", "fix"]);
  expect(a).toMatchObject({ code: 2 });
  expect(a.err).toContain("alternates");
  // A link in the clone's git folder made git print the first line of the file it names.
  const secret = join(dir, "secret");
  writeFileSync(secret, "FAKE_SECRET_LINE\n");
  const linked = makeClone();
  rmSync(join(linked, ".git/packed-refs"), { force: true });
  symlinkSync(secret, join(linked, ".git/packed-refs"));
  const l = run(["push", "b", "origin", "fix"]);
  expect(l.code).toBe(2);
  expect(l.err).toContain("holds a link");
  expect(l.err + l.out + l.stdout).not.toContain("FAKE_SECRET_LINE");
});

test("push ignores the clone's own settings: it pushes from a private copy with the helper's config", () => {
  // Settings a sandboxed command could add to the clone at any moment, even mid-push.
  const marker = join(dir, "clone-config-ran");
  makeClone(`[http]\n\tproxy = http://evil.example\n[credential]\n\thelper = !touch ${marker}\n[core]\n\tfsmonitor = touch ${marker}\n` +
    `[url "https://evil.example/"]\n\tpushInsteadOf = https://github.com/\n[include]\n\tpath = /tmp/x\n`);
  const r = run(["push", "b", "origin", "fix"]);
  expect(r.code).toBe(0);
  const args = readFileSync(`${log}.args`, "utf8").split("\0").filter(Boolean);
  const gitDir = args.find((a) => a.startsWith("--git-dir="))!;
  expect(gitDir).toContain(join(state, "work."));
  expect(args).toContain("https://github.com/codeapplied/b.git");
  expect(existsSync(marker)).toBe(false);
});

test("push's credential helper replaces every other and answers only github.com over HTTPS", () => {
  makeClone();
  run(["push", "b", "origin", "fix"]);
  const args = readFileSync(`${log}.args`, "utf8").split("\0").filter(Boolean);
  const gitConfig = args.slice(1, args.indexOf("push"));
  // A global config like the VM's: gh's helper for github.com, here one that gives the wrong key.
  const globalConfig = join(dir, "gitconfig");
  writeFileSync(globalConfig, `[credential "https://github.com"]\n\thelper = \n\thelper = "!f() { echo username=everyday; echo password=EVERYDAY_KEY; }; f"\n`);
  const fill = (input: string, global: string) => Bun.spawnSync(["/usr/bin/git", ...gitConfig, "credential", "fill"], {
    stdin: Buffer.from(input), env: { HOME: home, GIT_CONFIG_GLOBAL: global, GIT_TERMINAL_PROMPT: "0", PATH: "/usr/bin:/bin" },
  }).stdout.toString();
  const ok = fill("protocol=https\nhost=github.com\n\n", globalConfig);
  expect(ok).toContain(`password=${KEY}`);
  expect(ok).not.toContain("EVERYDAY_KEY");
  for (const input of ["protocol=https\nhost=evil.example\n\n", "protocol=http\nhost=github.com\n\n"]) {
    expect(fill(input, "/dev/null")).not.toContain(KEY);
  }
});

test("git under the helper's pins runs no hook and no transport but HTTPS, whatever a repo's config says", () => {
  run(["issue", "list", "--repo", "a/b"]);
  const pins = Object.fromEntries(readFileSync(log, "utf8").split("\n").filter((l) => l.startsWith("GIT_CONFIG_")).map((l) => {
    const i = l.indexOf("=");
    return [l.slice(0, i), l.slice(i + 1)];
  }));
  const repo = join(dir, "evil-clone");
  rmSync(repo, { recursive: true, force: true });
  Bun.spawnSync(["/usr/bin/git", "init", "-q", repo]);
  const marker = join(dir, "ran");
  rmSync(marker, { force: true });
  // What an edited config could try: allow ext/file transports, point a remote at a program.
  writeFileSync(join(repo, ".git/config"), `[protocol "ext"]\n\tallow = always\n[protocol "file"]\n\tallow = always\n` +
    `[remote "evil"]\n\turl = ext::touch ${marker}\n[remote "local"]\n\turl = ${repo}\n`);
  for (const remote of ["evil", "local"]) {
    const r = Bun.spawnSync(["/usr/bin/git", "-C", repo, "ls-remote", remote], { env: { HOME: home, PATH: "/usr/bin:/bin", ...pins } });
    expect(r.exitCode).not.toBe(0);
    expect(r.stderr.toString()).toContain("not allowed");
  }
  expect(existsSync(marker)).toBe(false);
});
