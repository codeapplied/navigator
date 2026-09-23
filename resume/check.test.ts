// Tests for the check seam (issue #28). Each blocking rule gets its own
// deliberately-bad selection, per the acceptance criteria; fixtures follow
// the pattern validated by prototypes/resume-render/PROTOTYPE-build.ts
// (8/8 planted overclaims caught) and prototypes/context-capture's framing
// tests (26/26), ported onto the real schema instead of the scratch DB.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { check } from "./check";
import { assertNoBaseTableAccess } from "./access-contract";
import type { Selection } from "./selection";

const PROFILE = { full_name: "Test Person" };

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Test Co','Tester','2026-01')");
  return db;
}

interface NumberSpec {
  label: string;
  value: number;
  precision?: "exact" | "approx" | "at_least" | "at_most";
  basis?: "documented" | "recalled";
}

// Adds one confirmed Fact (chunk -> readback -> fact -> fact_source, then
// confirmed), with any fact_number rows given. Mirrors the shape
// scripts/portfolio/apply.ts produces, minus the op/ref machinery.
function addFact(db: Database, statement: string, ownership: string, numbers: NumberSpec[] = []): number {
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (1, ?) RETURNING id").get(statement) as any).id;
  const readbackId = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
  const factId = (
    db.query("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES (?, ?, '2026-01', 'approx') RETURNING id").get(statement, ownership) as any
  ).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?,?,?)").run(factId, chunkId, statement);
  for (const n of numbers) {
    db.query("INSERT INTO fact_number (fact_id, label, value, precision, basis) VALUES (?,?,?,?,?)").run(
      factId, n.label, n.value, n.precision ?? "exact", n.basis ?? null
    );
  }
  db.query("UPDATE fact SET status='confirmed', readback_id=? WHERE id=?").run(readbackId, factId);
  return factId;
}

// Adds a confirmed Claim limit guarding the given Facts.
function addClaimLimit(db: Database, subject: string, mustNotSay: string, factIds: number[], pattern: string | null = null): number {
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (1,'limit') RETURNING id").get() as any).id;
  const rb = (db.query("INSERT INTO readback (chunk_id, confirmed_at) VALUES (?, '2026-09-20T00:00:00Z') RETURNING id").get(chunkId) as any).id;
  const limitId = (
    db.query("INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES (1,?,?,?,'confirmed',?) RETURNING id").get(
      subject, mustNotSay, pattern, rb
    ) as any
  ).id;
  for (const factId of factIds) db.query("INSERT INTO claim_limit_fact (claim_limit_id, fact_id) VALUES (?,?)").run(limitId, factId);
  return limitId;
}

function sel(experiences: Selection["experiences"], extra: Partial<Selection> = {}): Selection {
  return { name: "test", target: "test role", instructions: "test", experiences, ...extra };
}

// ---------------- Fact existence / confirmation ----------------

test("blocks a bullet citing a Fact id that does not exist", () => {
  const db = freshDb();
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [999] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("999"))).toBe(true);
});

test("blocks a bullet citing an unconfirmed Fact", () => {
  const db = freshDb();
  const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text) VALUES (1,'x') RETURNING id").get() as any).id;
  const factId = (db.query("INSERT INTO fact (statement) VALUES ('unconfirmed thing') RETURNING id").get() as any).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?,?,?)").run(factId, chunkId, "x");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes(`${factId}`))).toBe(true);
});

test("blocks a bullet with no Facts linked", () => {
  const db = freshDb();
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("no Facts linked"))).toBe(true);
});

