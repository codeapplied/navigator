// Tests for resume/verify.ts: the report-only check for what gets a page
// rejected by sight or by a parser (#1134, ADR 0011). Judgement checks (Fact
// citation, numbers, hedges, ownership, drills, Skills, Profile wording) are gone.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { bulletLines, summaryLines, verifyLinks, verifyResume, verifyDocument, factIdsOf, claimsOf, linksOf } from "./verify";
import type { DocumentContent } from "./document";
import { assertNoBaseTableAccess } from "./access-contract";
import { join } from "node:path";
import type { ResumeContent, Person } from "./build";

// Experience 1 (Elocity) and 2 (Easy Flux); chunk n belongs to Experience n.
function seeded(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('internship','Easy Flux','BD Intern')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'elocity words'), (2, 'easy flux words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  return db;
}

function addFact(db: Database, experienceId: number, statement: string): number {
  const id = (db.query("INSERT INTO fact (statement, ownership, happened_precision) VALUES (?, 'solo', 'within_experience') RETURNING id").get(statement) as any).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?, ?, ?)").run(id, experienceId, statement);
  db.query("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id = ?").run(id);
  return id;
}

const PERSON: Person = { name: "A", location: "", email: "", phone: "", profiles: [] };

test("a Bullet over three printed lines is a finding; three lines pass (Quality bar H4, #1071 reversing #1045's two)", () => {
  const content: ResumeContent = { person: PERSON, sections: [] };
  const text = (wraps: number) => "EXPERIENCE\nElocity | Associate | 2026\n• Long bullet\n" + "more\n".repeat(wraps) + "SKILLS\nA: b";
  const bulletFindings = (wraps: number) => verifyResume(seeded(), content, { pages: 1, links: [], text: text(wraps) }).filter((f) => f.check === "bullet-lines");
  expect(bulletFindings(1)).toHaveLength(0);
  expect(bulletFindings(2)).toHaveLength(0);
  expect(bulletFindings(3)).toHaveLength(1);
});

test("a Bullet's printed lines are counted up to the next Bullet, Section or entry line", () => {
  const text = "Name\nEXPERIENCE\nElocity | Associate | Apr 2026 - Aug 2026\nAbout line\n• Short bullet\n• Long bullet that wraps\nonto a second line\nEasy Flux | Intern | 2025\n• Another\nSKILLS\nA: b";
  expect(bulletLines(text)).toEqual([
    { start: "Short bullet", lines: 1 },
    { start: "Long bullet that wraps", lines: 2 },
    { start: "Another", lines: 1 },
  ]);
});

test("the Summary's printed lines are counted up to the next Section heading (Quality bar H4, #1035)", () => {
  expect(summaryLines("Name\nSUMMARY\nline one\nline two\nEXPERIENCE\nElocity")).toBe(2);
  expect(summaryLines("SUMMARY\none\ntwo\nthree\nLEADERSHIP & ACTIVITIES\nx")).toBe(3);
  expect(summaryLines("no summary here")).toBeNull();
  expect(summaryLines("SUMMARY\nline one about\nGTM and\nCRM\nEXPERIENCE\nx")).toBe(3); // an acronym-only line is no heading
});

test("only confirmed, public, own-work Artifacts may be linked, each URL reported once", () => {
  const db = seeded();
  db.exec(`INSERT INTO artifact (experience_id, kind, title, location, public, own_work, status, readback_id) VALUES
    (1, 'repo', 'rebuild', 'https://github.com/x/rebuild', 1, 1, 'confirmed', 1),
    (1, 'repo', 'fork', 'https://github.com/x/fork', 1, 0, 'confirmed', 1)`);
  const found = verifyLinks(db, [
    { where: "b1", url: "https://github.com/x/rebuild" },
    { where: "b2", url: "https://github.com/x/fork" },
    { where: "contact line", url: "https://github.com/x" },
    { where: "PDF", url: "https://github.com/x/fork" },
  ]);
  expect(found.map((f) => [f.check, f.where])).toEqual([
    ["link-not-linkable", "b2"],
    ["link-not-linkable", "contact line"],
  ]);
});

