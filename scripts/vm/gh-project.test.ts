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

// Board 6's Status options as GitHub's template made them (ids read 2026-10-13), and field-list's JSON.
const TEMPLATE_STATUS = [["f971fb55", "To triage"], ["f75ad846", "Backlog"], ["856cdede", "Ready"],
  ["47fc9ee4", "In progress"], ["5ef0dc97", "In review"], ["98236657", "Done"]];
const fields = (status: string[][], track = false) => JSON.stringify({
  fields: [{ id: "T", name: "Title" }, ...(track ? [{ id: "TR", name: "Track" }] : []),
    { id: "PVTSSF_status", name: "Status", options: status.map(([id, name]) => ({ id, name })) }],
});

// The helper starts with an empty environment and sets PATH and HOME itself; the test copy swaps
// those two lines for the fake gh and the test home, and runs through the real shebang.
const SCRIPT = join(dir, "gh-project");
const source = readFileSync(join(import.meta.dir, "gh-project"), "utf8");
const pinned = '\nPATH=/usr/bin:/bin\nHOME=$(getent passwd "$(id -u)" | cut -d: -f6)\n';
if (!source.includes(pinned)) throw new Error("gh-project's PATH/HOME lines changed");
writeFileSync(SCRIPT, source.replace(pinned, `\nPATH=${bin}:/usr/bin:/bin\nHOME=${home}\n`));
chmodSync(SCRIPT, 0o755);

// The fake gh appends each call, one argument per field, plus the variables the helper sets. It
// answers 'project view' from $dir/title, 'project field-list' from $dir/fields and 'project item-list'
// from $dir/items.
writeFileSync(join(dir, "fake-gh"), `#!/bin/bash
{ printf '%s|' "$@"; echo; echo "cwd=$PWD GH_TOKEN=\${GH_TOKEN:-} GH_BROWSER=\${GH_BROWSER:-} GH_CONFIG_DIR=\${GH_CONFIG_DIR:-} GH_HOST=\${GH_HOST:-}"; } >> "${log}"
case "$1 $2" in
  "project view") cat "${dir}/title" ;;
  "project field-list") cat "${dir}/fields" ;;
  "project item-list") cat "${dir}/items" ;;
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
  writeFileSync(join(dir, "title"), "@codeapplied's navigator\n");
  writeFileSync(join(dir, "fields"), fields(TEMPLATE_STATUS));
  writeFileSync(join(dir, "items"), "");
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

test("refuses anything but board reads, init, set and delete", () => {
  for (const args of [[], ["item-delete", "3"], ["field-delete"], ["copy", "3"], ["auth", "token"], ["api", "user"],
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

test("set checks every pair before it changes anything", () => {
  for (const args of [["set"], ["set", "97"], ["set", "x", "Job hunt"], ["set", "0", "Job hunt"], ["set", "97", "Soon"],
    ["set", "97", "job hunt"], ["set", "97", "Job hunt", "85", "Later"], ["set", "97", "Job hunt", "85"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

test("set adds each issue to the board, then sets or clears its Track", () => {
  const r = run(["set", "97", "Repo upkeep", "85", "-"]);
  expect(r.code).toBe(0);
  const u = (n: number) => `--url|https://github.com/codeapplied/navigator/issues/${n}|`;
  expect(r.calls).toEqual([
    `project|item-add|6|--owner|codeapplied|${u(97)}`,
    `project|item-edit|6|--owner|codeapplied|${u(97)}--field|Track|--value|Repo upkeep|`,
    `project|item-add|6|--owner|codeapplied|${u(85)}`,
    `project|item-edit|6|--owner|codeapplied|${u(85)}--field|Track|--clear|`,
  ]);
  expect(r.out).toBe("#97: Repo upkeep\n#85: No Track\n");
});