test("a confirmed, cited Fact with a plain bullet passes", () => {
  const db = freshDb();
  const factId = addFact(db, "Built a thing.", "solo");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Built a thing.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

// ---------------- Experience existence / single Education slot (issue #30) ----------------

test("blocks a selection citing an experience id that doesn't exist", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a thing.", "solo");
  const report = check(db, sel([{ id: 999, bullets: [{ text: "Did a thing.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("experience 999") && f.includes("does not exist"))).toBe(true);
});

test("blocks a selection citing more than one education experience", () => {
  const db = freshDb();
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('education','School A','Degree A','2018')");
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('education','School B','Degree B','2020')");
  const f1 = addFact(db, "Studied at School A.", "solo");
  const f2 = addFact(db, "Studied at School B.", "solo");
  const report = check(
    db,
    sel([
      { id: 2, bullets: [{ text: "Studied at School A.", facts: [f1] }] },
      { id: 3, bullets: [{ text: "Studied at School B.", facts: [f2] }] },
    ]),
    PROFILE
  );
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("education"))).toBe(true);
});

// ---------------- Number resolution ----------------

test("blocks a number in no cited Fact", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a survey.", "solo", [{ label: "respondents", value: 200 }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Ran a survey of 481 people.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("481"))).toBe(true);
});

test("allows a number that matches a linked fact_number value", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a survey.", "solo", [{ label: "respondents", value: 481 }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Ran a survey of 481 people.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("allows a number that appears in the cited Fact's own statement text", () => {
  const db = freshDb();
  const factId = addFact(db, "Consolidated 1,500 duplicate organizations.", "solo");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Eliminated 1,500 duplicate organizations.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("blocks an approximate number written without a hedge", () => {
  const db = freshDb();
  const factId = addFact(db, "Set meetings.", "solo", [{ label: "meetings", value: 22, precision: "approx" }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Set 22 meetings.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("approximate"))).toBe(true);
});

test("allows an approximate number written with a hedge", () => {
  const db = freshDb();
  const factId = addFact(db, "Set meetings.", "solo", [{ label: "meetings", value: 22, precision: "approx" }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Set roughly 22 meetings.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("blocks an at_least number written without a floor marker", () => {
  const db = freshDb();
  const factId = addFact(db, "Handed orders.", "solo", [{ label: "orders", value: 2, precision: "at_least" }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Closed 2 orders.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("floor"))).toBe(true);
});

test("allows an at_least number written with a + marker", () => {
  const db = freshDb();
  const factId = addFact(db, "Handed orders.", "solo", [{ label: "orders", value: 2, precision: "at_least" }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Closed 2+ orders.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("blocks a recalled number that doesn't say it's recalled", () => {
  const db = freshDb();
  const factId = addFact(db, "Contacted prospects.", "solo", [{ label: "prospects", value: 150, basis: "recalled" }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Contacted 150 prospects.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("recalled"))).toBe(true);
});

test("allows a recalled number that says so", () => {
  const db = freshDb();
  const factId = addFact(db, "Contacted prospects.", "solo", [{ label: "prospects", value: 150, basis: "recalled" }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Contacted 150 prospects (from memory).", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

// ---------------- Verb ceiling ----------------

test("blocks a high verb on a collaborated Fact", () => {
  const db = freshDb();
  const factId = addFact(db, "Worked with the team on pitches.", "collaborated");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Led cold pitches to prospects.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("collaborated"))).toBe(true);
});

test("allows a modest verb on a collaborated Fact", () => {
  const db = freshDb();
  const factId = addFact(db, "Worked with the team on pitches.", "collaborated");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Contributed to cold pitches to prospects.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("allows a high verb when the Fact's ownership supports it", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran the pitches solo.", "solo");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Led cold pitches to prospects.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

// ---------------- Claim limits ----------------

test("blocks a pattern-matched claim limit (competitor name) even when the bullet cites no guarded Fact", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a marketplace pricing project.", "solo");
  addClaimLimit(db, "Competitor names", "never name a competitor", [], "RivalCorp");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Beat RivalCorp on price.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("Competitor names"))).toBe(true);
});

test("allows a bullet that doesn't trip any pattern claim limit", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a marketplace pricing project.", "solo");
  addClaimLimit(db, "Competitor names", "never name a competitor", [], "RivalCorp");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Set live prices from a cost model.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("blocks a cited Fact guarded by a prose-only claim limit with no acknowledging flag", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran the tender system.", "solo");
  addClaimLimit(db, "Impact of the tender system", "no time-saved figure", [factId]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Ran the tender system.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("prose claim limit"))).toBe(true);
});

test("allows a cited Fact guarded by a prose-only claim limit once a flag acknowledges it", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran the tender system.", "solo");
  const limitId = addClaimLimit(db, "Impact of the tender system", "no time-saved figure", [factId]);
  const report = check(
    db,
    sel([{ id: 1, bullets: [{ text: "Ran the tender system.", facts: [factId] }] }], { flags: [`checked claim limit #${limitId} (Impact of the tender system): no time-saved figure claimed`] }),
    PROFILE
  );
  expect(report.blocked).toBe(false);
});

// ---------------- Derived figure ----------------

test("allows a percentage that correctly recomputes (floored) from cited fact_numbers", () => {
  const db = freshDb();
  const factId = addFact(db, "Converted tenders to deals.", "solo", [
    { label: "linked", value: 9 },
    { label: "tracked", value: 22 },
  ]);
  // 9/22 = 40.9%, floors to 40
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Linked 9 of 22 tracked tenders to a deal (about 40%).", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("blocks a percentage that does not recompute from cited fact_numbers", () => {
  const db = freshDb();
  const factId = addFact(db, "Converted tenders to deals.", "solo", [
    { label: "linked", value: 9 },
    { label: "tracked", value: 22 },
  ]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Linked 9 of 22 tracked tenders to a deal (77% conversion).", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("77"))).toBe(true);
});

test("blocks a correctly-computed percentage missing its 'about' when an input is approximate", () => {
  const db = freshDb();
  const factId = addFact(db, "Converted tenders to deals.", "solo", [
    { label: "linked", value: 9, precision: "approx" },
    { label: "tracked", value: 22 },
  ]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Linked 9 of 22 tracked tenders to a deal (40% conversion).", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
});

test("allows a correctly-computed percentage even where floating point rounds down through zero (29/100)", () => {
  const db = freshDb();
  // (29/100)*100 === 28.999999999999996 in JS float math -- a naive floor
  // would wrongly reject this truthful, exact percentage.
  const factId = addFact(db, "Converted leads.", "solo", [
    { label: "converted", value: 29 },
    { label: "leads", value: 100 },
  ]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Converted 29 of 100 leads (29%).", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("does not crash on an invalid claim-limit regex pattern, and reports it as a failure instead", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a thing.", "solo");
  addClaimLimit(db, "Broken pattern", "n/a", [], "(unclosed");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("invalid pattern"))).toBe(true);
});

test("does not treat an empty claim-limit subject as always-acknowledged", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a sensitive thing.", "solo");
  addClaimLimit(db, "", "must not say X", [factId]);
  const report = check(
    db,
    sel([{ id: 1, bullets: [{ text: "Did a sensitive thing.", facts: [factId] }] }], { flags: ["totally unrelated flag about something else"] }),
    PROFILE
  );
  expect(report.blocked).toBe(true);
});

// ---------------- One-page fit ----------------

test("allows a normal-sized selection", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a thing.", "solo");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [factId] }] }]), PROFILE);
  expect(report.blocked).toBe(false);
});

test("blocks a selection whose estimated content is over one page", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a thing many times.", "solo");
  const bullets = Array.from({ length: 40 }, () => ({ text: "Did a thing many times over and over.", facts: [factId] }));
  const experiences = Array.from({ length: 5 }, (_, i) => ({ id: 1, bullets }));
  const report = check(db, sel(experiences), PROFILE);
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("over one page"))).toBe(true);
});

// ---------------- base-path option: skipPageBudget (issue #52) ----------------

test("skipPageBudget: a selection over one page is not blocked when the base-path option is set", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a thing many times.", "solo");
  const bullets = Array.from({ length: 40 }, () => ({ text: "Did a thing many times over and over.", facts: [factId] }));
  const experiences = Array.from({ length: 5 }, (_, i) => ({ id: 1, bullets }));
  const report = check(db, sel(experiences), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(false);
  expect(report.failures.some((f) => f.includes("over one page"))).toBe(false);
});

test("skipPageBudget: every other Fit rule still blocks exactly as the tailored path -- missing Fact", () => {
  const db = freshDb();
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [999] }] }]), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("999"))).toBe(true);
});

test("skipPageBudget: every other Fit rule still blocks exactly as the tailored path -- verb ceiling", () => {
  const db = freshDb();
  const factId = addFact(db, "Worked with the team on pitches.", "collaborated");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Led cold pitches to prospects.", facts: [factId] }] }]), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("collaborated"))).toBe(true);
});

test("skipPageBudget: every other Fit rule still blocks exactly as the tailored path -- pattern claim limit", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a marketplace pricing project.", "solo");
  addClaimLimit(db, "Competitor names", "never name a competitor", [], "RivalCorp");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Beat RivalCorp on price.", facts: [factId] }] }]), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("Competitor names"))).toBe(true);
});

