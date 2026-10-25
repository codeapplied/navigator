import { test, expect, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// band-update.sh (#411, #413): a merged band or catch tray change reaches the main folder Claude Code loads it from.

const SCRIPT = join(import.meta.dir, "band-update.sh");
const dir = mkdtempSync(join(tmpdir(), "navigator-band-update-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const mirror = join(dir, "mirror.git"); // stands in for GitHub's copy, reached through gh-app's mirror
const work = join(dir, "work"); // where "merged" commits are made and pushed to the mirror
const root = join(dir, "navigator"); // the main folder
const bin = join(dir, "bin");
const log = join(dir, "calls.log");

// Fake gh-app logs its call. Fake claude prints a plugin list whose "Read from" lines are $dir/readfrom
// (the band), $dir/readfrom-tray (the catch tray) and $dir/readfrom-wait (what's waiting).
const fake = (body: string) => `#!/bin/bash\n${body}\n`;
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "gh-app"), fake(`echo "gh-app $*" >> "${log}"`));
writeFileSync(join(bin, "claude"), fake(`cat <<EOF
Installed plugins:

  ❯ parking-band@navigator-plugins
    Version: 0.1.0
    Read from: $(cat "${dir}/readfrom")
    Scope: user
    Status: ✔ enabled

  ❯ catch-tray@navigator-plugins
    Version: 0.1.0
    Read from: $(cat "${dir}/readfrom-tray")
    Scope: user
    Status: ✔ enabled

  ❯ whats-waiting@navigator-plugins
    Version: 0.1.0
    Read from: $(cat "${dir}/readfrom-wait")
    Scope: user
    Status: ✔ enabled

  ❯ other@somewhere
    Version: 1.0.0
    Read from: /elsewhere
EOF`));
chmodSync(join(bin, "gh-app"), 0o755);
chmodSync(join(bin, "claude"), 0o755);

const env = { PATH: `${bin}:/usr/bin:/bin`, HOME: dir, BAND_UPDATE_ROOT: root, BAND_UPDATE_GH_APP: join(bin, "gh-app"),
  BAND_UPDATE_MIRROR: mirror, GIT_CONFIG_GLOBAL: "/dev/null", GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t",
  GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" };
const git = (cwd: string, ...a: string[]) => {
  const p = Bun.spawnSync(["git", "-C", cwd, ...a], { env, stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`git ${a.join(" ")}: ${p.stderr}`);
  return p.stdout.toString().trim();
};
function run() {
  const p = Bun.spawnSync(["bash", SCRIPT], { env, stdin: "ignore", stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
}
// A band change merged on GitHub: committed in work and pushed to the mirror.
function merge(text: string) {
  writeFileSync(join(work, "plugins/parking-band/register.tsx"), text);
  git(work, "commit", "-qam", `band: ${text}`);
  git(work, "push", "-q", "origin", "main");
}
const band = () => readFileSync(join(root, "plugins/parking-band/register.tsx"), "utf8");

beforeEach(() => {
  for (const p of [mirror, work, root, log]) rmSync(p, { recursive: true, force: true });
  writeFileSync(join(dir, "readfrom"), join(root, "plugins/parking-band"));
  writeFileSync(join(dir, "readfrom-tray"), join(root, "plugins/catch-tray"));
  writeFileSync(join(dir, "readfrom-wait"), join(root, "plugins/whats-waiting"));
  git(dir, "init", "-q", "--bare", "-b", "main", mirror);
  git(dir, "clone", "-q", mirror, work);
  mkdirSync(join(work, "plugins/parking-band"), { recursive: true });
  writeFileSync(join(work, "plugins/parking-band/register.tsx"), "◀ on the right");
  git(work, "add", ".");
  git(work, "commit", "-qm", "band");
  git(work, "push", "-q", "origin", "HEAD:main");
  git(dir, "clone", "-q", mirror, root);
});

test("a merged band change reaches the main folder, through gh-app's refresh", () => {
  merge("▶ on the left");
  const r = run();
  expect(r.err).toBe("");
  expect(r.code).toBe(0);
  expect(band()).toBe("▶ on the left");
  expect(readFileSync(log, "utf8")).toBe("gh-app git fetch navigator origin\n");
  expect(r.out).toContain("band: ▶ on the left");
  expect(r.out).toContain("/reload-plugins");
});

test("nothing new: passes and changes nothing", () => {
  const before = git(root, "rev-parse", "HEAD");
  expect(run().code).toBe(0);
  expect(git(root, "rev-parse", "HEAD")).toBe(before);
});

test("a main folder on another branch is left as it is", () => {
  merge("▶ on the left");
  git(root, "switch", "-q", "-c", "elsewhere");
  const r = run();
  expect(r.code).toBe(2);
  expect(r.err).toContain("on 'elsewhere', not main");
  expect(band()).toBe("◀ on the right");
});

test("a main folder with its own commits is left as it is", () => {
  merge("▶ on the left");
  writeFileSync(join(root, "local.txt"), "x");
  git(root, "add", "local.txt");
  git(root, "commit", "-qm", "local");
  const r = run();
  expect(r.code).toBe(2);
  expect(r.err).toContain("can't fast-forward");
});

test("uncommitted band edits in the main folder are named, not overwritten", () => {
  writeFileSync(join(root, "plugins/parking-band/register.tsx"), "half-done edit");
  const r = run();
  expect(r.code).toBe(2);
  expect(r.err).toContain("differs from origin/main");
  expect(band()).toBe("half-done edit");
});

test("Claude Code reading the band from somewhere else fails the check", () => {
  writeFileSync(join(dir, "readfrom"), "/home/joy/.claude/plugins/cache/navigator-plugins/parking-band/0.1.0");
  const r = run();
  expect(r.code).toBe(2);
  expect(r.err).toContain("reads parking-band from '/home/joy/.claude/plugins/cache");
  expect(existsSync(join(root, "plugins"))).toBe(true);
});

test("the catch tray read from somewhere else fails the check too (#413)", () => {
  writeFileSync(join(dir, "readfrom-tray"), "");
  const r = run();
  expect(r.code).toBe(2);
  expect(r.err).toContain("reads catch-tray from 'nowhere', not " + join(root, "plugins/catch-tray"));
});
