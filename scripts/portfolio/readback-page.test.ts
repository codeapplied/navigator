// Tests for scripts/portfolio/readback-page.ts: the Read-back page (#236).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "./schema";
import { applyReadback } from "./apply-readback";
import { pendingDrafts } from "./pending";
import { readbackCards, readbackCardsFor, renderReadbackPage, replyOf, type Answer } from "./readback-page";

// One Experience with a pending item of every kind, made-up words.
function seeded(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Acme <Co>','Analyst'), ('job','Other','X')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'I ran the weekly report'), (2, 'other words')");
  db.exec("INSERT INTO fact (statement) VALUES ('Ran the weekly report'), ('Cut cost by 10%'), ('Other experience fact')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1, 1, 'I ran the weekly report'), (2, 1, 'costs fell'), (3, 2, 'other')");
  db.exec("UPDATE fact SET ownership = 'solo', happened_precision = 'within_experience' WHERE id = 2");
  db.exec("INSERT INTO context (experience_id, section, body, happened_precision) VALUES (1, 'learned', 'Reports need an owner', 'within_experience')");
  db.exec("INSERT INTO artifact (experience_id, kind, title, location, public, own_work) VALUES (1, 'repo', 'report repo', 'https://github.com/x/r', 1, 1)");
  db.exec("INSERT INTO party (kind, name) VALUES ('person', 'Asha')");
  db.exec("INSERT INTO experience_party (experience_id, party_id, role) VALUES (1, 1, 'manager')");
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say) VALUES (1, 'report impact', 'saved the firm')");
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1, 'weakness', 'initiative', 'waits to be asked')");
  db.exec("INSERT INTO viewpoint (statement, experience_id) VALUES ('Reports beat meetings', 1)");
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote) VALUES (1, 1, 'reports beat meetings')");
  db.exec("INSERT INTO goal (kind, statement, experience_id) VALUES ('learn', 'Learn SQL', 1)");
  db.exec("INSERT INTO goal_source (goal_id, chunk_id, quote) VALUES (1, 1, 'want SQL')");
  db.exec("INSERT INTO open_question (chunk_id, about, question) VALUES (1, 'fact 1', 'which month?')");
  return db;
}

