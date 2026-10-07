import { test, expect, afterAll } from "bun:test";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backupDb, MAX_BACKUPS } from "./backups";

const root = mkdtempSync(join(tmpdir(), "navigator-backups-test-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

test("backupDb keeps the newest MAX_BACKUPS per prefix and leaves other prefixes alone", () => {
  const dir = join(root, "data", "backups");
  mkdirSync(dir, { recursive: true });
  for (let i = 0; i < MAX_BACKUPS + 5; i++) {
    const f = join(dir, `navigator-old-${String(i).padStart(2, "0")}.db`);
    writeFileSync(f, "");
    utimesSync(f, new Date(2026, 0, 1, 0, i), new Date(2026, 0, 1, 0, i));
  }
  writeFileSync(join(dir, "portfolio-keep.db"), "");
  const src = join(root, "navigator.db");
  writeFileSync(src, "db");

  const dest = backupDb(src, "navigator", root);

  const navigator = readdirSync(dir).filter((f) => f.startsWith("navigator-"));
  expect(navigator.length).toBe(MAX_BACKUPS);
  expect(navigator).toContain(dest.split(/[\\/]/).pop());
  expect(navigator).not.toContain("navigator-old-00.db");
  expect(readdirSync(dir)).toContain("portfolio-keep.db");
});
