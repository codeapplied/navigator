import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const KEY = "ghp_boardkey123";
const dir = mkdtempSync(join(tmpdir(), "navigator-gh-project-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const home = join(dir, "home");
const bin = join(dir, "bin");
const log = join(dir, "calls.log");
const state = join(home, ".config/gh-project");
const keyFile = join(state, "token");

// The helper starts with an empty environment and sets PATH and HOME itself; the test copy swaps
// those two lines for the fake gh and the test home, and runs through the real shebang.
const SCRIPT = join(dir, "gh-project");
const source = readFileSync(join(import.meta.dir, "gh-project"), "utf8");
const pinned = '\nPATH=/usr/bin:/bin\nHOME=$(getent passwd "$(id -u)" | cut -d: -f6)\n';
if (!source.includes(pinned)) throw new Error("gh-project's PATH/HOME lines changed");
writeFileSync(SCRIPT, source.replace(pinned, `\nPATH=${bin}:/usr/bin:/bin\nHOME=${home}\n`));
chmodSync(SCRIPT, 0o755);

// The fake gh appends each call, one argument per field, plus the variables the helper sets. It
// answers 'project list' from $dir/board (the board's number, empty for none), 'project create'
// with 7, and 'project field-list' from $dir/fields.
writeFileSync(join(dir, "fake-gh"), `#!/bin/bash
{ printf '%s|' "$@"; echo; echo "cwd=$PWD GH_TOKEN=\${GH_TOKEN:-} GH_BROWSER=\${GH_BROWSER:-} GH_CONFIG_DIR=\${GH_CONFIG_DIR:-} GH_HOST=\${GH_HOST:-}"; } >> "${log}"
case "$1 $2" in
  "project list") cat "${dir}/board" ;;
  "project create") echo 7 ;;
  "project field-list") cat "${dir}/fields" ;;
esac
`);

beforeEach(() => {
  rmSync(home, { recursive: true, force: true });
  mkdirSync(state, { recursive: true });
  writeFileSync(keyFile, KEY);
  chmodSync(keyFile, 0o600);
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "gh"), readFileSync(join(dir, "fake-gh")));
  chmodSync(join(bin, "gh"), 0o755);
  writeFileSync(join(dir, "board"), "3\n");
  writeFileSync(join(dir, "fields"), "Title\nStatus\n");
  rmSync(log, { force: true });
});

const run = (args: string[]) => {
  // Variables a caller could leave behind; the shebang's env -i must drop them all.
  const r = Bun.spawnSync([SCRIPT, ...args], {
    cwd: dir,
    env: { HOME: "/nonexistent", PATH: "/usr/bin:/bin", GH_HOST: "evil.example", GH_TOKEN: "other", BASH_ENV: join(dir, "bash-env") },
  });
  const calls = existsSync(log) ? readFileSync(log, "utf8").split("\n").filter((l) => !l.startsWith("cwd=") && l) : [];
  return { code: r.exitCode, err: r.stderr.toString(), out: r.stdout.toString(), log: existsSync(log) ? readFileSync(log, "utf8") : "", calls };
};

test("refuses without a key file, or with one others can read", () => {
  rmSync(keyFile);
  expect(run(["item-list", "3"])).toMatchObject({ code: 2, calls: [] });
  writeFileSync(keyFile, KEY);
  chmodSync(keyFile, 0o644);
  const r = run(["item-list", "3"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("mode 600");
});

test("refuses anything but board reads, init and set", () => {
  for (const args of [[], ["delete", "3"], ["item-delete", "3"], ["field-delete"], ["copy", "3"], ["auth", "token"], ["api", "user"],
    ["project", "list"], ["item-list", "3", "--web"], ["view", "3", "-w"], ["list", "--", "x"], ["init", "extra"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

test("reads run gh project with the board key, its own config and folder, and a clean environment", () => {
  writeFileSync(join(dir, "bash-env"), `touch ${join(dir, "bash-env-ran")}\n`);
  const r = run(["item-list", "3", "--owner", "codeapplied", "--format", "json"]);
  expect(r.code).toBe(0);
  expect(r.calls).toEqual(["project|item-list|3|--owner|codeapplied|--format|json|"]);
  expect(r.log).toContain(`cwd=${join(state, "cwd")} GH_TOKEN=${KEY} GH_BROWSER=false GH_CONFIG_DIR=${join(state, "gh")} GH_HOST=\n`);
  expect(existsSync(join(dir, "bash-env-ran"))).toBe(false);
  mkdirSync(join(state, "cwd/x"), { recursive: true });
  expect(run(["list"]).code).toBe(2);
});

test("set checks every triple before it changes anything", () => {
  for (const args of [["set"], ["set", "97", "Next"], ["set", "x", "Next", "-"], ["set", "0", "Next", "-"], ["set", "97", "Soon", "-"],
    ["set", "97", "Next", "14-10-2026"], ["set", "97", "Next", "2026-13-40"], ["set", "97", "Next", "-", "85", "Later", "tomorrow"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

test("set adds each issue to the board, then sets its When and its Deal by date", () => {
  const r = run(["set", "97", "This week", "2026-10-14", "85", "Later", "-"]);
  expect(r.code).toBe(0);
  const u = (n: number) => `--url|https://github.com/codeapplied/navigator/issues/${n}|`;
  expect(r.calls).toEqual([
    'project|list|--owner|codeapplied|--format|json|--jq|[.projects[] | select(.title == "Navigator") | .number][0] // empty|',
    `project|item-add|3|--owner|codeapplied|${u(97)}`,
    `project|item-edit|3|--owner|codeapplied|${u(97)}--field|When|--value|This week|`,
    `project|item-edit|3|--owner|codeapplied|${u(97)}--field|Deal by|--date|2026-10-14|`,
    `project|item-add|3|--owner|codeapplied|${u(85)}`,
    `project|item-edit|3|--owner|codeapplied|${u(85)}--field|When|--value|Later|`,
    `project|item-edit|3|--owner|codeapplied|${u(85)}--field|Deal by|--clear|`,
  ]);
  expect(r.out).toBe("#97: This week, 2026-10-14\n#85: Later, no date\n");
});

test("set refuses until the board exists", () => {
  writeFileSync(join(dir, "board"), "");
  const r = run(["set", "97", "Next", "-"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("init");
});

test("init creates the board and only the fields it lacks", () => {
  writeFileSync(join(dir, "board"), "");
  let r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.slice(1)).toEqual([
    "project|create|--owner|codeapplied|--title|Navigator|--format|json|--jq|.number|",
    "project|field-list|7|--owner|codeapplied|--format|json|--jq|.fields[].name|",
    "project|field-create|7|--owner|codeapplied|--name|When|--data-type|SINGLE_SELECT|--single-select-options|This week,Next,Waiting,Later|",
    "project|field-create|7|--owner|codeapplied|--name|Deal by|--data-type|DATE|",
  ]);
  expect(r.out).toContain("https://github.com/users/codeapplied/projects/7");
  rmSync(log);
  writeFileSync(join(dir, "board"), "3\n");
  writeFileSync(join(dir, "fields"), "Title\nWhen\nDeal by\n");
  r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.map((c) => c.split("|")[1])).toEqual(["list", "field-list"]);
});
