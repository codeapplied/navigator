import { test, expect } from "bun:test";
import { HELPERS, drift, report, type Helper } from "./helper-drift";

// #1327: a root-owned helper copy that differs from the repo is named with its exact install line.
const gh: Helper = { repo: "navigator", src: "scripts/vm/gh-app", dest: "/x/gh-app", install: "sudo install A" };
const cfg: Helper = { repo: "claude-config", src: "hooks/w.ts", dest: "/x/w.ts", install: "sudo navi-claude-install" };
const repoFiles: Record<string, string> = { "scripts/vm/gh-app": "new", "hooks/w.ts": "w" };
const readRepo = (s: string) => repoFiles[s] ?? null;

test("equal copy is silent", () => {
  expect(drift("navigator", readRepo, () => "new", [gh, cfg])).toEqual([]);
  expect(report([])).toContain("matches the repo");
});
test("a differing copy is named with its install line", () => {
  const f = drift("navigator", readRepo, () => "old", [gh, cfg]);
  expect(f.map((x) => x.state)).toEqual(["differs"]);
  const text = report(f);
  expect(text).toContain("/x/gh-app");
  expect(text).toContain("sudo install A");
  expect(text).not.toContain("navi-claude-install");
});
test("only the landed repo's helpers are checked", () => {
  expect(drift("claude-config", readRepo, () => "w", [gh, cfg])).toEqual([]);
});
test("missing, unreadable and source-less files are each said, never passed", () => {
  expect(drift("navigator", readRepo, () => null, [gh])[0].state).toBe("missing");
  expect(drift("navigator", readRepo, () => { throw new Error("EACCES"); }, [gh])[0].state).toBe("unreadable");
  expect(drift("navigator", () => null, () => "x", [gh])[0].state).toBe("no source");
});
test("one install line is printed once for helpers that share it", () => {
  const twin = { ...gh, dest: "/x/other" };
  const text = report(drift("navigator", readRepo, () => "old", [gh, twin]));
  expect(text.split("sudo install A").length - 1).toBe(1);
});
test("table: every forwarder and the three keys tools are listed", () => {
  const dests = HELPERS.map((h) => h.dest);
  for (const t of ["gh-app", "gh-public", "navi-mail"]) {
    expect(dests).toContain(`/usr/local/lib/navi-keys/${t}`);
    expect(dests).toContain(`/home/joy/.local/bin/${t}`);
  }
  expect(dests).toContain("/usr/local/lib/navi-claude/hooks/work-guard.ts");
});
