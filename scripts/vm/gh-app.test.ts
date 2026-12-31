import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build as buildReview, type Tier } from "../review-comment";

const dir = mkdtempSync(join(tmpdir(), "navigator-gh-app-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const home = join(dir, "home");
const bin = join(dir, "bin");
const log = join(dir, "calls.log");
// The test home stands in for both navi-keys' home (the keys, the mirrors) and the job seeker's.
const state = join(home, "gh-app");
const keyFile = join(state, "app.pem");
const userFile = join(state, "user.json");
const pubKey = join(dir, "app.pub");
const testKey = join(dir, "test.pem");
Bun.spawnSync(["openssl", "genrsa", "-out", testKey, "2048"]);
Bun.spawnSync(["openssl", "rsa", "-in", testKey, "-pubout", "-out", pubKey]);

// The helper starts with an empty environment and sets PATH and HOME itself; the test copy swaps
// those two lines for the fakes and the test home, and runs through the real shebang.
const SCRIPT = join(dir, "gh-app");
const source = readFileSync(join(import.meta.dir, "gh-app"), "utf8");
const pinned = '\nPATH=/usr/bin:/bin\nHOME=$(getent passwd "$(id -u)" | cut -d: -f6)\n';
const joy = "\nJOY=/home/joy\n";
// The root-owned bun the review status runs the gate with (#1345); the test runs it with the bun running the test.
const rootBun = "\nBUN=/usr/local/lib/navi-claude/bin/bun\n";
if (!source.includes(pinned) || !source.includes(joy) || !source.includes(rootBun)) throw new Error("gh-app's PATH/HOME/JOY/BUN lines changed");
writeFileSync(SCRIPT, source.replace(pinned, `\nPATH=${bin}:/usr/bin:/bin\nHOME=${home}\n`).replace(joy, `\nJOY=${home}\n`)
  .replace(rootBun, `\nBUN=${process.execPath}\n`));
chmodSync(SCRIPT, 0o755);

// Fake curl: logs its arguments and stdin, answers by URL. The device-flow poll says "pending" once.
// Fake gh: logs arguments, working folder and the variables the helper sets. Fake git: hands
// everything but network clone/push to the real git, and makes a repo for clone.
const fakes: Record<string, string> = {
  curl: `#!/bin/bash
in=$(cat; echo x); in=\${in%x}
[[ "$in" == *$'\\n' && "$*" == *login/oauth* ]] && echo "FORM ENDS WITH NEWLINE" >> "${log}"
in=\${in%$'\\n'}
url=; for a in "$@"; do case "$a" in https://*) url=$a;; esac; done
{ printf 'curl %s\\n' "$*"; printf 'stdin %s\\n' "$in"; } >> "${log}"
case "$url" in
  */app/installations/*/access_tokens) printf '%s' "$in" > "${dir}/jwt-config"; for a in "$@"; do printf '%s\\n' "$a"; done > "${dir}/token-args"; cat "${dir}/token-answer" ;;
  */login/device/code) echo '{"device_code":"DEV1","user_code":"ABCD-1234","verification_uri":"https://github.com/login/device","expires_in":900,"interval":0}' ;;
  */login/oauth/access_token)
    if [[ "$in" == *refresh_token* ]]; then cat "${dir}/refresh-answer"
    elif [ ! -e "${dir}/polled" ]; then touch "${dir}/polled"; echo '{"error":"authorization_pending"}'
    else echo '{"access_token":"ghu_FIRST","expires_in":28800,"refresh_token":"ghr_FIRST","refresh_token_expires_in":15897600}'; fi ;;
  */user) echo '{"login":"codeapplied"}' ;;
esac
`,
  gh: `#!/bin/bash
[ -z "$(cat)" ] || echo "STDIN NOT EMPTY" >> "${log}"
# The loop check's reads (#827): the answer a --jq would give, from a fixture file per issue and link kind.
if [ "$1" = api ]; then
  n=\${2#repos/*/issues/}; n=\${n%%/*}
  case "$2" in */dependencies/blocked_by*) f=${dir}/graph/$n.blocked_by ;; */sub_issues*) f=${dir}/graph/$n.sub_issues ;; *) f= ;; esac
  if [ -n "$f" ]; then echo "gh $*" >> "${log}"; [ ! -e "$f" ] || cat "$f"; exit 0; fi
fi
{ echo "gh $*"; echo "cwd=$PWD GH_TOKEN=\${GH_TOKEN:-} GH_REPO=\${GH_REPO:-} GH_BROWSER=\${GH_BROWSER:-} GH_CONFIG_DIR=\${GH_CONFIG_DIR:-} GH_HOST=\${GH_HOST:-}"; } >> "${log}"
# GitHub's raw answer for a repos/... endpoint (#1345), from api/<the path with / as _>; the helper runs its own jq.
if [ "$1" = api ]; then
  for a in "$@"; do case "$a" in repos/*) ep=\${a%%\\?*}; f="${dir}/api/\${ep//\\//_}"; [ ! -e "$f" ] || cat "$f"; break ;; esac; done
fi
`,
  git: `#!/bin/bash
net=; https=; for a in "$@"; do case "$a" in clone|push|fetch) net=$a;; https://*) https=1;; esac; done
for a in "$@"; do [ "$a" = ls-remote ] && { printf 'ref: refs/heads/main\\tHEAD\\n'; exit 0; }; done
[ "$net" = fetch ] && [ -z "$https" ] && net=
[ -z "$net" ] && exec /usr/bin/git "$@"
# A fetch from https://github.com/<owner>/<repo>.git reads the local repo github/<owner>_<repo>.git when the test
# made one (#1345: navigator's main for the gate code, a PR's head by its commit id).
if [ "$net" = fetch ]; then
  for a in "$@"; do case "$a" in https://github.com/*/*.git) r=\${a#https://github.com/}; r=\${r%.git}; src="${dir}/github/\${r/\\//_}.git" ;; esac; done
  if [ -n "\${src:-}" ] && [ -d "$src" ]; then
    args=(); for a in "$@"; do case "$a" in https://*) args+=("file://$src") ;; *) args+=("$a") ;; esac; done
    echo "git $*" >> "${log}"
    exec /usr/bin/git -c protocol.file.allow=always "\${args[@]}"
  fi
fi
{ echo "git $*"; echo "cwd=$PWD"; env | grep '^GIT_CONFIG_' | sort; } >> "${log}"
for a in "$@"; do printf '%s\\0' "$a"; done > "${log}.args"
if [ "$net" = clone ]; then /usr/bin/git init -q "\${@: -1}"; fi
`,
};

beforeEach(() => {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(state, { recursive: true });
  writeFileSync(keyFile, readFileSync(testKey));
  chmodSync(keyFile, 0o600);
  mkdirSync(bin, { recursive: true });
  for (const [name, body] of Object.entries(fakes)) {
    writeFileSync(join(bin, name), body);
    chmodSync(join(bin, name), 0o755);
  }
  writeFileSync(join(dir, "token-answer"), '{"token":"ghs_APPKEY","expires_at":"2026-10-11T00:00:00Z"}');
  writeFileSync(join(dir, "refresh-answer"), '{"access_token":"ghu_NEW","expires_in":28800,"refresh_token":"ghr_NEW","refresh_token_expires_in":15897600}');
  rmSync(join(dir, "polled"), { force: true });
  rmSync(join(dir, "graph"), { recursive: true, force: true });
  rmSync(join(dir, "api"), { recursive: true, force: true });
  rmSync(join(dir, "github"), { recursive: true, force: true });
  rmSync(log, { force: true });
});

const run = (args: string[], cwd = dir, script = SCRIPT) => {
  // Variables a caller could leave behind; the shebang's env -i must drop them all.
  const r = Bun.spawnSync([script, ...args], {
    cwd,
    env: { HOME: "/nonexistent", PATH: "/usr/bin:/bin", GH_HOST: "evil.example", GH_TOKEN: "other", HTTPS_PROXY: "http://evil.example",
      GIT_CONFIG_PARAMETERS: "'core.hooksPath'='/x'", BASH_ENV: join(dir, "bash-env") },
  });
  return { code: r.exitCode, err: r.stderr.toString(), out: r.stdout.toString(), log: existsSync(log) ? readFileSync(log, "utf8") : "" };
};
const now = () => Math.floor(Date.now() / 1000);

test("refuses without the private key, or with one others can read", () => {
  rmSync(keyFile);
  expect(run(["gh", "issue", "list"])).toMatchObject({ code: 2, log: "" });
  writeFileSync(keyFile, readFileSync(testKey));
  chmodSync(keyFile, 0o644);
  const r = run(["gh", "issue", "list"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("mode 600");
});

test("refuses gh commands that could print a key, run a program or move local files", () => {
  for (const args of [["gh", "auth", "token"], ["gh", "config", "get", "x"], ["gh", "alias", "set", "x", "!sh"], ["gh", "extension", "install", "a/b"],
    ["gh", "codespace", "ssh"], ["gh"], [], ["token"], ["me"], ["me", "auth", "token"], ["gh", "repo", "clone", "a/b"],
    ["gh", "gist", "create", "/etc/passwd"], ["gh", "release", "upload", "v1", "/x"], ["gh", "ssh-key", "add", "/x"],
    ["gh", "issue", "create", "-F", "/x"], ["gh", "issue", "create", "--body-file=/x"], ["gh", "pr", "comment", "1", "-wF", "/x"],
    ["gh", "api", "user", "--input", "/x"], ["gh", "api", "repos/a/b/issues", "-f", "body=@/x"],
    ["gh", "api", "x", "-F", "a=@x"], ["gh", "api", "x", "--field", "a=@x"], ["gh", "api", "x", "-F", "a=@-"],
    ["gh", "api", "x", "--field=a=@x"], ["gh", "api", "x", "-Fa=1"], ["gh", "api", "x", "-iF", "a=1"], ["gh", "issue", "create", "--field", "@x"],
    ["gh", "secret", "set", "--env-file", "/x"], ["gh", "repo", "create", "x", "--source=."], ["gh", "repo", "fork", "a/b", "--clone"],
    ["gh", "issue", "list", "--", "x"], ["gh", "--only", "issues=all", "issue", "list"], ["gh", "--only", "issues", "issue", "list"],
    ["gh", "release", "create", "v1", "/home/joy/.config/gh-app/app.pem"], ["gh", "release", "create", "v1", "../app.pem"],
    ["gh", "release", "create", "v1", "x/../../app.pem"], ["gh", "release", "create", "v1", "~/.ssh/id_ed25519"],
    ["gh", "release", "edit", "v1", "--notes-file=/x"], ["gh", "secret", "set", "X", "-f", "x.env"], ["gh", "variable", "set", "-fx.env"],
    ["gh", "api", "/user"], ["git", "fetch"], ["git", "pull"], ["login", "x"],
    // A flag before the subcommand hides it from the subcommand checks; a path can hide inside a flag's value.
    ["gh", "release", "-R", "o/r", "download", "--dir=/x"], ["gh", "run", "-R", "o/r", "download", "-D/x"],
    ["gh", "variable", "-R", "o/r", "set", "-f/home/joy/x"], ["gh", "secret", "-R", "o/r", "set", "X", "-f/home/joy/x"],
    ["gh", "secret", "set", "X", "-f/x"], ["gh", "api", "user", "--output=/x"], ["gh", "issue", "list", "--x=~/y"],
    ["gh", "issue", "list", "-R../y"], ["gh", "issue", "list", "--x=a/../../y"], ["gh", "issue", "list", "-D=/x"],
    ["gh", "issue", "list", "-D=~/x"], ["gh", "secret", "set", "X", "-f=/x"]]) {
    expect(run(args)).toMatchObject({ code: 2, log: "" });
  }
});

test("a gh subcommand without the gh in front gets the corrected command, and runs nothing", () => {
  const r = run(["issue", "view", "153", "--json", "title"]);
  expect(r).toMatchObject({ code: 2, log: "" });
  expect(r.err).toContain("did you mean: /home/joy/.local/bin/gh-app gh issue view 153 --json title");
  for (const sub of ["pr", "api", "repo", "label", "release", "run", "search", "project", "workflow"])
    expect(run([sub, "list"]).err).toContain(`gh-app gh ${sub} list`);
  expect(run(["clone"]).err).toContain("allowed: gh, review gh");
});

test("flags after the subcommand, and flag values that name no outside path, still run", () => {
  for (const args of [["gh", "issue", "list", "-R", "o/r"], ["gh", "issue", "list", "-Ro/r"], ["gh", "issue", "create", "--title=a/b"],
    ["gh", "api", "-X", "GET", "x", "-f", "ref=refs/heads/y"], ["gh", "api", "x", "--method=GET"], ["gh", "status", "-o", "codeapplied"],
    // gh api's typed values: a number or true/false, sent as JSON rather than a string (#170).
    ["gh", "api", "--write", "x", "-F", "a=1"], ["gh", "api", "--write", "x", "--field", "a=true"],
    ["gh", "api", "--write", "x", "-F", "a[][b]=5", "-f", "c=d"]]) {
    expect(run(args).code).toBe(0);
  }
});

const retryWords = (err: string) => {
  const hint = err.split("/home/joy/.local/bin/gh-app ")[1].trim();
  return Bun.spawnSync(["bash", "-c", `printf '%s\\0' ${hint}`]).stdout.toString().split("\0").slice(0, -1);
};

test("a gh api write runs only with --write right after 'api', which never reaches gh; reads need none (#837)", () => {
  const writes = [["api", "-X", "DELETE", "repos/o/r/git/refs/heads/x"], ["api", "-Xdelete", "x"], ["api", "-X=put", "x"],
    ["api", "--method=post", "x"], ["api", "-X", "patch", "x"], ["api", "--method", "DELETE", "x"],
    ["api", "-X", "GET", "-X", "DELETE", "x"], ["api", "x", "-f", "a=b"], ["api", "x", "-fa=b"], ["api", "x", "--raw-field=a=b"],
    ["api", "x", "--field", "a=1"], ["api", "x", "-F", "a=1"], ["api", "graphql", "-f", "query=mutation { x }"],
    ["api", "-f", "query=mutation{x}", "graphql"], ["api", "graphql", "--raw-field=query=MUTATION { x }"],
    ["api", "graphql", "-X", "DELETE", "-f", "query={ x }"],
    // Calls it can't read count as writes: a bundle hiding -X, an unknown flag, a second endpoint, a flag with no value.
    ["api", "-iX", "DELETE", "x"], ["api", "-iXdelete", "x"], ["api", "--bogus", "x"], ["api", "graphql", "x", "-f", "a=b"],
    ["api", "x", "-X"], ["api", "-X", "POST", "x", "-f", "title=My goal $(touch pwned)"]];
  for (const w of writes) {
    rmSync(log, { force: true });
    const r = run(["gh", ...w]);
    expect(r).toMatchObject({ code: 2, log: "" });
    // The retry form, read back by the shell, is the same words with --write after 'api': a value with
    // spaces or a $( stays one word.
    expect(retryWords(r.err)).toEqual(["gh", "api", "--write", ...w.slice(1)]);
    rmSync(log, { force: true });
    const ok = run(["gh", "api", "--write", ...w.slice(1)]);
    expect(ok.code).toBe(0);
    expect(ok.log).toContain(`gh ${w.join(" ")}\n`);
    expect(ok.log).not.toContain("--write");
  }
  // The retry form keeps --only where it was typed.
  expect(run(["gh", "--only", "issues=write", "api", "-X", "POST", "x"]).err).toContain("gh-app gh --only issues=write api --write -X POST x");
  // --write anywhere else is refused, so the ask rule's 'api --write' prefix always matches a write.
  for (const w of [["api", "-X", "DELETE", "x", "--write"], ["api", "x", "--write", "-f", "a=b"], ["api", "--write", "--write", "x"]]) {
    rmSync(log, { force: true });
    expect(run(["gh", ...w])).toMatchObject({ code: 2, log: "" });
  }
  for (const r of [["api", "repos/o/r"], ["api", "user", "--jq", ".login"], ["api", "-X", "GET", "x", "-f", "per_page=100"],
    ["api", "x", "--method=get"], ["api", "graphql", "-f", "query={ viewer { login } }"], ["api", "graphql", "-F", "n=1", "-f", "query=query($n: Int) { x }"],
    ["api", "--paginate", "--slurp", "-i", "x", "-H", "Accept: a", "-q", ".x"], ["api", "x", "--cache=1h", "-p", "y"]]) {
    rmSync(log, { force: true });
    const ok = run(["gh", ...r]);
    expect(ok.code).toBe(0);
    expect(ok.log).toContain(`gh ${r.join(" ")}\n`);
  }
});

test("a title or body that starts with a slash is text, not a path; file inputs and other paths stay refused (#436)", () => {
  for (const args of [["gh", "issue", "create", "--title", "/clear keeps x"], ["gh", "issue", "create", "-t", "/x"],
    ["gh", "issue", "create", "--title=/x"], ["gh", "issue", "create", "-t/x"], ["gh", "issue", "create", "--body", "/x ~/y ../z"],
    ["gh", "issue", "create", "-b", "/x"], ["gh", "issue", "create", "--body=/x"], ["gh", "issue", "create", "-b/x"],
    ["gh", "issue", "create", "-t", "-F"], ["gh", "issue", "create", "-tTitle"]]) {
    expect(run(args).code).toBe(0);
  }
  for (const args of [["gh", "issue", "create", "--body-file", "/etc/passwd"], ["gh", "issue", "create", "-t", "x", "-F", "/etc/passwd"],
    ["gh", "pr", "merge", "1", "-m", "/etc/passwd"], ["gh", "issue", "create", "--title", "x", "/etc/passwd"],
    ["gh", "issue", "create", "--title", "x", "--body-file=/x"],
    // After a value-taking flag, '-t' is that flag's text and the path after it is an asset gh uploads.
    ["gh", "release", "create", "v1", "-n", "-t", "/etc/passwd"], ["gh", "release", "create", "v1", "--target", "-b", "/etc/passwd"]]) {
    rmSync(log, { force: true });
    expect(run(args)).toMatchObject({ code: 2, log: "" });
  }
});

test("--body-file with a relative path inside the repo reaches gh as --body; anything else refuses (#834)", () => {
  const proj = join(home, "navigator");
  const wt = join(proj, ".claude", "worktrees", "issue-1-x");
  mkdirSync(join(wt, "scratch"), { recursive: true });
  mkdirSync(join(wt, ".git"), { recursive: true });
  mkdirSync(join(home, "forks", "c", "scratch"), { recursive: true });
  const text = "# Hi\n\n/not a path\n@nor this\n\n";
  writeFileSync(join(wt, "scratch", "a.md"), text);
  writeFileSync(join(wt, ".git", "secret"), "x");
  writeFileSync(join(home, "outside.md"), "x");
  writeFileSync(join(home, "forks", "c", "scratch", "b.md"), "fork");
  symlinkSync(join(home, "outside.md"), join(wt, "scratch", "link.md"));
  writeFileSync(join(wt, "scratch", "big.md"), "x".repeat(65537));
  linkSync(join(home, "outside.md"), join(wt, "scratch", "hard.md"));
  const ok = run(["gh", "issue", "comment", "5", "--body-file", "scratch/a.md"], wt);
  expect(ok.code).toBe(0);
  expect(ok.log).toContain(`gh issue comment --body ${text} 5\n`);
  expect(run(["gh", "issue", "comment", "5", "--body-file=scratch/a.md", "-R", "o/r"], wt).log).toContain(`gh issue comment --body ${text} 5 -R o/r\n`);
  // A switch before the flag, and the project folder's own files, work too.
  expect(run(["gh", "issue", "create", "--title", "t", "--draft", "--body-file", "scratch/a.md"], wt).code).toBe(0);
  expect(run(["gh", "issue", "comment", "5", "--body-file", "scratch/b.md"], join(home, "forks", "c")).log).toContain("--body fork");
  for (const [args, cwd] of [
    [["--body-file", "/etc/passwd"], wt], [["--body-file", join(wt, "scratch", "a.md")], wt], [["--body-file=~/x"], wt],
    [["--body-file", "../outside.md"], join(wt, "scratch")], [["--body-file", "scratch/../scratch/a.md"], wt],
    [["--body-file", "scratch/missing.md"], wt], [["--body-file", "scratch"], wt], [["--body-file", "scratch/link.md"], wt], [["--body-file", "scratch/hard.md"], wt],
    [["--body-file", "scratch/big.md"], wt], [["--body-file", ".git/secret"], wt], [["--body-file", "-"], wt], [["--body-file"], wt],
    [["--body-file", "scratch/a.md", "--body-file", "scratch/a.md"], wt], [["--body-file", "scratch/a.md", "--body", "x"], wt],
    [["--body-file", "outside.md"], home], [["-F", "scratch/a.md"], wt], [["--notes-file", "scratch/a.md"], wt],
  ] as [string[], string][]) {
    rmSync(log, { force: true });
    expect(run(["gh", "issue", "comment", "5", ...args], cwd)).toMatchObject({ code: 2, log: "" });
  }
  // Not for the reviewer, and the text after --body is never taken for the flag.
  expect(run(["review", "gh", "pr", "comment", "5", "--body-file", "scratch/a.md"], wt)).toMatchObject({ code: 2, log: "" });
  expect(run(["gh", "issue", "comment", "5", "--body", "--body-file"], wt).code).toBe(0);
});

test("gh runs with a fresh app key from a signed JWT, its own folder and config, and a clean environment", () => {
  writeFileSync(join(dir, "bash-env"), `touch ${join(dir, "bash-env-ran")}\n`);
  const r = run(["gh", "issue", "list", "--state", "open"]);
  expect(r.code).toBe(0);
  expect(r.log).toContain("gh issue list --state open\n");
  expect(r.log).toContain(`cwd=${join(state, "cwd")} GH_TOKEN=ghs_APPKEY GH_REPO=codeapplied/navigator GH_BROWSER=false GH_CONFIG_DIR=${join(state, "gh")} GH_HOST=\n`);
  expect(existsSync(join(dir, "bash-env-ran"))).toBe(false);
  // The JWT goes to curl on stdin, not in its arguments, and verifies with the app's public key.
  expect(readFileSync(join(dir, "token-args"), "utf8")).not.toContain("Bearer");
  const jwt = readFileSync(join(dir, "jwt-config"), "utf8").match(/Bearer ([^"]+)"/)![1];
  const [h, p, s] = jwt.split(".");
  const claims = JSON.parse(Buffer.from(p, "base64url").toString());
  expect(claims.iss).toBe("5267191");
  expect(claims.exp - claims.iat).toBe(600);
  writeFileSync(join(dir, "jwt.sig"), Buffer.from(s, "base64url"));
  writeFileSync(join(dir, "jwt.data"), `${h}.${p}`);
  const v = Bun.spawnSync(["openssl", "dgst", "-sha256", "-verify", pubKey, "-signature", join(dir, "jwt.sig"), join(dir, "jwt.data")]);
  expect(v.stdout.toString()).toContain("Verified OK");
  mkdirSync(join(state, "cwd/x"), { recursive: true });
  expect(run(["gh", "issue", "list"]).code).toBe(2);
});

test("gh gets no stdin, so a redirect on the command line can't feed it a file", () => {
  const r = Bun.spawnSync([SCRIPT, "gh", "issue", "create", "--title", "t", "--body", "b"], { cwd: dir, stdin: Buffer.from("SECRET FROM A REDIRECT\n"), env: { PATH: "/usr/bin:/bin" } });
  expect(r.exitCode).toBe(0);
  const out = readFileSync(log, "utf8");
  expect(out).toContain("gh issue create --title t --body b");
  expect(out).not.toContain("STDIN NOT EMPTY");
});

test("--only narrows the app key to the named permissions", () => {
  expect(run(["gh", "--only", "issues=write,contents=read", "issue", "list"]).code).toBe(0);
  expect(readFileSync(join(dir, "token-args"), "utf8")).toContain('{"permissions":{"issues":"write","contents":"read"}}');
});

test("gh takes the personal account's app key; there is no other install to pick", () => {
  expect(run(["gh", "issue", "list"]).code).toBe(0);
  expect(readFileSync(join(dir, "token-args"), "utf8")).toContain("/app/installations/170077555/access_tokens");
  rmSync(log);
  for (const args of [["gh", "--on", "codeapplied", "issue", "list"], ["gh", "--on"], ["git", "--on", "codeapplied", "clone", "a/b"],
    ["me", "gh", "--on", "codeapplied", "issue", "list"], ["gh", "--only", "issues=read", "--on", "codeapplied", "issue", "list"]]) {
    expect(run(args)).toMatchObject({ code: 2, log: "" });
  }
});

test("an app key GitHub refuses stops the run with GitHub's reason and runs nothing", () => {
  writeFileSync(join(dir, "token-answer"), '{"message":"The permissions requested are not granted to this installation."}');
  const r = run(["gh", "issue", "list"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("not granted");
  expect(r.log).not.toContain("gh issue");
});

// #856: nothing run from a chat acts as the job seeker, so 'me' and 'login' are gone, even with a saved sign-in.
test("me gh and login are refused, and run nothing", () => {
  writeFileSync(userFile, JSON.stringify({ access_token: "ghu_SAVED", refresh_token: "r", expires_at: now() + 3600, refresh_expires_at: now() + 99999 }));
  chmodSync(userFile, 0o600);
  for (const args of [["me", "gh", "repo", "list"], ["login"]]) {
    const r = run(args);
    expect(r).toMatchObject({ code: 2, log: "" });
    expect(r.err).toContain("allowed: gh, review gh, git clone, git push, git fetch");
  }
});

// navigator #337: navi-keys only fetches; Claude's account makes the clone from the mirror, so it
// stays theirs to edit.
test("git clone fetches into a mirror and prints the clone lines, writing nothing in ~/forks", () => {
  const r = run(["git", "clone", "codeapplied/navigator.wiki"]);
  expect(r.code).toBe(0);
  const mirror = join(home, "mirrors/navigator.wiki.git");
  expect(readFileSync(join(mirror, "HEAD"), "utf8")).toBe("ref: refs/heads/main\n"); // GitHub's default branch
  expect(existsSync(join(home, "forks/navigator.wiki"))).toBe(false);
  expect(r.log).toContain("fetch -q --prune --no-tags https://github.com/codeapplied/navigator.wiki.git +refs/heads/*:refs/heads/*");
  expect(r.out).toContain(`git config --global --add safe.directory ${mirror}\ngit clone -q ${mirror} ${join(home, "forks/navigator.wiki")}`);
  expect(r.out).toContain(`git -C ${join(home, "forks/navigator.wiki")} remote set-url origin https://github.com/codeapplied/navigator.wiki.git`);
  expect(readdirSync(state).filter((f) => f.startsWith("work."))).toEqual([]);
  expect(readFileSync(join(dir, "token-args"), "utf8")).toContain("/app/installations/170077555/access_tokens");
  for (const args of [["git", "clone", "a/b", "/tmp/x"], ["git", "clone", "../x"], ["git", "clone", "a/.."]]) {
    expect(run(args)).toMatchObject({ code: 2 });
  }
  mkdirSync(join(home, "forks/navigator.wiki"), { recursive: true });
  expect(run(["git", "clone", "codeapplied/navigator.wiki"]).code).toBe(2); // already there
  symlinkSync(join(dir, "elsewhere"), join(home, "forks/c"));
  expect(run(["git", "clone", "a/c"]).code).toBe(2); // a link, even a broken one
});

// A clone as git makes it, with one commit on branch master, plus whatever extra config a test adds.
const makeClone = (extra = "", url = "https://github.com/codeapplied/navigator.wiki.git", clone = join(home, "forks/w")) => {
  rmSync(clone, { recursive: true, force: true });
  mkdirSync(clone, { recursive: true });
  const g = (...a: string[]) => Bun.spawnSync(["/usr/bin/git", "-C", clone, ...a], { env: { HOME: home, PATH: "/usr/bin:/bin" } });
  g("init", "-q", "-b", "master");
  g("-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "--allow-empty", "-m", "x");
  g("remote", "add", "origin", url);
  if (extra) writeFileSync(join(clone, ".git/config"), readFileSync(join(clone, ".git/config"), "utf8") + extra);
};

test("git push sends branches from a private copy, only to the job seeker's own repos", () => {
  const marker = join(dir, "clone-config-ran");
  makeClone(`[core]\n\tfsmonitor = touch ${marker}\n[credential]\n\thelper = !touch ${marker}\n`);
  for (const args of [["git", "push"], ["git", "push", "w"], ["git", "push", "w", "origin"], ["git", "push", "w", "origin", "--force", "master"],
    ["git", "push", "w", "origin", "--receive-pack=sh", "master"], ["git", "push", "../w", "origin", "master"], ["git", "push", "w", "origin", "a:../b"]]) {
    expect(run(args)).toMatchObject({ code: 2 });
  }
  const r = run(["git", "push", "w", "origin", "--dry-run", "master"]);
  expect(r.code).toBe(0);
  expect(r.log).toContain("push --dry-run https://github.com/codeapplied/navigator.wiki.git master");
  const args = readFileSync(`${log}.args`, "utf8").split("\0").filter(Boolean);
  expect(args.find((a) => a.startsWith("--git-dir="))).toContain(join(state, "work."));
  expect(existsSync(marker)).toBe(false);
  expect(r.log).toContain("GIT_CONFIG_KEY_0=core.hooksPath");
  expect(readFileSync(join(dir, "token-args"), "utf8")).toContain("/app/installations/170077555/access_tokens");
  for (const url of ["https://github.com/someone/b.git", "https://github.com/codeapplied-hq/navigator.git", "https://evil.example/codeapplied/b.git",
    "git@github.com:codeapplied/b.git"]) {
    makeClone("", url);
    expect(run(["git", "push", "w", "origin", "master"])).toMatchObject({ code: 2 });
  }
  makeClone('[remote "origin"]\n\tpushurl = https://evil.example/a/b\n');
  expect(run(["git", "push", "w", "origin", "master"])).toMatchObject({ code: 2 });
  // navigator #337: upload-pack runs as navi-keys in the clone and would read a borrowed folder.
  makeClone();
  writeFileSync(join(home, "forks/w/.git/objects/info/alternates"), "/elsewhere/objects\n");
  expect(run(["git", "push", "w", "origin", "master"])).toMatchObject({ code: 2 });
  // A link in the clone's git folder made git print the first line of the file it names.
  const secret = join(dir, "secret");
  writeFileSync(secret, "FAKE_SECRET_LINE\n");
  makeClone();
  rmSync(join(home, "forks/w/.git/packed-refs"), { force: true });
  symlinkSync(secret, join(home, "forks/w/.git/packed-refs"));
  const l = run(["git", "push", "w", "origin", "master"]);
  expect(l.code).toBe(2);
  expect(l.err).toContain("holds a link");
  expect(l.err + l.out).not.toContain("FAKE_SECRET_LINE");
});

test("'navigator' pushes from the project checkout, not from ~/forks", () => {
  makeClone("", "https://github.com/codeapplied/navigator.git", join(home, "navigator"));
  makeClone("", "https://github.com/codeapplied/other.git", join(home, "forks/navigator"));
  const r = run(["git", "push", "navigator", "origin", "master"]);
  expect(r.code).toBe(0);
  expect(r.log).toContain("push https://github.com/codeapplied/navigator.git master");
});

// navigator #353: the history backup pushes the data folder through the app, not a key of its own.
test("'claude-config' and 'learn-vm' push and fetch ~/.claude and ~/learn-vm, not from ~/forks", () => {
  for (const [name, folder] of [["claude-config", ".claude"], ["learn-vm", "learn-vm"]]) {
    makeClone("", `https://github.com/codeapplied/${name}.git`, join(home, folder));
    makeClone("", "https://github.com/codeapplied/other.git", join(home, `forks/${name}`));
    const r = run(["git", "push", name, "origin", "master"]);
    expect(r.code).toBe(0);
    expect(r.log).toContain(`push https://github.com/codeapplied/${name}.git master`);
    const f = run(["git", "fetch", name, "origin"]);
    expect(f.code).toBe(0);
    expect(f.out).toContain(`now, in ${join(home, folder)}: git fetch ${join(home, `mirrors/${name}.git`)}`);
  }
});

test("'navigator-data' pushes and fetches the data folder, not from ~/forks", () => {
  makeClone("", "https://github.com/codeapplied/navigator-data.git", join(home, "navigator-data"));
  makeClone("", "https://github.com/codeapplied/other.git", join(home, "forks/navigator-data"));
  const r = run(["git", "push", "navigator-data", "origin", "master"]);
  expect(r.code).toBe(0);
  expect(r.log).toContain("push https://github.com/codeapplied/navigator-data.git master");
  const f = run(["git", "fetch", "navigator-data", "origin"]);
  expect(f.code).toBe(0);
  expect(f.log).toContain("fetch -q --prune --no-tags https://github.com/codeapplied/navigator-data.git +refs/heads/*:refs/heads/*");
  expect(f.out).toContain(`now, in ${join(home, "navigator-data")}: git fetch ${join(home, "mirrors/navigator-data.git")}`);
});

test("git fetch fills a mirror only the helper writes, and runs no git in the clone", () => {
  const marker = join(dir, "clone-config-ran");
  makeClone(`[core]\n\tfsmonitor = touch ${marker}\n`, "https://github.com/codeapplied/navigator.git", join(home, "navigator"));
  for (const args of [["git", "fetch", "navigator"], ["git", "fetch", "navigator", "origin", "master"], ["git", "fetch", "../x", "origin"],
    ["git", "fetch", "navigator", "nope"]]) {
    expect(run(args)).toMatchObject({ code: 2 });
  }
  const r = run(["git", "fetch", "navigator", "origin"]);
  expect(r.code).toBe(0);
  const mirror = join(home, "mirrors/navigator.git");
  expect(existsSync(join(mirror, "HEAD"))).toBe(true);
  expect(r.log).toContain("fetch -q --prune --no-tags https://github.com/codeapplied/navigator.git +refs/heads/*:refs/heads/*");
  const args = readFileSync(`${log}.args`, "utf8").split("\0").filter(Boolean);
  expect(args).toContain(`--git-dir=${mirror}`);
  expect(r.out).toContain(`git fetch ${mirror} '+refs/heads/*:refs/remotes/origin/*'`);
  expect(existsSync(marker)).toBe(false);
  makeClone("", "https://github.com/codeapplied-hq/navigator.git", join(home, "navigator"));
  expect(run(["git", "fetch", "navigator", "origin"])).toMatchObject({ code: 2 });
});

// #391: 'git fetch origin main' typed with the remote where the clone name goes names the form that works.
test("git fetch and push with a remote name first print the clone-first form", () => {
  makeClone("", "https://github.com/codeapplied/navigator.git", join(home, "navigator"));
  for (const sub of ["fetch", "push"]) {
    const r = run(["git", sub, "origin", "main"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain(`clone first: /home/joy/.local/bin/gh-app git ${sub} navigator origin${sub === "push" ? " main" : ""}`);
  }
  expect(run(["git", "fetch", "nowhere", "main"]).err).toContain("no clone at");
});

test("git's credential helper replaces every other and answers only github.com over HTTPS", () => {
  makeClone();
  run(["git", "push", "w", "origin", "master"]);
  const args = readFileSync(`${log}.args`, "utf8").split("\0").filter(Boolean);
  const gitConfig = args.slice(0, args.findIndex((a) => a.startsWith("--git-dir=")));
  // The work folder is gone after the run; put the key file back where the helper reads it.
  const keyPath = gitConfig.join(" ").match(/cat '([^']+)'/)![1];
  mkdirSync(join(keyPath, ".."), { recursive: true });
  writeFileSync(keyPath, "ghs_APPKEY");
  const globalConfig = join(dir, "gitconfig");
  writeFileSync(globalConfig, `[credential "https://github.com"]\n\thelper = \n\thelper = "!f() { echo username=everyday; echo password=EVERYDAY_KEY; }; f"\n`);
  const fill = (input: string, global: string) => Bun.spawnSync(["/usr/bin/git", ...gitConfig, "credential", "fill"], {
    stdin: Buffer.from(input), env: { HOME: home, GIT_CONFIG_GLOBAL: global, GIT_TERMINAL_PROMPT: "0", PATH: "/usr/bin:/bin" },
  }).stdout.toString();
  const ok = fill("protocol=https\nhost=github.com\n\n", globalConfig);
  expect(ok).toContain("password=ghs_APPKEY");
  expect(ok).not.toContain("EVERYDAY_KEY");
  for (const input of ["protocol=https\nhost=evil.example\n\n", "protocol=http\nhost=github.com\n\n"]) {
    expect(fill(input, "/dev/null")).not.toContain("ghs_APPKEY");
  }
  rmSync(join(keyPath, ".."), { recursive: true });
});

// navigator #531: a PR review posts as its own bot, codeapplied-reviewer, through a key that can only
// read PRs and comment on them, in navigator and claude-config.
const reviewerKey = join(state, "reviewer.pem");
const reviewerId = source.match(/^REVIEWER_APP_ID=(.+)$/m)![1];
const reviewerInstall = source.match(/^REVIEWER_INSTALLATION=(.+)$/m)![1];
const withReviewerKey = () => { writeFileSync(reviewerKey, readFileSync(testKey)); chmodSync(reviewerKey, 0o600); };

test("review gh posts a PR comment with the reviewer app's key, narrowed to PRs in its two repos", () => {
  withReviewerKey();
  const r = run(["review", "gh", "pr", "comment", "530", "--body", "1. a finding about github.com/x and /etc"]);
  expect(r.code).toBe(0);
  expect(r.log).toContain("gh pr comment 530 --body 1. a finding about github.com/x and /etc\n");
  expect(readFileSync(join(dir, "token-args"), "utf8")).toContain(`/app/installations/${reviewerInstall}/access_tokens`);
  expect(readFileSync(join(dir, "token-args"), "utf8")).toContain('{"repositories":["navigator","claude-config"],"permissions":{"pull_requests":"write"}}');
  const jwt = readFileSync(join(dir, "jwt-config"), "utf8").match(/Bearer ([^"]+)"/)![1];
  expect(JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).iss).toBe(reviewerId);
  for (const args of [["pr", "comment", "5", "-R", "codeapplied/claude-config", "-b", "x"], ["pr", "comment", "5", "--repo=codeapplied/navigator", "--body=y"],
    ["pr", "view", "5", "--json", "title,body"], ["pr", "diff", "5", "-Rcodeapplied/claude-config"], ["pr", "checks", "5"], ["pr", "list", "--state", "open"]]) {
    expect(run(["review", "gh", ...args]).code).toBe(0);
  }
});

test("review gh refuses everything but reading PRs and commenting on one, and runs nothing", () => {
  withReviewerKey();
  for (const args of [[], ["gh"], ["pr", "list"], ["gh", "issue", "list"], ["gh", "api", "repos/codeapplied/navigator/pulls"],
    ["gh", "pr", "merge", "5"], ["gh", "pr", "close", "5"], ["gh", "pr", "edit", "5", "--title", "x"], ["gh", "pr", "review", "5", "--approve"],
    ["gh", "pr", "create"], ["gh", "pr", "comment", "5", "--edit-last", "--body", "x"], ["gh", "pr", "comment", "5", "--delete-last"],
    ["gh", "pr", "comment", "5", "-F", "/x"], ["gh", "pr", "comment", "5", "--web"], ["gh", "pr", "comment", "--body", "x"],
    ["gh", "pr", "comment", "5", "6", "--body", "x"], ["gh", "pr", "comment", "https://github.com/codeapplied/other/pull/1", "--body", "x"],
    ["gh", "pr", "view", "https://github.com/someone/repo/pull/1"], ["gh", "pr", "view", "5", "-R", "codeapplied/other"],
    ["gh", "pr", "view", "5", "--repo=someone/navigator"], ["gh", "pr", "diff", "5", "-Rcodeapplied/navigator-data"], ["gh", "pr", "view", "5", "-R"],
    ["gh", "--only", "contents=write", "pr", "view", "5"], ["gh", "pr", "view", "5", "--web"]]) {
    expect(run(["review", ...args])).toMatchObject({ code: 2, log: "" });
  }
});

// #1328, #1345: the one commit status the review lock reads. The helper reads the PR from GitHub, runs navigator main's
// review gate from its own mirror, and posts with a key that holds commit statuses and nothing else.
const SHA = "0123456789abcdef0123456789abcdef01234567";
const OLD = "fedcba9876543210fedcba9876543210fedcba98";
const repoRoot = join(import.meta.dir, "..", "..");
const git = (args: string[], env: Record<string, string> = {}) => {
  const r = Bun.spawnSync(["git", ...args], { env: { PATH: "/usr/bin:/bin", HOME: dir, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t",
    GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t", ...env } });
  if (r.exitCode !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.toString().trim();
};
// GitHub's navigator repo, faked at github/codeapplied_navigator.git: its main holds this worktree's scripts/ (the gate
// code as it will be merged), plus any extra files a test names. A fetch by commit id works, as on GitHub.
const ghRepo = join(dir, "github", "codeapplied_navigator.git");
// A commit in repo: the tree base (a tree-ish, or "" for none) with extra files added on top.
const commitIn = (repo: string, base: string, extra: Record<string, string>, parent?: string) => {
  const index = join(dir, "seed-index");
  rmSync(index, { force: true });
  if (base) git([`--git-dir=${repo}`, "read-tree", base], { GIT_INDEX_FILE: index });
  for (const [path, text] of Object.entries(extra)) {
    const blob = Bun.spawnSync(["git", `--git-dir=${repo}`, "hash-object", "-w", "--stdin"], { stdin: Buffer.from(text) }).stdout.toString().trim();
    git([`--git-dir=${repo}`, "update-index", "--add", "--cacheinfo", `100644,${blob},${path}`], { GIT_INDEX_FILE: index });
  }
  const tree = git([`--git-dir=${repo}`, "write-tree"], { GIT_INDEX_FILE: index });
  return git([`--git-dir=${repo}`, "commit-tree", tree, ...(parent ? ["-p", parent] : []), "-m", "c"]);
};
const seedGithub = (extra: Record<string, string> = {}) => {
  rmSync(ghRepo, { recursive: true, force: true });
  git(["init", "-q", "--bare", ghRepo]);
  git([`--git-dir=${ghRepo}`, "config", "uploadpack.allowAnySHA1InWant", "true"]);
  const index = join(dir, "seed-index");
  rmSync(index, { force: true });
  git([`--git-dir=${ghRepo}`, `--work-tree=${repoRoot}`, "add", "scripts"], { GIT_INDEX_FILE: index });
  const scripts = git([`--git-dir=${ghRepo}`, "write-tree"], { GIT_INDEX_FILE: index });
  const main = commitIn(ghRepo, scripts, extra);
  git([`--git-dir=${ghRepo}`, "update-ref", "refs/heads/main", main]);
  return main;
};
// GitHub's answers for PR 77: the PR, the files of its head against main, its comments (each [login, body], the
// reviewer's by default).
const api = (name: string, body: unknown) => {
  mkdirSync(join(dir, "api"), { recursive: true });
  writeFileSync(join(dir, "api", name.replaceAll("/", "_")), JSON.stringify(body));
};
const pr77 = (files: { filename: string; status?: string }[], comments: (string | [string, string])[] = [], head = SHA, extra = {}) => {
  withReviewerKey();
  if (!existsSync(ghRepo)) seedGithub();
  api("repos/codeapplied/navigator/pulls/77", { state: "open", base: { ref: "main" }, head: { sha: head }, ...extra });
  api(`repos/codeapplied/navigator/compare/main...${head}`, { status: "ahead", files: files.map((f) => ({ status: "modified", ...f })) });
  api("repos/codeapplied/navigator/issues/77/comments", comments.map((c) => {
    const [login, body] = typeof c === "string" ? ["codeapplied-reviewer[bot]", c] : c;
    return { user: { login, type: "Bot" }, body };
  }));
};
const review = (head = SHA, tier: Tier = "opus", base?: string) => buildReview(77, "x", [], "2026-12-29", head, tier, base);
const status = (script = SCRIPT) => run(["review", "status", "navigator", "77"], dir, script);
const posted = (r: ReturnType<typeof run>) => r.log.includes("/statuses/");

test("review status posts 'review' on the PR's head once its review passes, with a key narrowed to commit statuses", () => {
  pr77([{ filename: "scripts/vm/gh-app" }], [review()]);
  const r = status();
  expect(r.err).toBe("");
  expect(r.code).toBe(0);
  expect(r.out).toBe(`review status posted on ${SHA}: reviewed by codeapplied-reviewer at 0123456\n`);
  expect(r.log).toContain(`gh api --method POST repos/codeapplied/navigator/statuses/${SHA} -f state=success -f context=review -f description=reviewed by codeapplied-reviewer at 0123456\n`);
  // The files are the head's, from compare pinned to it, never the PR's moving list (#1413 row 3).
  expect(r.log).toContain(`gh api repos/codeapplied/navigator/compare/main...${SHA}?per_page=1\n`);
  expect(r.log).not.toContain("/pulls/77/files");
  const token = readFileSync(join(dir, "token-args"), "utf8");
  expect(token).toContain(`/app/installations/${reviewerInstall}/access_tokens`);
  expect(token).toContain('{"repositories":["navigator","claude-config"],"permissions":{"statuses":"write"}}');
  expect(token).not.toContain("pull_requests");
});

test("review status refuses a PR with no review, an old review, a lighter tier or a reviewer's look-alike", () => {
  const cases: [string, Parameters<typeof pr77>[1], string][] = [
    ["no review", [], "has no review comment"],
    ["old review", [review(OLD)], "the review covers fedcba9"],
    ["lighter tier", [review(SHA, "sonnet")], "ran the sonnet tier, but PR #77's files need opus"],
    // The marker is right, but the comment is not the reviewer app's: anyone's comment holding the line is no review.
    ["look-alike", [["codeapplied-navigator[bot]", review()], ["codeapplied-reviewer", review()]], "has no review comment"],
  ];
  for (const [name, comments, why] of cases) {
    rmSync(log, { force: true });
    pr77([{ filename: "scripts/vm/gh-app" }], comments);
    const r = status();
    expect([name, r.code]).toEqual([name, 2]);
    expect(r.err).toContain(why);
    expect(posted(r)).toBe(false);
  }
});

test("review status checks a fix review's chain on GitHub: a base outside its head's history is refused", () => {
  const chain = [review(OLD), review(SHA, "opus", OLD)];
  pr77([{ filename: "scripts/vm/gh-app" }], chain);
  api(`repos/codeapplied/navigator/compare/${OLD}...${SHA}`, { status: "diverged" });
  let r = status();
  expect(r.code).toBe(2);
  expect(r.err).toContain("the reviewed commit fedcba9 is not in the history of 0123456 (compare: diverged)");
  expect(posted(r)).toBe(false);
  rmSync(log, { force: true });
  api(`repos/codeapplied/navigator/compare/${OLD}...${SHA}`, { status: "ahead" });
  r = status();
  expect(r.code).toBe(0);
  expect(r.out).toContain(`review status posted on ${SHA}: reviewed at 0123456 (fix reviews back to the full one at fedcba9)`);
});

test("review status: a skip verdict needs no review; a Resume-only PR passes on its Resume review", () => {
  pr77([{ filename: "docs/research/x.md" }]);
  let r = status();
  expect(r.code).toBe(0);
  expect(r.out).toMatch(new RegExp(`^review status posted on ${SHA}: no review needed: `));
  expect(r.log).not.toContain("/issues/77/comments");
  rmSync(log, { force: true });
  pr77([{ filename: "data/resumes/acme.tex" }], ["Resume review\n<!-- resume-review pr=77 -->"]);
  r = status();
  expect(r.code).toBe(0);
  expect(r.out).toBe(`review status posted on ${SHA}: Resume review on record\n`);
  // The same comment from another account is no Resume review.
  rmSync(log, { force: true });
  pr77([{ filename: "data/resumes/acme.tex" }], [["codeapplied-navigator[bot]", "<!-- resume-review pr=77 -->"]]);
  expect(posted(status())).toBe(false);
});

test("review status reads a skill's frontmatter from the PR's head by its commit id, so its tier is ship land's", () => {
  // An edit to a skill with no tool grants is spec (#1396 D2): a spec review passes; read from a folder, it would not.
  const skill = ".claude/skills/x/SKILL.md";
  const main = seedGithub({ [skill]: "---\nname: x\ndescription: d\n---\nold\n" });
  const head = commitIn(ghRepo, `${main}^{tree}`, { [skill]: "---\nname: x\ndescription: d\n---\nnew\n" }, main);
  git([`--git-dir=${ghRepo}`, "update-ref", "refs/pull/77/head", head]);
  pr77([{ filename: skill }], [review(head, "spec")], head);
  const r = status();
  expect(r.err).toBe("");
  expect(r.out).toContain(`review status posted on ${head}:`);
  expect(r.log).toContain(`+${head}:refs/pr/head`);
});

test("#1429: review status fetches the head on every PR, so a text-only protected edit reads opus-light here as in ship land", () => {
  // Settings prose, the one text-only edit since "drop the comment rule" (2026-12-31).
  const hook = "settings.json";
  const settings = (env: string, allow: string[] = []) => JSON.stringify({ permissions: { allow }, autoMode: { environment: [env] } }, null, 2) + "\n";
  const main = seedGithub({ [hook]: settings("old words") });
  const head = commitIn(ghRepo, `${main}^{tree}`, { [hook]: settings("better words") }, main);
  git([`--git-dir=${ghRepo}`, "update-ref", "refs/pull/77/head", head]);
  pr77([{ filename: hook }], [review(head, "opus-light")], head);
  const r = status();
  expect(r.err).toBe("");
  expect(r.out).toContain(`review status posted on ${head}:`);
  expect(r.log).toContain(`+${head}:refs/pr/head`);
  // A code line in the same file: opus, so the opus-light review no longer passes.
  rmSync(log, { force: true });
  const code = commitIn(ghRepo, `${main}^{tree}`, { [hook]: settings("old words", ["Bash(rm *)"]) }, main);
  git([`--git-dir=${ghRepo}`, "update-ref", "refs/pull/77/head", code]);
  pr77([{ filename: hook }], [review(code, "opus-light")], code);
  const refused = status();
  expect(posted(refused)).toBe(false);
  expect(refused.err).toContain("ran the opus-light tier, but PR #77's files need opus");
});

test("review status refuses a closed PR, a PR off main, a head with no files, and a list compare may have cut short", () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ filename: `docs/research/n${i}.md` }));
  for (const [extra, files] of [[{ state: "closed" }, [{ filename: "scripts/vm/gh-app" }]], [{ base: { ref: "other" } }, [{ filename: "scripts/vm/gh-app" }]],
    [{}, []], [{}, many], [{}, [{ filename: "docs/research/a\nb.md" }]]] as [object, { filename: string }[]][]) {
    rmSync(log, { force: true });
    pr77(files, [review()], SHA, extra);
    const r = status();
    expect(r.code).toBe(2);
    expect(posted(r)).toBe(false);
  }
});

test("review status runs main's code from GitHub, never from the shared mirror a clone can refill (#1413 row 1)", () => {
  // A mirror named navigator holding someone else's review-model.ts, which would pass anything.
  const mirror = join(home, "mirrors", "navigator.git");
  seedGithub();
  mkdirSync(join(home, "mirrors"), { recursive: true });
  Bun.spawnSync(["cp", "-R", ghRepo, mirror]);
  const evil = commitIn(mirror, "refs/heads/main^{tree}", { "scripts/review-model.ts": 'console.log("skip: poisoned")' });
  git([`--git-dir=${mirror}`, "update-ref", "refs/heads/main", evil]);
  pr77([{ filename: "scripts/vm/gh-app" }], []);
  const r = status();
  expect(r.code).toBe(2);
  expect(r.err).toContain("has no review comment");
  expect(r.out).not.toContain("poisoned");
});

test("the gate code runs fenced: no keys, no sockets, no network, no /home (#1413 row 2, review of PR #1412)", () => {
  // The keys account's home is not under /tmp or /home here, as /var/lib/navi-keys is not, so only the fence's
  // tmpfs over HOME hides it: the probe sees the keys if that line goes.
  const keysHome = mkdtempSync("/var/tmp/navigator-gh-app-keys-");
  let sock: ReturnType<typeof Bun.listen> | undefined;
  let sockDir = "";
  try {
    const keysState = join(keysHome, "gh-app");
    mkdirSync(keysState, { recursive: true });
    for (const name of ["app.pem", "reviewer.pem"]) {
      writeFileSync(join(keysState, name), readFileSync(testKey));
      chmodSync(join(keysState, name), 0o600);
    }
    // A stand-in bun that reports what it can reach, as the tier line, so the status note carries it. The work
    // folder's key file (git_with_key writes it there) and the two .pem keys are looked for by name.
    const probe = join(dir, "probe-bun");
    writeFileSync(probe, `#!/bin/bash
seen=
[ -n "$(find "${keysHome}" \\( -name key -o -name '*.pem' \\) 2>/dev/null | head -1)" ] && seen+=" keys"
[ -n "$(ls -A /home 2>/dev/null)" ] && seen+=" home"
[ -n "$(ls -A /run /var/run 2>/dev/null | grep -v -e '^/' -e '^$')" ] && seen+=" run"
[ -n "$(find /tmp -type s 2>/dev/null | head -1)" ] && seen+=" tmp-sockets"
[ -n "$(awk -F: 'NR>2 && $1 !~ /^ *lo$/' /proc/net/dev)" ] && seen+=" network"
[ -n "$(env | grep -v -e '^PATH=' -e '^HOME=' -e '^TMPDIR=' -e '^GIT_DIR=' -e '^BUN_RUNTIME_TRANSPILER_CACHE_PATH=' -e '^PWD=' -e '^SHLVL=' -e '^_=')" ] && seen+=" env"
echo "skip: probe saw:\${seen:- nothing}"
`);
    chmodSync(probe, 0o755);
    const probed = join(dir, "gh-app-probe");
    const source = readFileSync(SCRIPT, "utf8");
    if (!source.includes(`\nHOME=${home}\n`)) throw new Error("the test copy's HOME line changed");
    writeFileSync(probed, source.replace(`\nBUN=${process.execPath}\n`, `\nBUN=${probe}\n`).replace(`\nHOME=${home}\n`, `\nHOME=${keysHome}\n`));
    chmodSync(probed, 0o755);
    // A socket file of the test's own in a folder made right under /tmp, whatever TMPDIR says, so the /tmp check never
    // rests on the machine's services; /run is checked on its own, by any entry, which every Linux /run holds (review of
    // PR #1412, rounds 2 and 3). The network check reads the network cards, not a name lookup that hiding /run breaks.
    sockDir = mkdtempSync("/tmp/navigator-gh-app-sock-");
    sock = Bun.listen({ unix: join(sockDir, "probe.sock"), socket: { data() {} } });
    pr77([{ filename: "scripts/vm/gh-app" }], []);
    const r = status(probed);
    expect(r.err).toBe("");
    expect(r.out).toBe(`review status posted on ${SHA}: no review needed: probe saw: nothing\n`);
    // The probe can see each of these from outside the fence, so "nothing" is the fence's doing.
    const outside = Bun.spawnSync([probe], { env: { PATH: "/usr/bin:/bin" } }).stdout.toString();
    expect(outside).toContain(" keys");
    expect(outside).toContain(" home");
    expect(outside).toContain(" run");
    expect(outside).toContain(" tmp-sockets");
    expect(outside).toContain(" network");
  } finally {
    sock?.stop(true);
    if (sockDir) rmSync(sockDir, { recursive: true, force: true });
    rmSync(keysHome, { recursive: true, force: true });
  }
});

test("review status takes a repo and a PR number only; the old commit-id form is refused, and nothing runs", () => {
  withReviewerKey();
  for (const args of [[], ["navigator"], ["navigator", SHA, "success", "x"], ["navigator", SHA], ["navigator", "0"], ["navigator", "077"],
    ["navigator", "12345678"], ["navigator-data", "77"], ["codeapplied/navigator", "77"], ["navigator", "77", "extra"], ["navigator", "-1"],
    ["navigator", "77/../x"], ["--only", "contents=write", "navigator", "77"]]) {
    const r = run(["review", "status", ...args]);
    expect(r).toMatchObject({ code: 2, log: "" });
    expect(r.err).not.toContain("40-character commit id"); // ship's fallback reads that line as the helper before #1345
  }
});

test("review gh still cannot call the status endpoint, and review status needs the reviewer's own key", () => {
  withReviewerKey();
  expect(run(["review", "gh", "api", "--method", "POST", `repos/codeapplied/navigator/statuses/${SHA}`, "-f", "state=success"])).toMatchObject({ code: 2, log: "" });
  rmSync(reviewerKey);
  const r = run(["review", "status", "navigator", "77"]);
  expect(r).toMatchObject({ code: 2, log: "" });
  expect(r.err).toContain("reviewer.pem");
});

test("review gh needs its own private key, not the builder's", () => {
  const r = run(["review", "gh", "pr", "view", "5"]);
  expect(r).toMatchObject({ code: 2, log: "" });
  expect(r.err).toContain("reviewer.pem");
});

// Fixtures for the loop check: what each issue waits on, as the open links GitHub lists.
const graph = (links: Record<string, string[]>) => {
  mkdirSync(join(dir, "graph"), { recursive: true });
  for (const [file, lines] of Object.entries(links)) writeFileSync(join(dir, "graph", file), lines.join("\n") + "\n");
};

test("a blocked-by link that closes a loop through a sub-issue link is refused, naming the loop (#827)", () => {
  // The 2026-11-07 shape: #765 is blocked by #812, #812 can't close before its sub-issue #816, #816 is blocked by #765.
  graph({ "812.sub_issues": ["816 sub-issue"], "816.blocked_by": ["765 blocked-by"] });
  const r = run(["gh", "issue", "edit", "765", "--add-blocked-by", "812"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("would close a loop");
  expect(r.err).toContain("#812 has sub-issue #816");
  expect(r.err).toContain("#816 is blocked by #765");
  expect(r.err).toContain("#765 is blocked by #812");
  expect(r.log).not.toContain("issue edit");
});

test("a plain blocked-by loop, a --parent loop and an --add-blocking loop are refused; a link with no loop runs (#827)", () => {
  graph({ "2.blocked_by": ["1 blocked-by"] });
  for (const args of [["edit", "1", "--add-blocked-by", "2"], ["edit", "1", "--add-blocked-by=2"], ["edit", "1", "--add-blocked-by", "#2"],
    ["edit", "1", "--add-blocked-by", "9,2"], ["edit", "1", "--add-blocked-by", "https://github.com/codeapplied/navigator/issues/2"],
    ["edit", "1", "-t", "x", "--add-blocked-by", "2"], ["edit", "--add-blocked-by", "2", "1"], ["edit", "1", "--add-blocked-by", "1"]]) {
    rmSync(log, { force: true });
    const r = run(["gh", "issue", ...args]);
    expect([r.code, r.log.includes("issue edit")]).toEqual([2, false]);
  }
  // #816 is blocked by #765, which is blocked by #812: making #812 the parent of #816 closes the loop.
  graph({ "816.blocked_by": ["765 blocked-by"], "765.blocked_by": ["812 blocked-by"] });
  expect(run(["gh", "issue", "edit", "816", "--parent", "812"])).toMatchObject({ code: 2 });
  // #1 waits on #2: making #1 block #2 is the same loop.
  graph({ "1.blocked_by": ["2 blocked-by"] });
  expect(run(["gh", "issue", "edit", "1", "--add-blocking", "2"])).toMatchObject({ code: 2 });
  // Links with no loop, and edits with no link flag, reach gh with every argument.
  rmSync(log, { force: true });
  graph({ "2.blocked_by": ["3 blocked-by"] });
  const ok = run(["gh", "issue", "edit", "1", "--add-blocked-by", "2", "--title", "x"]);
  expect(ok.code).toBe(0);
  expect(ok.log).toContain("gh issue edit 1 --add-blocked-by 2 --title x\n");
  rmSync(log, { force: true });
  const plain = run(["gh", "issue", "edit", "1", "--title", "x"]);
  expect(plain.code).toBe(0);
  expect(plain.log).not.toContain("dependencies");
});

test("the loop check can't be skipped with gh api writes to the link endpoints; reads still run (#827)", () => {
  for (const w of [["x/issues/1/dependencies/blocked_by", "-f", "issue_id=5"], ["x/issues/1/sub_issues", "-f", "sub_issue_id=5"]]) {
    rmSync(log, { force: true });
    const r = run(["gh", "api", "--write", ...w]);
    expect([r.code, r.err.includes("gh issue edit")]).toEqual([2, true]);
  }
  const read = run(["gh", "api", "repos/o/r/issues/1/dependencies/blocked_by"]);
  expect(read.code).toBe(0);
});

test("--add-sub-issue is checked like --parent; one issue and one link per edit; a failed read stops the run; graphql and create routes are refused (#827)", () => {
  // #812 has sub-issue #816 would close: #816 is blocked by #765, #765 by #812.
  graph({ "816.blocked_by": ["765 blocked-by"], "765.blocked_by": ["812 blocked-by"] });
  for (const args of [["--add-sub-issue", "816"], ["--add-sub-issue=816"]]) {
    const r = run(["gh", "issue", "edit", "812", ...args]);
    expect([r.code, r.err.includes("would close a loop"), r.log.includes("issue edit")]).toEqual([2, true, false]);
  }
  graph({});
  for (const args of [["edit", "1", "--add-blocked-by", "2", "--add-blocking", "2"], ["edit", "1", "5", "--add-blocked-by", "2"],
    ["edit", "1", "--add-blocked-by", "2,3"], ["create", "--title", "t", "--blocking", "2"], ["create", "--title", "t", "--blocked-by=2"]]) {
    rmSync(log, { force: true });
    const r = run(["gh", "issue", ...args]);
    expect([r.code, r.log.includes("gh issue ")]).toEqual([2, false]);
  }
  for (const q of ["mutation { addSubIssue(input: {}) { x } }", "mutation { addBlockedBy(input: {}) { x } }"]) {
    expect(run(["gh", "api", "--write", "graphql", "-f", `query=${q}`]).code).toBe(2);
  }
  // A read GitHub fails stops the edit, with a non-zero exit.
  const fail = join(bin, "gh");
  writeFileSync(fail, readFileSync(fail, "utf8").replace('if [ "$1" = api ]; then', 'if [ "$1" = api ]; then\n  echo "gh $*" >> "' + log + '"; exit 1'));
  rmSync(log, { force: true });
  const r = run(["gh", "issue", "edit", "1", "--add-blocked-by", "2"]);
  expect([r.code, r.err.includes("couldn't read"), r.log.includes("gh issue edit")]).toEqual([2, true, false]);
});

test("removing a link, and a batch edit with no link flag, still run; a value-taking flag's number is no second issue (#827)", () => {
  graph({});
  for (const args of [["edit", "812", "--remove-blocked-by", "816"], ["edit", "812", "--remove-blocking", "816"], ["edit", "812", "--remove-sub-issue", "816"],
    ["edit", "101", "102", "--add-label", "x"], ["edit", "1", "--add-blocked-by", "2", "--milestone", "7"]]) {
    rmSync(log, { force: true });
    const r = run(["gh", "issue", ...args]);
    expect([r.code, r.log.includes("gh issue edit " + args.slice(1).join(" "))]).toEqual([0, true]);
  }
});

test("gh issue close is refused while the issue has an open sub-issue, naming each and the two ways out (#918)", () => {
  // the fake answers the endpoint with the lines the --jq would print
  graph({ "830.sub_issues": ["  #918 Follow-ups never sub-issues", "  #919 another"] });
  for (const args of [["close", "830"], ["close", "#830", "-c", "done"], ["close", "-r", "completed", "830"], ["close", "https://github.com/codeapplied/navigator/issues/830"]]) {
    rmSync(log, { force: true });
    const r = run(["gh", "issue", ...args]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("#830 has open sub-issues");
    expect(r.err).toContain("#918 Follow-ups never sub-issues");
    expect(r.err).toContain("#919 another");
    expect(r.err).toContain("close it first");
    expect(r.err).toContain("follow-up");
    expect(r.log).not.toContain("issue close");
  }
});

test("gh issue close runs when the issue has no open sub-issue; two issues at once are refused (#918)", () => {
  const r = run(["gh", "issue", "close", "830"]);
  expect(r.code).toBe(0);
  expect(r.log).toContain("gh issue close 830");
  expect(run(["gh", "issue", "close", "1", "2"]).code).toBe(2);
  // --duplicate-of takes a number that is no second issue to close
  expect(run(["gh", "issue", "close", "830", "-r", "duplicate", "--duplicate-of", "7"]).code).toBe(0);
});

test("a shape the policy checks can't read still refuses, saying it is no verdict and what to run by hand (#1156)", () => {
  graph({});
  for (const args of [["edit", "1", "--add-blocked-by", "2,3"], ["edit", "1", "5", "--add-blocked-by", "2"], ["edit", "1", "--add-blocked-by", "two"], ["close", "3", "4"]]) {
    rmSync(log, { force: true });
    const r = run(["gh", "issue", ...args]);
    expect([r.code, r.log.includes("gh issue "), r.err.includes("unrecognised shape, not a verdict"), r.err.includes("by hand")]).toEqual([2, false, true, true]);
  }
  // a real verdict keeps its own wording
  graph({ "816.blocked_by": ["765 blocked-by"], "765.blocked_by": ["812 blocked-by"] });
  const loop = run(["gh", "issue", "edit", "812", "--add-sub-issue", "816"]);
  expect(loop.err.includes("would close a loop") && !loop.err.includes("unrecognised shape")).toBe(true);
});