test("delete removes one other board and never board 6", () => {
  for (const args of [["delete"], ["delete", "6"], ["delete", "x"], ["delete", "7", "8"], ["delete", "0"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
  const r = run(["delete", "7"]);
  expect(r.code).toBe(0);
  expect(r.calls).toEqual(["project|delete|7|--owner|codeapplied|"]);
});

const TRIMMED = [["f971fb55", "Open"], ["47fc9ee4", "In progress"], ["98236657", "Done"]];

test("init names board 6 and adds only the fields it lacks", () => {
  writeFileSync(join(dir, "fields"), fields(TRIMMED));
  let r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls).toEqual([
    "project|view|6|--owner|codeapplied|--format|json|--jq|.title|",
    "project|edit|6|--owner|codeapplied|--title|Navigator|",
    "project|field-list|6|--owner|codeapplied|--format|json|",
    "project|field-create|6|--owner|codeapplied|--name|Track|--data-type|SINGLE_SELECT|--single-select-options|Job hunt,Elocity evidence,VM & tools,Repo upkeep|",
  ]);
  expect(r.out).toContain("https://github.com/users/codeapplied/projects/6");
  rmSync(log);
  writeFileSync(join(dir, "title"), "Navigator\n");
  writeFileSync(join(dir, "fields"), fields(TRIMMED, true));
  r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.map((c) => c.split("|")[1])).toEqual(["view", "field-list"]);
});

test("init trims Status to Open / In progress / Done, keeping the ids issues hold", () => {
  writeFileSync(join(dir, "title"), "Navigator\n");
  writeFileSync(join(dir, "fields"), fields(TEMPLATE_STATUS, true));
  writeFileSync(join(dir, "items"), "0\n");
  const r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.map((c) => c.split("|")[1])).toEqual(["view", "field-list", "item-list", "graphql"]);
  expect(r.calls[3]).toBe(
    'api|graphql|-f|query=mutation { updateProjectV2Field(input: {fieldId: "PVTSSF_status", singleSelectOptions: [' +
    '{id: "f971fb55", name: "Open", color: GRAY, description: "Not being worked on"} ' +
    '{id: "47fc9ee4", name: "In progress", color: YELLOW, description: "A Claude chat is on it"} ' +
    '{id: "98236657", name: "Done", color: PURPLE, description: "Closed"} ]}) { clientMutationId } }|');
  expect(r.out).toContain("trimmed Status to Open, In progress, Done");
});

test("init leaves Status alone while an issue holds a value it would remove", () => {
  writeFileSync(join(dir, "title"), "Navigator\n");
  writeFileSync(join(dir, "fields"), fields(TEMPLATE_STATUS, true));
  writeFileSync(join(dir, "items"), "2\n");
  const r = run(["init"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("2 issue(s) have a Status init would remove");
  expect(r.calls.map((c) => c.split("|")[1])).toEqual(["view", "field-list", "item-list"]);
});

test("start and release take one issue number", () => {
  for (const args of [["start"], ["start", "x"], ["start", "0"], ["start", "97", "98"], ["release"], ["release", "97", "Open"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

const STATUS_OF_168 = 'project|item-list|6|--owner|codeapplied|--limit|1000|--format|json|--jq|.items[] | select(.content.type == "Issue" and .content.number == 168) | .status|';

test("start puts the issue on the board as In progress", () => {
  for (const status of ["", "Open\n"]) {
    writeFileSync(join(dir, "items"), status);
    rmSync(log, { force: true });
    const r = run(["start", "168"]);
    expect(r.code).toBe(0);
    const u = "--url|https://github.com/codeapplied/navigator/issues/168|";
    expect(r.calls).toEqual([
      STATUS_OF_168,
      `project|item-add|6|--owner|codeapplied|${u}`,
      `project|item-edit|6|--owner|codeapplied|${u}--field|Status|--value|In progress|`,
    ]);
    expect(r.out).toBe("#168: In progress\n");
  }
});

test("start refuses an issue another chat already has In progress", () => {
  writeFileSync(join(dir, "items"), "In progress\n");
  const r = run(["start", "168"]);
  expect(r.code).toBe(2);
  expect(r.calls).toEqual([STATUS_OF_168]);
  expect(r.err).toContain("#168 is already In progress");
  expect(r.out).toBe("");
});

test("release sets In progress back to Open and leaves any other Status", () => {
  writeFileSync(join(dir, "items"), "In progress\n");
  let r = run(["release", "168"]);
  expect(r.code).toBe(0);
  expect(r.calls).toEqual([
    STATUS_OF_168,
    "project|item-edit|6|--owner|codeapplied|--url|https://github.com/codeapplied/navigator/issues/168|--field|Status|--value|Open|",
  ]);
  expect(r.out).toBe("#168: Open\n");
  rmSync(log);
  writeFileSync(join(dir, "items"), "Done\n");
  r = run(["release", "168"]);
  expect(r.calls.map((c) => c.split("|")[1])).toEqual(["item-list"]);
  expect(r.out).toBe("#168: left as Done\n");
});