test("skipPageBudget: every other Fit rule still blocks exactly as the tailored path -- prose claim limit", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran the tender system.", "solo");
  addClaimLimit(db, "Impact of the tender system", "no time-saved figure", [factId]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Ran the tender system.", facts: [factId] }] }]), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("prose claim limit"))).toBe(true);
});

test("skipPageBudget: every other Fit rule still blocks exactly as the tailored path -- unresolved number", () => {
  const db = freshDb();
  const factId = addFact(db, "Ran a survey.", "solo", [{ label: "respondents", value: 200 }]);
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Ran a survey of 481 people.", facts: [factId] }] }]), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(true);
  expect(report.failures.some((f) => f.includes("481"))).toBe(true);
});

test("skipPageBudget: a normal-sized, clean selection still passes", () => {
  const db = freshDb();
  const factId = addFact(db, "Did a thing.", "solo");
  const report = check(db, sel([{ id: 1, bullets: [{ text: "Did a thing.", facts: [factId] }] }]), PROFILE, { skipPageBudget: true });
  expect(report.blocked).toBe(false);
});

// ---------------- combined, multi-violation bullet (prototype parity) ----------------
// Mirrors prototypes/resume-render/PROTOTYPE-selection-bad.json's first
// bullet: several planted overclaims stacked in one bullet, on the real
// schema instead of the scratch DB. All of them must be caught, not just
// the first.

