// Tests for scripts/documents/page-parts.ts: the Fact views a review page shows.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "../portfolio/schema";
import { actPanel, loadFactViews } from "./page-parts";

test("a Fact's Claim limits include those tied to its Experience, not only those on the Fact", () => {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision, status, readback_id) VALUES ('Built a deck.', 'solo', 'within_experience', 'confirmed', 1)");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1, 1, 'Built a deck.')");
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, status, readback_id) VALUES
    (1, 'Deck', 'that the job seeker wrote it', 'confirmed', 1)`);
  const nav = new Database(":memory:");
  nav.exec("CREATE TABLE sent_document (id INTEGER, created_at TEXT, content TEXT, kind TEXT)");
  const views = loadFactViews(db, nav, { usedFacts: new Set(), needsOf: new Map() });
  expect(views[1].limits.map((l) => l.subject)).toEqual(["Deck"]);
});

test("the act panel has no Kind or Reach menu: one note box and a reach chip starting at Claude picks (#1010 D10)", () => {
  const html = actPanel("bullet-1-0", "Elocity bullet 1", "Experience");
  expect(html).not.toContain("<select");
  expect(html).toContain("<textarea");
  expect(html).toContain('data-reach="Claude picks"');
  expect(html).toContain("every Resume (a rule)");
});
