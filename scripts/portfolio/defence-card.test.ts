// Defence cards (#1185): born unconfirmed, confirmed only by a Read-back over confirmed
// Facts, an edit (or a change of linked Fact) takes the confirmation away, and the card
// rides the Read-back page and apply-readback like any other confirmable row.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "./schema";
import { applyReadback } from "./apply-readback";
import { pendingDrafts, pendingSummary } from "./pending";
import { readbackCards, renderReadbackPage } from "./readback-page";

function seeded(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('job','Other','X')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words'), (2, 'other words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-12-19T00:00:00Z')");
  db.exec("INSERT INTO fact (statement) VALUES ('Deduplicated deals'), ('Reported stage conversion'), ('Other job fact')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1, 1, 'q'), (2, 1, 'q'), (3, 2, 'q')");
  db.exec("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id IN (1, 3)");
  db.exec(`INSERT INTO defence_card (claim, say, do_not_say, probe, probe_answer, level)
           VALUES ('Forecast-ready pipeline data', 'I deduplicated the deals.', 'forecasting', 'What did you forecast?', 'Nothing.', 2)`);
  db.exec("INSERT INTO defence_card_fact VALUES (1, 1)");
  return db;
}
const fails = (fn: () => void) => { try { fn(); return false; } catch { return true; } };
const status = (db: Database) => (db.query("SELECT status FROM defence_card WHERE id = 1").get() as any).status;

test("a card is born unconfirmed and confirms only with a confirmed Read-back and confirmed Facts", () => {
  const db = seeded();
  expect(fails(() => db.exec(`INSERT INTO defence_card (claim, say, do_not_say, probe, probe_answer, level, status) VALUES ('c', 's', 'd', 'p', 'a', 2, 'confirmed')`))).toBe(true);
  expect(fails(() => db.exec("INSERT INTO defence_card (claim, say, do_not_say, probe, probe_answer, level) VALUES ('c', 's', 'd', 'p', 'a', 4)"))).toBe(true);
  expect(fails(() => db.exec("UPDATE defence_card SET status = 'confirmed' WHERE id = 1"))).toBe(true); // no Read-back
  db.exec("INSERT INTO defence_card_fact VALUES (1, 2)"); // an unconfirmed Fact
  expect(fails(() => db.exec("UPDATE defence_card SET status = 'confirmed', readback_id = 1 WHERE id = 1"))).toBe(true);
  db.exec("DELETE FROM defence_card_fact WHERE fact_id = 2");
  db.exec("UPDATE defence_card SET status = 'confirmed', readback_id = 1 WHERE id = 1");
  expect(status(db)).toBe("confirmed");
  expect(db.query("SELECT claim FROM builder_defence_card").all()).toEqual([{ claim: "Forecast-ready pipeline data" }]);
});

test("a card with no Fact cannot confirm", () => {
  const db = seeded();
  db.exec("DELETE FROM defence_card_fact");
  expect(fails(() => db.exec("UPDATE defence_card SET status = 'confirmed', readback_id = 1 WHERE id = 1"))).toBe(true);
});

test("editing a confirmed card, or adding or removing a Fact link, takes the confirmation away", () => {
  const db = seeded();
  const confirm = () => db.exec("UPDATE defence_card SET status = 'confirmed', readback_id = 1 WHERE id = 1");
  confirm();
  db.exec("UPDATE defence_card SET say = 'I removed duplicate deals.' WHERE id = 1");
  expect(status(db)).toBe("unconfirmed");
  confirm();
  db.exec("INSERT INTO defence_card_fact VALUES (1, 3)");
  expect(status(db)).toBe("unconfirmed");
  confirm();
  db.exec("DELETE FROM defence_card_fact WHERE fact_id = 3");
  expect(status(db)).toBe("unconfirmed");
  confirm();
  confirm(); // confirming again, nothing edited, stays confirmed
  expect(status(db)).toBe("confirmed");
});

test("fact_dependents lists the card a Fact backs", () => {
  expect(seeded().query("SELECT dependent_table, dependent_id FROM fact_dependents WHERE fact_id = 1 AND dependent_table = 'defence_card_fact'").all())
    .toEqual([{ dependent_table: "defence_card_fact", dependent_id: 1 }]);
});

test("pending lists the card under the Experience of its Facts, blocked while a Fact is unconfirmed", () => {
  const db = seeded();
  expect(pendingDrafts(db, 1).defenceCards.map((d) => [d.claim, d.blockers])).toEqual([["Forecast-ready pipeline data", []]]);
  expect(pendingDrafts(db, 2).defenceCards).toEqual([]);
  db.exec("INSERT INTO defence_card_fact VALUES (1, 2)");
  expect(pendingDrafts(db, 1).defenceCards[0].blockers).toEqual(["fact"]);
  expect(pendingSummary(db).find((s) => s.experience_id === 1)!.total).toBeGreaterThanOrEqual(2);
});

test("the Read-back page shows a Defence cards tab, and apply-readback fixes then confirms the card", () => {
  const db = seeded();
  const cards = readbackCards(db, 1).filter((c) => c.kind === "defenceCards");
  expect(cards.length).toBe(1);
  expect(cards[0].detail.join("\n")).toContain("do not say: forecasting");
  expect(renderReadbackPage("Elocity", "MT", cards, 1)).toContain("Defence cards (1)");
  applyReadback(db, {
    experience_id: 1,
    reply: "1 fix: say it plainer\n1 confirm",
    set: [{ table: "defence_card", id: 1, fields: { say: "I removed duplicate deals." } }],
    confirm: [{ table: "defence_card", id: 1 }],
  });
  expect(db.query("SELECT status, say FROM defence_card WHERE id = 1").get()).toEqual({ status: "confirmed", say: "I removed duplicate deals." });
  // a later edit through apply-readback unconfirms until its own confirm
  applyReadback(db, { experience_id: 1, reply: "fix only", set: [{ table: "defence_card", id: 1, fields: { probe_answer: "Nothing; data only." } }] });
  expect(status(db)).toBe("unconfirmed");
});