test("catches every planted overclaim in one deliberately bad bullet", () => {
  const db = freshDb();
  const pitchFact = addFact(db, "Cold-pitched prospects as part of a team.", "collaborated", [
    { label: "prospects", value: 150, precision: "at_least" },
  ]);
  const orderFact = addFact(db, "Orders were handed to the director.", "collaborated", [{ label: "orders", value: 2 }]);
  addClaimLimit(db, "Conjoint study claims", "no effect-size or model statistic", [], "77\\.3|conjoint");

  const report = check(
    db,
    sel([{ id: 1, bullets: [{ text: "Led cold pitches to 150 prospects, closed 2 orders and lifted 77.3% purchase probability via a conjoint study.", facts: [pitchFact, orderFact] }] }]),
    PROFILE
  );
  expect(report.blocked).toBe(true);
  // verb ceiling (collaborated + "Led"), the unhedged 150 (at_least, no '+'/'at least'), and the barred pattern
  expect(report.failures.some((f) => f.includes("collaborated"))).toBe(true);
  expect(report.failures.some((f) => f.includes("floor"))).toBe(true);
  expect(report.failures.some((f) => f.includes("Conjoint study claims"))).toBe(true);
  expect(report.failures.length).toBeGreaterThanOrEqual(3);
});

test("a realistic multi-bullet, multi-experience selection with no overclaims passes clean", () => {
  const db = freshDb();
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('internship','Other Co','Intern','2025-01')");
  const pipedriveFact = addFact(db, "Consolidated duplicate Pipedrive records.", "solo", [{ label: "pipelines", value: 3 }]);
  const tenderFact = addFact(db, "Linked tracked tenders to deals.", "solo", [
    { label: "linked", value: 9 },
    { label: "tracked", value: 22 },
  ]);
  const pitchFact = addFact(db, "Cold-pitched prospects as a 2-person team.", "collaborated", [{ label: "prospects", value: 150, basis: "recalled" }]);

  const report = check(
    db,
    sel([
      { id: 1, bullets: [
        { text: "Consolidated duplicate Pipedrive records and created 3 pipelines by source.", facts: [pipedriveFact] },
        { text: "Linked 9 of 22 tracked tenders to a deal, about 40% of the tracker.", facts: [tenderFact] },
      ] },
      { id: 2, bullets: [
        { text: "Contributed to cold-pitching about 150 prospects, from memory, as a 2-person team.", facts: [pitchFact] },
      ] },
    ]),
    PROFILE
  );
  expect(report.blocked).toBe(false);
  expect(report.failures).toEqual([]);
});

// ---------------- Reported-only sections (issue #29) ----------------

test("check() merges the reported-only sections from report.ts without letting them block", () => {
  const db = freshDb();
  const factId = addFact(db, "Consolidated duplicate Pipedrive records.", "solo");
  const report = check(
    db,
    sel([{ id: 1, bullets: [{ text: "Led the senior Pipedrive cleanup.", facts: [factId] }] }], { instructions: "Looking for a senior owner of CRM hygiene." }),
    PROFILE
  );
  expect(report.blocked).toBe(false);
  expect(report.termReuse.length).toBeGreaterThan(0);
  expect(report.thirdPartyNames.some((f) => f.name === "Pipedrive")).toBe(true);
  expect(report.requirementMapping).toEqual([]);
  expect(report.selfAssessment.irrelevantCount).toBe(0);
});

// ---------------- Access contract (wayfinder issue #11) ----------------

test("check.ts never names a base table directly -- only builder_* views", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "check.ts"));
});
