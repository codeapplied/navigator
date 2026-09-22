// Tests for the report seam (issue #29): the non-blocking sections layered
// on top of #28's check() -- term-reuse, requirement mapping, snapshot
// caveats, third-party names, and the Self-assessment section. None of this
// ever blocks a render; check.test.ts covers the blocking rules separately.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { buildReportedSections } from "./report";
import type { Selection } from "./selection";

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Test Co','Tester','2026-01')");
  return db;
}

function addFact(db: Database, statement: string, ownership = "solo", numbers: { label: string; value: number; precision?: string; as_of?: string }[] = []): number {
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (1, ?) RETURNING id").get(statement) as any).id;
  const readbackId = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
  const factId = (
    db.query("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES (?, ?, '2026-01', 'approx') RETURNING id").get(statement, ownership) as any
  ).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?,?,?)").run(factId, chunkId, statement);
  for (const n of numbers) {
    db.query("INSERT INTO fact_number (fact_id, label, value, precision, as_of) VALUES (?,?,?,?,?)").run(
      factId, n.label, n.value, n.precision ?? "exact", n.as_of ?? null
    );
  }
  db.query("UPDATE fact SET status='confirmed', readback_id=? WHERE id=?").run(readbackId, factId);
  return factId;
}

function addAttribute(
  db: Database,
  kind: "capability" | "working_style" | "trait" | "weakness",
  statement: string,
  opts: { evidenceFactId?: number; limitOffer?: "none" | "accepted" | "declined" } = {}
): number {
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (1,'x') RETURNING id").get() as any).id;
  const rb = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
  const attrId = (
    db.query("INSERT INTO attribute (experience_id, kind, competency, statement, readback_id, limit_offer) VALUES (1,?,'ownership',?,?,?) RETURNING id").get(
      kind, statement, rb, opts.limitOffer ?? "none"
    ) as any
  ).id;
  if (opts.evidenceFactId != null) {
    db.query("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote, fact_id) VALUES (?,?,?,?)").run(attrId, chunkId, "evidence", opts.evidenceFactId);
    db.query("UPDATE attribute SET status='confirmed' WHERE id=?").run(attrId);
  } else if (kind === "weakness") {
    db.query("UPDATE attribute SET status='confirmed' WHERE id=?").run(attrId); // opinion-only: confirms with no evidence
  } else {
    // A Strength-side kind needs evidence to confirm at all (schema gate).
    // An "unevidenced Strength" is a real, later state: evidence existed at
    // confirm time and was since removed by an edit -- simulate that here.
    db.query("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote) VALUES (?,?,'throwaway')").run(attrId, chunkId);
    db.query("UPDATE attribute SET status='confirmed' WHERE id=?").run(attrId);
    db.query("DELETE FROM attribute_evidence WHERE attribute_id=?").run(attrId);
  }
  return attrId;
}

function sel(experiences: Selection["experiences"], extra: Partial<Selection> = {}): Selection {
  return { name: "test", target: "test role", instructions: "test", experiences, ...extra };
}

// ---------------- Term reuse ----------------

test("flags a seniority term reused from the Job's instructions with no support in the cited Fact", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran the pricing project end to end.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Led the senior pricing initiative.", facts: [factId] }] }], { instructions: "Looking for a senior candidate to own pricing." }),
    {}
  );
  expect(report.termReuse.some((f) => f.term === "senior")).toBe(true);
});

test("does not flag a reused term when the cited Fact's own statement supports it", () => {
  const db = freshDb();
  const factId = addFact(db, "Acted as the senior owner of the pricing project.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Served as senior owner of pricing.", facts: [factId] }] }], { instructions: "Looking for a senior candidate." }),
    {}
  );
  expect(report.termReuse.some((f) => f.term === "senior")).toBe(false);
});

test("does not flag a term the Job's instructions never mentioned", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran the pricing project.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Led the senior pricing initiative.", facts: [factId] }] }], { instructions: "Looking for a pricing analyst." }),
    {}
  );
  expect(report.termReuse.some((f) => f.term === "senior")).toBe(false);
});

// ---------------- Requirement mapping ----------------

test("maps a requirement with strong wording overlap as direct", () => {
  const db = freshDb();
  const factId = addFact(db, "Consolidated duplicate Pipedrive CRM records.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Consolidated duplicate CRM records in Pipedrive.", facts: [factId] }] }], { assessment: [{ attribute_id: 999, requirement: "consolidate duplicate CRM records", tie: "derived", reason: null, held_back: false }] }),
    {}
  );
  const entry = report.requirementMapping.find((r) => r.requirement === "consolidate duplicate CRM records");
  expect(entry?.mapping).toBe("direct");
});

