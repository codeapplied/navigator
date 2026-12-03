// Tests for scripts/portfolio/influences.ts: the "who shaped me" listing (#1104).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema } from "./schema";
import { influences, renderInfluences } from "./influences";

function seeded(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Acme','Analyst')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'w')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-12-03T00:00:00Z')");
  db.exec("INSERT INTO party (kind, name) VALUES ('person', 'April Dunford'), ('person', 'Nobody Agreed')");
  db.exec("INSERT INTO artifact (kind, title, location) VALUES ('video', 'Positioning episode', 'https://example.com/ep1'), ('article', 'Pricing post', 'https://example.com/p')");
  const q = (stmt: string, party: number, art: number, endorsement: string | null, confirmed: boolean) => {
    db.query("INSERT INTO viewpoint (statement, stance, speaker_party_id, source_artifact_id, status, readback_id, endorsement) VALUES (?, 'quoting', ?, ?, ?, ?, ?)")
      .run(stmt, party, art, confirmed ? "confirmed" : "unconfirmed", confirmed ? 1 : null, endorsement);
  };
  q("Positioning comes first", 1, 1, "agree", true);
  q("Category sets the price", 1, 2, "partly", true);
  q("Reject this one", 1, 1, "reject", true);
  q("Not yet read back", 1, 1, null, false);
  q("Curious only", 2, 1, "curious", true);
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote, locator) VALUES (1, 1, 'positioning comes first', '00:41:12')");
  return db;
}

test("lists each speaker whose confirmed claims were agreed or partly agreed, by source, with locators; nothing else", () => {
  const r = influences(seeded());
  expect(r.length).toBe(1);
  expect(r[0].speaker).toBe("April Dunford");
  expect(r[0].sources.map((s) => s.source)).toEqual(["Positioning episode", "Pricing post"]);
  expect(r[0].sources[0].claims).toEqual([{ statement: "Positioning comes first", endorsement: "agree", locators: ["00:41:12"] }]);
  expect(r[0].sources[1].claims).toEqual([{ statement: "Category sets the price", endorsement: "partly", locators: [] }]);
});

test("an empty database lists nothing and renders a plain line", () => {
  const db = new Database(":memory:");
  createSchema(db);
  expect(influences(db)).toEqual([]);
  expect(renderInfluences([])).toBe("No endorsed quoted claims yet.");
});

test("renders one block per speaker", () => {
  const text = renderInfluences(influences(seeded()));
  expect(text).toContain("April Dunford (2 claims)");
  expect(text).toContain("Positioning episode");
  expect(text).toContain("[agree] Positioning comes first (00:41:12)");
});