test("one numbered card per pending item of every kind, open questions last", () => {
  const cards = readbackCards(seeded(), 1);
  expect(cards.map((c) => c.kind)).toEqual(["facts", "facts", "context", "artifacts", "parties", "claimLimits", "attributes", "viewpoints", "goals", "questions"]);
  expect(cards.map((c) => c.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  const p = pendingDrafts(seeded(), 1);
  expect(cards.length).toBe(Object.entries(p).filter(([k]) => k !== "parked").reduce((s, [, v]) => s + v.length, 0));
});

test("a page over several Experiences numbers its cards on through, questions last", () => {
  const db = seeded();
  db.exec("INSERT INTO open_question (chunk_id, about, question) VALUES (2, 'fact 3', 'which year?')");
  const cards = readbackCardsFor(db, [1, 2]);
  expect(cards.map((c) => c.n)).toEqual(cards.map((_, i) => i + 1));
  expect(cards.filter((c) => c.kind === "facts").map((c) => c.id)).toEqual([1, 2, 3]);
  expect(cards.slice(-2).map((c) => c.kind)).toEqual(["questions", "questions"]);
  const html = renderReadbackPage("A + B", null, cards, "1,2");
  expect(html).toContain('const EXPERIENCE = "1,2";');
});

test("a card carries its source words, and a blocked one its blockers", () => {
  const cards = readbackCards(seeded(), 1);
  expect(cards[0].source).toEqual(["I ran the weekly report"]);
  expect(cards[0].blockers).toEqual([]);
  expect(cards[1].blockers).toEqual([]);
  expect(cards[7].source).toEqual(["reports beat meetings"]);
});

test("the page has a tab per kind with its count, a Send tab, and escapes the data", () => {
  const html = renderReadbackPage("Acme <Co>", "Analyst", readbackCards(seeded(), 1), 1);
  for (const t of ["Facts (2)", "Context (1)", "Artifacts (1)", "People &amp; parties (1)", "Claim limits (1)", "Attributes (1)", "Viewpoints (1)", "Goals (1)", "Open questions (1)", "Send"]) {
    expect(html).toContain(`>${t}</button>`);
  }
  expect(html).toContain("Acme &lt;Co&gt;");
  expect(html).toContain('data-theme="emerald"');
});

test("a blocked card shows its question and no Confirm; a clear card offers all three", () => {
  const db = seeded();
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1, 'trait', 'initiative', 'starts things')"); // no evidence: still blocks, as card 8
  const html = renderReadbackPage("A", null, readbackCards(db, 1), 1);
  const card = (n: number) => html.split('<div class="card card-border bg-base-100 rb"').find((s) => s.startsWith(` data-n="${n}"`))!;
  expect(card(1)).not.toContain("Needs an answer first"); // an unknown owner or date blocks no Fact (#1116)
  expect(card(1)).toContain('value="confirm"');
  expect(card(8)).toContain("Needs an answer first"); // an attribute with no evidence still does
  expect(card(8)).not.toContain('value="confirm"');
  expect(card(2)).toContain('value="confirm"');
  expect(card(2)).toContain('value="drop"');
  expect(card(11)).not.toContain('type="radio"');
});

test("Send returns every answer as one tracked-batch prompt", () => {
  const html = renderReadbackPage("A", null, readbackCards(seeded(), 1), 1);
  expect(html).toContain("tag: 'tracked-batch'");
  expect(html).toContain("data: { experience_id: EXPERIENCE, items, thought }");
});

test("no id appears twice, so the Send listener lands on the button, not its tab", () => {
  const html = renderReadbackPage("A", null, readbackCards(seeded(), 1), 1);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  expect(ids.length).toBeGreaterThan(0);
  expect(new Set(ids).size).toBe(ids.length);
  expect(html).toContain("getElementById('send-btn')");
});

test("the saved reply holds only the picks and typed words, keyed by card number", () => {
  const answers: Answer[] = [
    { n: 5, action: "drop" },
    { n: 1, action: "fix", text: "I led it, March 2025" },
    { n: 10, action: "answer", text: "March" },
  ];
  expect(replyOf(answers, " one more thing ")).toBe("1 fix: I led it, March 2025\n5 drop\n10 answer: March\nthought: one more thing");
  expect(replyOf([])).toBe("");
});

// The loop: page cards -> Send payload -> Claude's plan -> applied to a copy of the database.
test("a full page's Send applies every card's answer on a database copy", () => {
  const db = seeded();
  const cards = readbackCards(db, 1);
  const answers: Answer[] = [
    { n: 1, action: "fix", text: "I led the weekly report, March 2025" }, // blocked: the fix answers ownership and date
    { n: 2, action: "confirm" },
    { n: 3, action: "confirm" },
    { n: 4, action: "confirm" },
    { n: 5, action: "drop" },
    { n: 6, action: "confirm" },
    { n: 7, action: "confirm" },
    { n: 8, action: "fix", text: "Written reports beat status meetings" },
    { n: 9, action: "drop" },
    { n: 10, action: "answer", text: "March 2025" },
  ];
  expect(answers.length).toBe(cards.length);
  const at = (n: number) => cards.find((c) => c.n === n)!;
  const by = (a: string) => answers.filter((x) => x.action === a).map((x) => at(x.n));

  db.transaction(() => {
    // Drops first, dependents before the row (a party link has none; a goal has its source).
    for (const c of by("drop")) {
      if (c.table === "goal") db.query("DELETE FROM goal_source WHERE goal_id = ?").run(c.id);
      db.query(`DELETE FROM ${c.table} WHERE id = ?`).run(c.id);
    }
    const { chunk } = applyReadback(db, {
      experience_id: 1,
      reply: replyOf(answers),
      set: [
        { table: "fact", id: at(1).id, fields: { statement: "Led the weekly report", ownership: "led", happened_on: "2025-03", happened_precision: "approx" } },
        { table: "viewpoint", id: at(8).id, fields: { statement: "Written reports beat status meetings" } },
      ],
      answers: [{ question: at(10).id, answer: "March 2025" }],
      confirm: [...by("confirm"), at(1), at(8)].filter((c) => c.kind !== "questions").map((c) => ({ table: c.table, id: c.id })),
    });
    expect(chunk).toBeGreaterThan(0);
  })();

  // every drafted card of Experience 1 is settled; only the other Experience's Fact remains
  const left = pendingDrafts(db, 1);
  expect(Object.entries(left).filter(([k]) => k !== "parked").every(([, v]) => v.length === 0)).toBe(true);
  expect(db.query("SELECT COUNT(*) AS n FROM fact WHERE status = 'unconfirmed'").get()).toEqual({ n: 1 });
  expect(db.query("SELECT user_reply FROM readback").get()).toEqual({ user_reply: replyOf(answers) });
  expect(db.query("SELECT 1 FROM experience_party").get()).toBeNull();
});

test("an untouched card carries forward unconfirmed", () => {
  const db = seeded();
  applyReadback(db, { experience_id: 1, reply: replyOf([{ n: 2, action: "confirm" }]), confirm: [{ table: "fact", id: 2 }] });
  expect(readbackCards(db, 1).some((c) => c.table === "fact" && c.id === 1)).toBe(true);
  expect(readbackCards(db, 1).some((c) => c.table === "fact" && c.id === 2)).toBe(false);
});

test("the page carries the This annoys me button", () => {
  expect(renderReadbackPage("Acme", "Analyst", readbackCards(seeded(), 1), 1)).toContain("annoys-btn");
});

// #1104: a viewpoint card asks endorsement beside Confirm, Fix and Drop, and why they liked it.
test("a viewpoint card offers an endorsement pick and a why line; no other card does", () => {
  const html = renderReadbackPage("A", null, readbackCards(seeded(), 1), 1);
  const card = (n: number) => html.split('<div class="card card-border bg-base-100 rb"').find((s) => s.startsWith(` data-n="${n}"`))!;
  for (const v of ["agree", "partly", "curious", "reject"]) expect(card(8)).toContain(`name="e-8" value="${v}"`);
  expect(card(8)).toContain("Why you liked it");
  expect(card(2)).not.toContain('name="e-2"');
  expect(card(8)).toContain('value="confirm"');
});

test("Send carries each viewpoint's endorsement and why; one without a confirm or fix is refused on the page", () => {
  const html = renderReadbackPage("A", null, readbackCards(seeded(), 1), 1);
  expect(html).toContain("endorsement");
  expect(html).toContain("why");
  expect(html).toContain("Pick Confirm or Fix on card");
});

test("the saved reply keeps a card's endorsement and why in the job seeker's own words", () => {
  const answers: Answer[] = [
    { n: 8, action: "confirm", endorsement: "agree", why: "it matches what I saw at Acme" },
    { n: 2, action: "confirm" },
  ];
  expect(replyOf(answers)).toBe("2 confirm\n8 confirm\n8 endorse agree\n8 why: it matches what I saw at Acme");
});

test("applyReadback sets endorsement after the confirm, saves the why as a cited own_words source, and refuses agree on an unconfirmed row", () => {
  const db = seeded();
  const reply = replyOf([{ n: 8, action: "confirm", endorsement: "agree", why: "it matches what I saw" }]);
  const { chunk } = applyReadback(db, { experience_id: 1, reply, confirm: [{ table: "viewpoint", id: 1 }], endorse: [{ id: 1, endorsement: "agree", why: "it matches what I saw" }] });
  expect(db.query("SELECT endorsement, status FROM viewpoint WHERE id=1").get()).toEqual({ endorsement: "agree", status: "confirmed" });
  expect(db.query("SELECT chunk_id, quote FROM viewpoint_source WHERE viewpoint_id=1 ORDER BY id DESC").get()).toEqual({ chunk_id: chunk, quote: "it matches what I saw" });
  expect(db.query("SELECT provenance FROM chunk WHERE id=?").get(chunk)).toEqual({ provenance: "own_words" });

  const db2 = seeded();
  expect(() => applyReadback(db2, { experience_id: 1, reply: "x", endorse: [{ id: 1, endorsement: "agree" }] })).toThrow("endorsement needs a confirmed read-back");
  expect(() => applyReadback(seeded(), { experience_id: 1, reply: "x", endorse: [{ id: 99, endorsement: "reject" }] })).toThrow("viewpoint 99 matches no row");
});
