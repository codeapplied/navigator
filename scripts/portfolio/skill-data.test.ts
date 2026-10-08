import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { join } from "node:path";

const DB_PATH = join(import.meta.dir, "..", "..", "portfolio", "portfolio.db");

function normalize(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

test("portfolio skills have no orphan rows or normalized duplicates", () => {
  const db = new Database(DB_PATH, { readonly: true });
  try {
    const rows = db.query("SELECT id, name FROM skill").all() as { id: number; name: string }[];
    const orphans = db
      .query("SELECT id FROM skill s WHERE NOT EXISTS (SELECT 1 FROM skill_fact sf WHERE sf.skill_id = s.id)")
      .all() as { id: number }[];

    expect(orphans).toEqual([]);

    const seen = new Map<string, number>();
    const duplicates: { id: number; name: string }[] = [];
    for (const row of rows) {
      const key = normalize(row.name);
      const firstId = seen.get(key);
      if (firstId === undefined) {
        seen.set(key, row.id);
        continue;
      }
      duplicates.push(row);
    }
    expect(duplicates).toEqual([]);
  } finally {
    db.close();
  }
});
