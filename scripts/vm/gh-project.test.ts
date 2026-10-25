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
const state = join(home, "gh-project");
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
// answers 'project view' from $dir/title, 'project field-list' from $dir/fields, 'api graphql' (the
// items query) from $dir/items and 'api rate_limit' from $dir/rate. While $dir/fail exists, every
// call but rate_limit fails with its text.
writeFileSync(join(dir, "fake-gh"), `#!/bin/bash
{ printf '%s|' "$@" | tr '\\n' ' '; echo; echo "cwd=$PWD GH_TOKEN=\${GH_TOKEN:-} GH_BROWSER=\${GH_BROWSER:-} GH_CONFIG_DIR=\${GH_CONFIG_DIR:-} GH_HOST=\${GH_HOST:-}"; } >> "${log}"
[ "$1 $2" = "api rate_limit" ] && { cat "${dir}/rate"; exit; }
[ -e "${dir}/fail" ] && { cat "${dir}/fail" >&2; exit 1; }
case "$1 $2" in
  "project view") cat "${dir}/title" ;;
  "project field-list") cat "${dir}/fields" ;;
  "api graphql")
    # The Size/Priority read: answer as GitHub does (wrapped in data.user.projectV2.field), applying the --jq filter.
    if [[ "$*" == *"field(name:"* && "$*" != *mutation* ]]; then
      q=; while [ $# -gt 0 ]; do [ "$1" = --jq ] && q=$2; shift; done
      jq -c "$q" <<<"{\\"data\\":{\\"user\\":{\\"projectV2\\":{\\"field\\":$(cat "${dir}/items")}}}}"
    else printf '%b' "$(cat "${dir}/items")"; fi ;;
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
  writeFileSync(join(dir, "rate"), "5000 of 5000 points used, resets 16:38 IST\n");
  rmSync(join(dir, "fail"), { force: true });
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

// A call's kind: the board's lean items query, or gh's own subcommand.
const kind = (c: string) => (c.startsWith("api|graphql|--paginate|") ? "items" : c.split("|")[1]);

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
    ["project", "list"], ["item-list", "3", "--web"], ["view", "3", "-w"], ["list", "--", "x"], ["init", "extra"], ["items", "--jq", "."], ["rate", "user"]]) {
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
  writeFileSync(join(dir, "items"), "#1\\tTo triage\\t\\n#2\\tIn progress\\tJob hunt\\n#3\\t\\t\\n");
  const r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.map(kind)).toEqual(["view", "field-list", "items", "graphql"]);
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
  writeFileSync(join(dir, "items"), "#1\\tBacklog\\t\\n#2\\tOpen\\t\\n#3\\tReady\\tRepo upkeep\\n");
  const r = run(["init"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("2 issue(s) have a Status init would remove");
  expect(r.calls.map(kind)).toEqual(["view", "field-list", "items"]);
});

// Board 6's Size field as GitHub returns it: ids and colours the text edit must keep (#479).
const sizeField = (desc: string[]) => JSON.stringify({ id: "PVTSSF_size", options: ["XS", "S", "M", "L", "XL"].map((name, i) =>
  ({ id: "opt" + i, name, color: i % 2 ? "BLUE" : "GREEN", description: desc[i] ?? "" })) });
const SIZE_TEXT = ["A line", "A small PR", "A PR with a decision", "Several PRs", "Too big: split it (#460)"];
const withSize = () => {
  writeFileSync(join(dir, "title"), "Navigator\n");
  writeFileSync(join(dir, "fields"), JSON.stringify({ fields: [{ id: "TR", name: "Track" }, { id: "SZ", name: "Size" },
    { id: "PVTSSF_status", name: "Status", options: TRIMMED.map(([id, name]) => ({ id, name })) }] }));
};

test("init writes each Size option's text, keeping its id and colour (#479)", () => {
  withSize();
  writeFileSync(join(dir, "items"), sizeField([]));
  const r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.map(kind)).toEqual(["view", "field-list", "graphql", "graphql"]);
  expect(r.calls[2]).toBe('api|graphql|-f|query=query { user(login: "codeapplied") { projectV2(number: 6) { field(name: "Size") { ... on ProjectV2SingleSelectField { id options { id name color description } } } } } }|--jq|.data.user.projectV2.field|');
  expect(r.calls[3]).toBe(
    'api|graphql|-f|query=mutation { updateProjectV2Field(input: {fieldId: "PVTSSF_size", singleSelectOptions: [' +
    '{id: "opt0", name: "XS", color: GREEN, description: "A line"} ' +
    '{id: "opt1", name: "S", color: BLUE, description: "A small PR"} ' +
    '{id: "opt2", name: "M", color: GREEN, description: "A PR with a decision"} ' +
    '{id: "opt3", name: "L", color: BLUE, description: "Several PRs"} ' +
    '{id: "opt4", name: "XL", color: GREEN, description: "Too big: split it (#460)"}]}) { clientMutationId } }|');
  expect(r.out).toContain("set the Size option text");
});

test("init skips the save when the option text already matches (#479)", () => {
  withSize();
  writeFileSync(join(dir, "items"), sizeField(SIZE_TEXT));
  const r = run(["init"]);
  expect(r.code).toBe(0);
  expect(r.calls.map(kind)).toEqual(["view", "field-list", "graphql"]);
  expect(r.out).not.toContain("option text");
});

test("init leaves Size alone when its options are not the expected five (#479)", () => {
  withSize();
  writeFileSync(join(dir, "items"), JSON.stringify({ id: "PVTSSF_size", options: [{ id: "a", name: "Huge", color: "RED", description: "" }] }));
  const r = run(["init"]);
  expect(r.code).toBe(2);
  expect(r.err).toContain("not XS, S, M, L, XL");
  expect(r.calls.map(kind)).toEqual(["view", "field-list", "graphql"]);
});

test("start and release take one issue number", () => {
  for (const args of [["start"], ["start", "x"], ["start", "0"], ["start", "97", "98"], ["release"], ["release", "97", "Open"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

// Another issue whose number starts the same must not count as #168.
const board = (status168: string) => `#1680\\tIn progress\\t\\n${status168 && `#168\\t${status168}\\tVM & tools\\n`}`;

test("start puts the issue on the board as In progress", () => {
  for (const status of ["", "Open"]) {
    writeFileSync(join(dir, "items"), board(status));
    rmSync(log, { force: true });
    const r = run(["start", "168"]);
    expect(r.code).toBe(0);
    const u = "--url|https://github.com/codeapplied/navigator/issues/168|";
    expect(r.calls.slice(1)).toEqual([
      `project|item-add|6|--owner|codeapplied|${u}`,
      `project|item-edit|6|--owner|codeapplied|${u}--field|Status|--value|In progress|`,
    ]);
    expect(kind(r.calls[0])).toBe("items");
    expect(r.out).toBe("#168: In progress\n");
  }
});

test("start refuses an issue another chat already has In progress", () => {
  writeFileSync(join(dir, "items"), board("In progress"));
  const r = run(["start", "168"]);
  expect(r.code).toBe(2);
  expect(r.calls.map(kind)).toEqual(["items"]);
  expect(r.err).toContain("#168 is already In progress");
  expect(r.out).toBe("");
});

// Five other issues In progress (#11 to #15), so #168 would be the 6th (#526).
const inProgress = (ns: number[]) => ns.map((n) => `#${n}\\tIn progress\\t\\n`).join("");
const five = inProgress([11, 12, 13, 14, 15]);
const open168 = "#168\\tOpen\\tVM & tools\\n";

test("start refuses a 6th In progress issue, names the 5 and the choices", () => {
  writeFileSync(join(dir, "items"), five + open168);
  const r = run(["start", "168"]);
  expect(r.code).toBe(2);
  expect(r.calls.map(kind)).toEqual(["items"]);
  expect(r.err).toContain("5 issues are In progress (#11, #12, #13, #14, #15), the cap is 5");
  expect(r.err).toContain("finish or release one");
  expect(r.err).toContain("start 168 --over-limit");
  expect(r.out).toBe("");
});

test("start --over-limit passes the cap; a 5th still starts without it", () => {
  writeFileSync(join(dir, "items"), five + open168);
  const r = run(["start", "168", "--over-limit"]);
  expect(r.code).toBe(0);
  expect(r.calls.map(kind)).toEqual(["items", "item-add", "item-edit"]);
  expect(r.out).toBe("#168: In progress\n");
  writeFileSync(join(dir, "items"), inProgress([11, 12, 13, 14]) + open168);
  expect(run(["start", "168"]).code).toBe(0);
});

test("start takes only --over-limit after the number", () => {
  for (const args of [["start", "168", "--force"], ["start", "--over-limit", "168"], ["start", "168", "--over-limit", "x"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

test("release sets In progress back to Open and leaves any other Status", () => {
  writeFileSync(join(dir, "items"), board("In progress"));
  let r = run(["release", "168"]);
  expect(r.code).toBe(0);
  expect(r.calls.map(kind)).toEqual(["items", "item-edit"]);
  expect(r.calls[1]).toBe(
    "project|item-edit|6|--owner|codeapplied|--url|https://github.com/codeapplied/navigator/issues/168|--field|Status|--value|Open|");
  expect(r.out).toBe("#168: Open\n");
  rmSync(log);
  writeFileSync(join(dir, "items"), board("Done"));
  r = run(["release", "168"]);
  expect(r.calls.map(kind)).toEqual(["items"]);
  expect(r.out).toBe("#168: left as Done\n");
});

test("items reads the board with the lean query, one line per issue", () => {
  writeFileSync(join(dir, "items"), board("Open"));
  const r = run(["items"]);
  expect(r.code).toBe(0);
  expect(r.out).toBe("#1680\tIn progress\t\n#168\tOpen\tVM & tools\n");
  expect(r.calls).toHaveLength(1);
  expect(r.calls[0]).toContain('fieldValueByName(name: "Status")');
  expect(r.calls[0]).not.toContain("fieldValues(");
  rmSync(log);
  expect(run(["items", "x"])).toMatchObject({ code: 2, calls: [] });
});

test("rate shows the key's hourly budget", () => {
  const r = run(["rate"]);
  expect(r).toMatchObject({ code: 0, out: "5000 of 5000 points used, resets 16:38 IST\n" });
  expect(r.calls).toEqual(['api|rate_limit|--jq|.resources.graphql | "\\(.used) of \\(.limit) points used, resets \\((.reset + 19800) | strftime("%H:%M")) IST"|']);
  rmSync(log);
  expect(run(["rate", "x"])).toMatchObject({ code: 2, calls: [] });
});

test("a spent budget stops every command with a plain line and the reset time", () => {
  writeFileSync(join(dir, "fail"), "GraphQL: API rate limit exceeded for user ID 108729460.\n");
  for (const args of [["items"], ["item-list", "6"], ["start", "168"], ["release", "168"], ["set", "97", "Job hunt"]]) {
    rmSync(log, { force: true });
    const r = run(args);
    expect(r.code).toBe(3);
    expect(r.err).toBe("gh-project: GitHub's hourly limit for the codeapplied account is used up: 5000 of 5000 points used, resets 16:38 IST\n");
    expect(r.calls.map(kind)).toEqual([args[0] === "set" ? "item-add" : args[0] === "item-list" ? "item-list" : "items", "rate_limit"]);
  }
});

test("other gh errors pass through as they are", () => {
  writeFileSync(join(dir, "fail"), "GraphQL: Could not resolve to a ProjectV2.\n");
  const r = run(["start", "168"]);
  expect(r.code).toBe(1);
  expect(r.err).toBe("GraphQL: Could not resolve to a ProjectV2.\n");
  expect(r.calls.map(kind)).toEqual(["items"]);
});

test("size and priority check every pair before they change anything", () => {
  for (const args of [["size"], ["size", "97"], ["size", "97", "XXL"], ["size", "x", "S"], ["priority", "97", "P3"],
    ["priority", "97", "p1"], ["priority", "97", "P1", "85"], ["size", "97", "S", "85", "Huge"]]) {
    expect(run(args)).toMatchObject({ code: 2, calls: [] });
  }
});

test("size and priority add each issue to the board, then set or clear the field (#459)", () => {
  const u = (n: number) => `--url|https://github.com/codeapplied/navigator/issues/${n}|`;
  let r = run(["size", "97", "M", "85", "-"]);
  expect(r.code).toBe(0);
  expect(r.calls).toEqual([
    `project|item-add|6|--owner|codeapplied|${u(97)}`,
    `project|item-edit|6|--owner|codeapplied|${u(97)}--field|Size|--value|M|`,
    `project|item-add|6|--owner|codeapplied|${u(85)}`,
    `project|item-edit|6|--owner|codeapplied|${u(85)}--field|Size|--clear|`,
  ]);
  expect(r.out).toBe("#97: Size M\n#85: Size cleared\n");
  rmSync(log);
  r = run(["priority", "97", "P0"]);
  expect(r.calls[1]).toBe(`project|item-edit|6|--owner|codeapplied|${u(97)}--field|Priority|--value|P0|`);
  expect(r.out).toBe("#97: Priority P0\n");
});

test("views makes only the missing views, each with its filter (#459)", () => {
  writeFileSync(join(dir, "title"), "PVT_6\n");
  writeFileSync(join(dir, "items"), "My turn\n");
  const r = run(["views"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain("view My turn: already there");
  expect(r.out).toContain("view Next up: made, filter is:open label:claude-next");
  const graphql = r.calls.filter((c) => c.startsWith("api|graphql|"));
  expect(graphql.filter((c) => c.includes("createProjectV2View")).length).toBe(1);
  expect(graphql.some((c) => c.includes('name: \\"Next up\\"') || c.includes('name: "Next up"'))).toBe(true);
  expect(graphql.some((c) => c.includes("updateProjectV2View") && c.includes("is:open label:claude-next"))).toBe(true);
  expect(run(["views", "extra"])).toMatchObject({ code: 2 });
});

test("fields reads one issue's Track, Size and Priority on board 6, empty when off the board (#481)", () => {
  writeFileSync(join(dir, "items"), "VM & tools\\tM\\tP1\\n");
  let r = run(["fields", "481"]);
  expect(r).toMatchObject({ code: 0, out: "#481\tVM & tools\tM\tP1\n" });
  expect(r.calls).toHaveLength(1);
  expect(r.calls[0]).toStartWith("api|graphql|-F|n=481|");
  expect(r.calls[0]).toContain("select(.project.number == 6)");
  expect(r.calls[0]).toContain('fieldValueByName(name: "Priority")');
  writeFileSync(join(dir, "items"), "");
  r = run(["fields", "481"]);
  expect(r).toMatchObject({ code: 0, out: "#481\t\t\t\n" });
  rmSync(log);
  for (const args of [["fields"], ["fields", "x"], ["fields", "0"], ["fields", "1", "2"]]) expect(run(args)).toMatchObject({ code: 2, calls: [] });
  writeFileSync(join(dir, "fail"), "GraphQL: API rate limit exceeded for user ID 108729460.\n");
  expect(run(["fields", "481"]).code).toBe(3);
});
