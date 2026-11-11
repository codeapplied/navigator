import { test, expect, afterAll } from "bun:test";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { orphans, line, type OpenIssue } from "./orphan-subs";

const dir = mkdtempSync(join(tmpdir(), "navigator-orphan-subs-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

// The 7 found on 2026-11-11, as child → closed parent.
const seven: [number, number][] = [[89, 88], [356, 339], [363, 360], [637, 483], [889, 873], [893, 891], [906, 897]];
const issue = (number: number, parent: OpenIssue["parent"]): OpenIssue => ({ number, title: `t${number}`, parent });

test("the 7 orphans of 2026-11-11 are listed, in number order", () => {
  const issues = [...seven].reverse().map(([c, p]) => issue(c, { number: p, state: "CLOSED" }));
  expect(orphans(issues).map((o) => `${o.number}→${o.parent}`)).toEqual(seven.map(([c, p]) => `${c}→${p}`));
});

test("an open parent and no parent are not orphans", () => {
  expect(orphans([issue(1, { number: 2, state: "OPEN" }), issue(3, null)])).toEqual([]);
});

test("the line names the child, the closed parent and both ways out", () => {
  const l = line(orphans([issue(89, { number: 88, state: "CLOSED" })])[0]!);
  expect(l).toContain("#89 t89");
  expect(l).toContain("parent #88 is closed");
  expect(l).toContain("Follow-up of #88");
});

// The command itself, with a fake gh that answers the GraphQL read from a file.
const fake = (answer: object) => {
  writeFileSync(join(dir, "answer.json"), JSON.stringify(answer));
  writeFileSync(join(dir, "gh"), `#!/bin/bash\ncat "${join(dir, "answer.json")}"\n`);
  chmodSync(join(dir, "gh"), 0o755);
  const r = Bun.spawnSync(["bun", join(import.meta.dir, "orphan-subs.ts")], {
    env: { ...process.env, ORPHAN_SUBS_GH: join(dir, "gh") }, stdout: "pipe", stderr: "pipe",
  });
  return { code: r.exitCode, out: r.stdout.toString().trim() };
};
const page = (nodes: OpenIssue[]) => ({ data: { repository: { issues: { pageInfo: { hasNextPage: false, endCursor: null }, nodes } } } });

test("exits 1 and lists each orphan on a fixture of the 7", () => {
  const r = fake(page(seven.map(([c, p]) => issue(c, { number: p, state: "CLOSED" }))));
  expect(r.code).toBe(1);
  expect(r.out.split("\n")).toHaveLength(7);
});

test("exits 0 and prints none on an empty fixture", () => {
  expect(fake(page([]))).toEqual({ code: 0, out: "none" });
});
