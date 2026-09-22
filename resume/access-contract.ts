// The shared "never names a portfolio base table directly" gate (wayfinder
// issue #11): check.ts, render.ts, report.ts and build-log.ts may only query
// builder_* views on portfolioDb. Table names come from schema.ts's own
// BASE_TABLES (derived from its CREATE TABLE statements), not a hand-copied
// list per test file -- four such copies had already drifted from each
// other (scripts/portfolio/apply.ts's KNOWN_TABLES was missing row_history)
// before this module replaced them.
import { expect } from "bun:test";
import { readFileSync } from "node:fs";
import { BASE_TABLES } from "../scripts/portfolio/schema";

export function assertNoBaseTableAccess(sourceFilePath: string): void {
  const source = readFileSync(sourceFilePath, "utf8");
  for (const table of BASE_TABLES) {
    const re = new RegExp(`(FROM|JOIN)\\s+${table}\\b`, "i");
    expect(re.test(source)).toBe(false);
  }
}
