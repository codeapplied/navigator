import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "navigator-navi-mail-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const joy = join(dir, "joy");
const logins = join(dir, "logins");
const code = join(dir, "code");
const log = join(dir, "calls.log");
const bun = join(dir, "fake-bun");

// The wrapper pins its bun, code folder, login folder and home; the test copy swaps those lines for fakes and
// runs through the real shebang.
const source = readFileSync(join(import.meta.dir, "navi-mail"), "utf8");
const pinned = "\nBUN=/usr/local/lib/navi-claude/bin/bun\nCODE=/usr/local/lib/navi-keys/navi-mail-code\nLOGINS=/var/lib/navi-keys/mail\nJOY=/home/joy\n";
if (!source.includes(pinned)) throw new Error("navi-mail's pinned lines changed");
const swapped = source.replace(pinned, `\nBUN=${bun}\nCODE=${code}\nLOGINS=${logins}\nJOY=${joy}\n`);
// The same file is installed under two names; the name picks the entry.
const SCRIPT = join(dir, "navi-mail");
const READ = join(dir, "navi-mail-read");
for (const p of [SCRIPT, READ]) {
  writeFileSync(p, swapped);
  chmodSync(p, 0o755);
}

beforeEach(() => {
  rmSync(joy, { recursive: true, force: true });
  rmSync(logins, { recursive: true, force: true });
  rmSync(log, { force: true });
  mkdirSync(join(joy, ".config/navigator-mail"), { recursive: true });
  mkdirSync(join(joy, "work"), { recursive: true });
  mkdirSync(logins, { recursive: true });
  mkdirSync(join(code, "scripts/mail"), { recursive: true });
  for (const f of ["gmail.ts", "outlook.ts"]) writeFileSync(join(code, "scripts/mail", f), "");
  writeFileSync(bun, `#!/bin/bash\n{ echo "bun $*"; echo "cwd=$PWD"; echo "DIR=\${NAVIGATOR_MAIL_DIR:-}"; echo "HOME=$HOME"; echo "EVIL=\${EVIL:-}"; echo "BUN_CONFIG=\${BUN_CONFIG_REGISTRY:-}"; } > "${log}"\n`);
  chmodSync(bun, 0o755);
  writeFileSync(join(joy, "work/body.txt"), "hi\n");
  writeFileSync(join(joy, ".config/navigator-mail/gmail-token.json"), "{}");
});

const run = (args: string[], script = SCRIPT) => {
  rmSync(log, { force: true });
  const r = Bun.spawnSync([script, ...args], { cwd: dir, env: { PATH: "/usr/bin:/bin", NAVIGATOR_MAIL_DIR: "/evil", EVIL: "1", BUN_CONFIG_REGISTRY: "x", BASH_ENV: join(dir, "bash-env") } });
  return { code: r.exitCode, err: r.stderr.toString(), out: existsSync(log) ? readFileSync(log, "utf8") : "" };
};

test("runs the root copy with the pinned login folder and a clean environment", () => {
  writeFileSync(join(dir, "bash-env"), `touch ${join(dir, "bash-env-ran")}\n`);
  const r = run(["gmail", "list", "3"]);
  expect(r.code).toBe(0);
  expect(r.out).toContain(`bun ${code}/scripts/mail/gmail.ts list 3`);
  expect(r.out).toContain(`DIR=${logins}\n`);
  expect(r.out).toContain(`HOME=${logins}\n`);
  expect(r.out).toContain("cwd=/\n");
  expect(r.out).toContain("EVIL=\n");
  expect(r.out).toContain("BUN_CONFIG=\n");
  expect(existsSync(join(dir, "bash-env-ran"))).toBe(false);
});

test("takes only the commands of .claude/rules/mail.md", () => {
  expect(run(["outlook", "aliases"]).code).toBe(0);
  expect(run(["gmail", "read", "ab12"]).code).toBe(0);
  expect(run(["gmail", "thread", "ab12"]).code).toBe(0);
  expect(run(["outlook", "thread", "1"])).toMatchObject({ code: 2, out: "" });
  for (const args of [[], ["gmail"], ["yahoo", "list"], ["gmail", "aliases"], ["outlook", "read", "1"], ["gmail", "delete", "ab"], ["gmail", "trash", "ab"], ["gmail", "../x"], ["gmail", ""]]) {
    expect(run(args)).toMatchObject({ code: 2, out: "" });
  }
});