test("maps a requirement with only one shared term as adjacent", () => {
  const db = freshDb();
  const factId = addFact(db, "Consolidated duplicate Pipedrive CRM records.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Consolidated duplicate CRM records in Pipedrive.", facts: [factId] }] }], { assessment: [{ attribute_id: 999, requirement: "own CRM security audits", tie: "derived", reason: null, held_back: false }] }),
    {}
  );
  const entry = report.requirementMapping.find((r) => r.requirement === "own CRM security audits");
  expect(entry?.mapping).toBe("adjacent");
});

test("maps a stated Gap as gap, with a knockout warning when it reads as a hard requirement", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a marketing campaign.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Ran a marketing campaign.", facts: [factId] }] }], { gaps: ["Must have 5+ years of enterprise SAP experience"] }),
    {}
  );
  const entry = report.requirementMapping.find((r) => r.requirement === "Must have 5+ years of enterprise SAP experience");
  expect(entry?.mapping).toBe("gap");
  expect(entry?.knockout).toBe(true);
});

test("does not warn knockout on a gap with no hard-requirement wording", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a marketing campaign.");
  const report = buildReportedSections(
    db,
    sel([{ id: 1, bullets: [{ text: "Ran a marketing campaign.", facts: [factId] }] }], { gaps: ["Experience with SAP is a nice bonus"] }),
    {}
  );
  const entry = report.requirementMapping.find((r) => r.requirement === "Experience with SAP is a nice bonus");
  expect(entry?.mapping).toBe("gap");
  expect(entry?.knockout).toBe(false);
});

// ---------------- Snapshot caveat ----------------

test("flags an exact number missing as_of as a soft caveat", () => {
  const db = freshDb();
  const factId = addFact(db, "Linked tenders to deals.", "solo", [{ label: "linked", value: 9 }]);
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Linked 9 tenders to deals.", facts: [factId] }] }]), {});
  expect(report.snapshotCaveats.some((c) => c.label === "linked")).toBe(true);
});

test("does not flag an exact number that carries an as_of date", () => {
  const db = freshDb();
  const factId = addFact(db, "Linked tenders to deals.", "solo", [{ label: "linked", value: 9, as_of: "2026-03-01" }]);
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Linked 9 tenders to deals.", facts: [factId] }] }]), {});
  expect(report.snapshotCaveats.some((c) => c.label === "linked")).toBe(false);
});

test("does not treat an approximate number as a snapshot caveat", () => {
  const db = freshDb();
  const factId = addFact(db, "Set meetings.", "solo", [{ label: "meetings", value: 22, precision: "approx" }]);
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Set roughly 22 meetings.", facts: [factId] }] }]), {});
  expect(report.snapshotCaveats.some((c) => c.label === "meetings")).toBe(false);
});

// ---------------- Third-party names ----------------

test("flags a third-party company name that isn't the job seeker's own employer", () => {
  const db = freshDb();
  const factId = addFact(db, "Consolidated duplicate Pipedrive records.");
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Consolidated duplicate Pipedrive records.", facts: [factId] }] }]), {});
  expect(report.thirdPartyNames.some((f) => f.name === "Pipedrive")).toBe(true);
});

test("does not flag the job seeker's own employer name", () => {
  const db = freshDb();
  const factId = addFact(db, "Shipped a feature at Test Co.");
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Shipped a feature at Test Co.", facts: [factId] }] }]), {});
  expect(report.thirdPartyNames.some((f) => f.name === "Test" || f.name === "Co")).toBe(false);
});

test("does not flag an ordinary sentence-initial capital in a bullet's second sentence", () => {
  const db = freshDb();
  const factId = addFact(db, "Shipped a project. Consolidated records into a new system.");
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Shipped a project. Consolidated records into a new system.", facts: [factId] }] }]), {});
  expect(report.thirdPartyNames.some((f) => f.name === "Consolidated")).toBe(false);
});

test("does not flag a name already barred by a pattern claim limit", () => {
  const db = freshDb();
  const factId = addFact(db, "Beat a rival on price.");
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (1,'x') RETURNING id").get() as any).id;
  const rb = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
  db.query("INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES (1,'Competitors','never name','RivalCorp','confirmed',?)").run(rb);
  const report = buildReportedSections(db, sel([{ id: 1, bullets: [{ text: "Beat RivalCorp on price.", facts: [factId] }] }]), {});
  expect(report.thirdPartyNames.some((f) => f.name === "RivalCorp")).toBe(false);
});

// ---------------- Self-assessment ----------------