test("claimsOf and linksOf walk every Section; verifyResume reports a PDF over two pages", () => {
  const content: ResumeContent = {
    person: { ...PERSON, profiles: ["https://github.com/x"] },
    sections: [
      { type: "summary", claim: { text: "Ops engineer.", facts: [1] } },
      {
        type: "experience",
        entries: [{ org: "Elocity", title: "MT", dates: "2026", link: "https://github.com/x/r", bullets: [
          { text: "Did a.", facts: [1] },
          { text: "Did b.", facts: [2], link: "https://github.com/x/b" },
        ] }],
      },
      { type: "education", entries: [{ school: "IIT Madras", degreeField: "B.Tech", dates: "2017 - 2023", facts: [3] }], sideNote: { text: "CAT 96.8%ile", facts: [4] }, scores: { text: "JEE AIR 175", facts: [3] } },
      { type: "leadership", entries: [{ org: "CFI", title: "Builder", dates: "2017", bullets: [{ text: "Built a robot.", facts: [6], link: "https://github.com/x/l" }] }] },
      { type: "certifications", entries: [{ name: "Cert", issuer: "Academy", dates: "2024", facts: [5], link: "https://example.com/c" }] },
    ],
  };
  expect(claimsOf(content).map((c) => c.where)).toEqual([
    "summary",
    "experience: Elocity, bullet 1",
    "experience: Elocity, bullet 2",
    "education: IIT Madras",
    "education: side note",
    "education: scores",
    "leadership: CFI, bullet 1",
    "certifications: Cert",
  ]);
  expect(linksOf(content).map((l) => l.url)).toEqual(["https://github.com/x", "https://github.com/x/r", "https://github.com/x/b", "https://github.com/x/l", "https://example.com/c"]);
  expect(verifyResume(seeded(), content, { pages: 3, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(1);
  expect(verifyResume(seeded(), content, { pages: 2, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(0);
  expect(verifyResume(seeded(), content, { pages: 1, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(0);
});

test("verify.ts reads builder_* views only", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "verify.ts"));
});

test("a Resume line citing no Fact, or an invented number, raises no finding: its scenario is the record (#1134 D1)", () => {
  const db = seeded();
  const content: ResumeContent = {
    person: PERSON,
    sections: [{ type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2026", bullets: [{ text: "Cut tender prep from 6 hours to 2.", facts: [] }] }] }],
  };
  expect(verifyResume(db, content)).toEqual([]);
});

test("pattern Claim limits and links bind a Sent Document only", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES (1, 'Impact', 'any win rate', 'win rate', 'confirmed', 1)");
  const parts = [{ text: "My tender tracker raised the win rate.", facts: [a], link: "https://github.com/x/not-linkable" }];
  expect(verifyDocument(db, { kind: "cover_letter", parts }).map((f) => f.check)).toEqual(["claim-limit-pattern", "link-not-linkable"]);
  expect(verifyDocument(db, { kind: "gap_report", parts })).toEqual([]);
  expect(verifyDocument(db, { kind: "cover_letter", parts: [{ text: "Built a tender tracker.", facts: [a] }] }, { links: ["https://github.com/x/pdf-only"] }).map((f) => f.where)).toEqual(["PDF"]);
});

test("a prose Claim limit is no finding; a pattern limit fires on any part, cited or not (#1134 D3)", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES
    (1, 'Who used it', 'that the sales team used it', NULL, 'confirmed', 1),
    (1, 'Impact', 'any win rate', 'win rate', 'confirmed', 1)`);
  const parts = [
    { text: "Built a tender tracker that raised the win rate.", facts: [a] },
    { text: "The sales team lifted the win rate.", facts: [] },
    { text: "Logged tenders into the CRM.", facts: [a] },
  ];
  expect(verifyDocument(db, { kind: "form_answer", parts }).map((f) => [f.check, f.where])).toEqual([
    ["claim-limit-pattern", "form_answer: part 1"],
    ["claim-limit-pattern", "form_answer: part 2"],
  ]);
});

test("factIdsOf collects every cited Fact from a Resume or a Document", () => {
  const resume: ResumeContent = {
    person: PERSON,
    sections: [
      { type: "summary", claim: { text: "s", facts: [4] } },
      { type: "experience", entries: [{ org: "E", title: "T", dates: "2026", bullets: [{ text: "b", facts: [2, 4] }] }] },
    ],
  };
  expect(factIdsOf(resume)).toEqual([2, 4]);
  expect(factIdsOf({ kind: "form_answer", parts: [{ text: "a", facts: [9, 3] }, { text: "b", facts: [], words: "w" }] })).toEqual([3, 9]);
});

test("a part may rest on an applicant detail (the profile table's languages); an unknown one is reported", () => {
  const db = seeded();
  const doc: DocumentContent = {
    kind: "platform_profile",
    parts: [
      { field: "Languages", text: "English: Fluent", facts: [], applicant: ["languages"] },
      { field: "Hobbies", text: "Chess", facts: [], applicant: ["hobbies"] },
    ],
  };
  expect(verifyDocument(db, doc).map((f) => [f.check, f.where])).toEqual([["applicant-field-unknown", "platform_profile: part 2"]]);
});

test("Claim limits 39 and 40 skip a platform profile's Title line only; they hold beside an employer entry and elsewhere", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES
    (1, 'GTM engineer title', 'GTM Engineer as a job title', '\\bGTM\\s+engineer\\b', 'confirmed', 1)`);
  const doc: DocumentContent = {
    kind: "platform_profile",
    parts: [
      { field: "Title", text: "GTM Engineer", facts: [a] },
      { field: "Overview", text: "I work as a GTM Engineer.", facts: [a] },
      { field: "Employment: Elocity", text: "GTM Engineer", facts: [a] },
    ],
  };
  expect(verifyDocument(db, doc).map((f) => [f.check, f.where])).toEqual([
    ["claim-limit-pattern", "platform_profile: part 2"],
    ["claim-limit-pattern", "platform_profile: part 3"],
  ]);
  // The same words under a Title field of any other kind of Document still trip it.
  expect(verifyDocument(db, { kind: "cover_letter", parts: [{ field: "Title", text: "GTM Engineer", facts: [a] }] }).map((f) => f.check)).toEqual(["claim-limit-pattern"]);
});