test("the read-only entry takes list, read and thread only", () => {
  expect(run(["gmail", "thread", "ab12"], READ).code).toBe(0);
  expect(run(["gmail", "thread", "ab", "cd"], READ)).toMatchObject({ code: 2, out: "" });
  expect(run(["gmail", "thread", "--html-file", "x"], READ)).toMatchObject({ code: 2, out: "" });
  expect(run(["gmail", "list", "2"], READ).code).toBe(0);
  expect(run(["outlook", "list"], READ).code).toBe(0);
  expect(run(["gmail", "read", "ab12"], READ).code).toBe(0);
  const body = join(joy, "work/body.txt");
  for (const args of [["gmail", "send", "--to", "a@b.co", "--subject", "s", "--body-file", body], ["gmail", "label", "ab", "x"], ["gmail", "archive", "ab"], ["gmail", "login"], ["gmail", "finish"], ["outlook", "aliases"]]) {
    expect(run(args, READ)).toMatchObject({ code: 2, out: "" });
  }
});

test("the read-only entry takes no option and one plain id for read", () => {
  const body = join(joy, "work/body.txt");
  for (const args of [["gmail", "list", "--body-file", body], ["gmail", "list", "2", "--attach", body], ["gmail", "read", "ab12", "--html-file", body], ["gmail", "read"], ["gmail", "read", "ab", "cd"], ["gmail", "read", "../x"], ["gmail", "list", "-5"]]) {
    expect(run(args, READ)).toMatchObject({ code: 2, out: "" });
  }
  expect(run(["gmail", "list", "5", "from:a@b.co"], READ).code).toBe(0);
});

test("refuses when the login folder or the code copy is missing", () => {
  rmSync(logins, { recursive: true });
  expect(run(["gmail", "list"])).toMatchObject({ code: 2, out: "" });
  mkdirSync(logins);
  rmSync(join(code, "scripts/mail/gmail.ts"));
  expect(run(["gmail", "list"])).toMatchObject({ code: 2, out: "" });
});

test("hands a send private copies of its files, with their names, and leaves nothing behind", () => {
  symlinkSync(join(joy, "work/body.txt"), join(joy, "work/link.txt"));
  writeFileSync(join(joy, "work/cv.pdf"), "pdf");
  const r = run(["gmail", "send", "--to", "a@b.co", "--subject", "s", "--body-file", join(joy, "work/link.txt"), "--attach", join(joy, "work/cv.pdf")]);
  expect(r.code).toBe(0);
  const m = r.out.match(/--body-file (\S+) --attach (\S+)\n/)!;
  expect(m[1]).toMatch(new RegExp(`^${logins}/work\\.[^/]+/1/body\\.txt$`));
  expect(m[2]).toMatch(new RegExp(`^${logins}/work\\.[^/]+/2/cv\\.pdf$`));
  expect(readdirSync(logins)).toEqual([]);
});

test("passes on the exit code of bun", () => {
  writeFileSync(bun, "#!/bin/bash\nexit 7\n");
  expect(run(["gmail", "list"]).code).toBe(7);
  expect(readdirSync(logins)).toEqual([]);
});

test("refuses a file outside the home, in a login folder, a missing one, a link into either, or a flag with =", () => {
  writeFileSync(join(dir, "outside.txt"), "x");
  symlinkSync(join(joy, ".config/navigator-mail/gmail-token.json"), join(joy, "work/innocent.txt"));
  symlinkSync(join(dir, "outside.txt"), join(joy, "work/out.txt"));
  symlinkSync(logins, join(joy, "work/swapped"));
  writeFileSync(join(logins, "gmail-token.json"), "{}");
  const send = (flag: string, path: string) => run(["gmail", "send", "--to", "a@b.co", "--subject", "s", flag, path]);
  for (const [flag, path] of [
    ["--attach", join(dir, "outside.txt")], ["--attach", join(logins, "gmail-token.json")], ["--attach", join(joy, ".config/navigator-mail/gmail-token.json")],
    ["--attach", join(joy, "work/innocent.txt")], ["--body-file", join(joy, "work/out.txt")], ["--html-file", join(joy, "work/nope.txt")],
    ["--attach", join(joy, "work")], ["--attach", join(joy, "work/../.config/navigator-mail/gmail-token.json")],
    ["--body-file", join(joy, "work/swapped/gmail-token.json")], // a folder in the job seeker's home swapped for a link to the logins
  ]) {
    expect(send(flag, path)).toMatchObject({ code: 2, out: "" });
  }
  expect(run(["gmail", "send", `--attach=${join(joy, "work/body.txt")}`])).toMatchObject({ code: 2, out: "" });
  expect(run(["gmail", "send", "--attach"])).toMatchObject({ code: 2, out: "" });
  expect(readdirSync(logins)).toEqual(["gmail-token.json"]); // no work folder left after a refusal
});