test("an evidenced Strength linked to a requirement becomes an Opportunity", () => {
  const db = freshDb();
  const factId = addFact(db, "Owned the CRM cleanup end to end.");
  const attrId = addAttribute(db, "capability", "Takes ownership of a system end to end.", { evidenceFactId: factId });
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: attrId, requirement: "own CRM data hygiene", tie: "derived", reason: null, held_back: false }] }), {});
  expect(report.selfAssessment.opportunitiesAndThreats.some((l) => l.text.includes("Takes ownership"))).toBe(true);
  expect(report.selfAssessment.unevidencedStrengths).toEqual([]);
});

test("an unevidenced Strength is demoted regardless of the agent's tie, and never counted as an Opportunity", () => {
  const db = freshDb();
  const attrId = addAttribute(db, "capability", "Breaks down a wide brief into parts.");
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: attrId, requirement: "cross-functional ownership", tie: "derived", reason: null, held_back: false }] }), {});
  expect(report.selfAssessment.opportunitiesAndThreats).toEqual([]);
  expect(report.selfAssessment.unevidencedStrengths).toHaveLength(1);
  expect(report.selfAssessment.unevidencedStrengths[0].overridden).toBe(true);
});

test("an evidenced Weakness shows its Fact and offers a Claim limit only when none exists yet", () => {
  const db = freshDb();
  const factId = addFact(db, "Built a pricing model without a template.");
  const attrId = addAttribute(db, "weakness", "Less confident building a pricing model from scratch.", { evidenceFactId: factId, limitOffer: "none" });
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: attrId, requirement: "build a pricing model in Excel", tie: "derived", reason: null, held_back: false }] }), {});
  expect(report.selfAssessment.evidencedWeaknesses).toHaveLength(1);
  expect(report.selfAssessment.evidencedWeaknesses[0].text).toContain("Built a pricing model without a template");
  expect(report.selfAssessment.evidencedWeaknesses[0].prompt).toContain("Claim limit");
});

test("an evidenced Weakness with a declined limit-offer is not asked again", () => {
  const db = freshDb();
  const factId = addFact(db, "Built a pricing model without a template.");
  const attrId = addAttribute(db, "weakness", "Less confident with pricing models.", { evidenceFactId: factId, limitOffer: "declined" });
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: attrId, requirement: "build a pricing model", tie: "derived", reason: null, held_back: false }] }), {});
  expect(report.selfAssessment.evidencedWeaknesses[0].prompt).toContain("declined");
});

test("an opinion-only Weakness (no evidence) becomes an interview-prep note, not an evidenced Weakness", () => {
  const db = freshDb();
  const attrId = addAttribute(db, "weakness", "Has only worked with Pipedrive; other CRMs are unfamiliar.");
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: attrId, requirement: "multi-CRM experience", tie: "judgement", reason: "came up during capture", held_back: false }] }), {});
  expect(report.selfAssessment.opinionWeaknesses).toHaveLength(1);
  expect(report.selfAssessment.evidencedWeaknesses).toEqual([]);
});

test("a held-back Threat is reported as held back, not as a live Gap", () => {
  const db = freshDb();
  const attrId = addAttribute(db, "weakness", "Unfamiliar with Salesforce.");
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: attrId, requirement: "Salesforce administration", tie: "judgement", reason: "not evidenced", held_back: true }] }), {});
  expect(report.selfAssessment.opportunitiesAndThreats.some((l) => l.heldBack)).toBe(true);
});

test("closes with a count of confirmed attributes not tied to this Job", () => {
  const db = freshDb();
  const linkedId = addAttribute(db, "capability", "Linked capability.");
  addAttribute(db, "trait", "Unrelated trait.");
  addAttribute(db, "working_style", "Another unrelated one.");
  const report = buildReportedSections(db, sel([], { assessment: [{ attribute_id: linkedId, requirement: "some requirement", tie: "judgement", reason: "r", held_back: false }] }), {});
  expect(report.selfAssessment.irrelevantCount).toBe(2);
});

// ---------------- Access contract (wayfinder issue #11) ----------------

test("report.ts never names a base table directly -- only builder_* views", () => {
  const source = readFileSync(join(import.meta.dir, "report.ts"), "utf8");
  const baseTables = [
    "experience", "chunk", "readback", "fact", "fact_source", "fact_number",
    "context", "context_source", "context_fact", "competency", "attribute",
    "attribute_evidence", "claim_limit", "claim_limit_fact", "claim_limit_source",
    "skill", "skill_fact", "framing", "framing_fact", "open_question", "row_history",
  ];
  for (const table of baseTables) {
    const re = new RegExp(`(FROM|JOIN)\\s+${table}\\b`, "i");
    expect(re.test(source)).toBe(false);
  }
});
