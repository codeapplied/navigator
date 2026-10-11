// Tests for resume/verify.ts: a report-only check of a finished Resume
// against the confirmed Facts it cites.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { numbersIn, verifyClaims, verifyLinks, verifySkills, verifyResume, verifyDocument, factIdsOf, claimsOf, linksOf } from "./verify";
import type { DocumentContent } from "./document";
import { assertNoBaseTableAccess } from "./access-contract";
import { join } from "node:path";
import type { ResumeContent, Person } from "./build";

// Experience 1 (Elocity) and 2 (Easy Flux); chunk n belongs to Experience n.
function seeded(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT'), ('internship','Easy Flux','BD Intern')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'elocity words'), (2, 'easy flux words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  return db;
}

type N = [value: number, precision: string, basis?: string];
function addFact(db: Database, experienceId: number, statement: string, numbers: N[] = [], confirmed = true, ownership = "solo"): number {
  const id = (db.query("INSERT INTO fact (statement, ownership, happened_precision) VALUES (?, ?, 'within_experience') RETURNING id").get(statement, ownership) as any).id;
  db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?, ?, ?)").run(id, experienceId, statement);
  for (const [value, precision, basis] of numbers) {
    db.query("INSERT INTO fact_number (fact_id, label, value, precision, basis) VALUES (?, 'n', ?, ?, ?)").run(id, value, precision, basis ?? "documented");
  }
  if (confirmed) db.query("UPDATE fact SET status = 'confirmed', readback_id = 1 WHERE id = ?").run(id);
  return id;
}

test("numbersIn reads grouped, decimal, lakh and k numbers, and skips digits inside words", () => {
  expect(numbersIn("a 13,000-record set, ~1,500 orgs (30%), ₹3 lakh, 10+ papers, ₹140.56, 5k rows, B2B, 3D, 12th").map((n) => n.value)).toEqual([
    13000, 1500, 30, 300000, 10, 140.56, 5000,
  ]);
});

test("a claim whose numbers all match its cited Facts has no findings", () => {
  const db = seeded();
  const a = addFact(db, 1, "Enriched a 13,000-record dataset for a 4-person sales team.", [[13000, "exact"], [4, "exact"]]);
  expect(verifyClaims(db, [{ where: "b1", text: "Enriched a 13,000-record dataset for a 4-person sales team.", facts: [a] }])).toEqual([]);
});

test("a claim citing no Fact, or an unconfirmed or missing one, is reported", () => {
  const db = seeded();
  const draft = addFact(db, 1, "draft", [], false);
  const found = verifyClaims(db, [
    { where: "b1", text: "Did a thing.", facts: [] },
    { where: "b2", text: "Did another.", facts: [draft, 999] },
  ]);
  expect(found.map((f) => [f.check, f.where])).toEqual([
    ["uncited", "b1"],
    ["unconfirmed-fact", "b2"],
    ["unconfirmed-fact", "b2"],
  ]);
});

test("a number no cited Fact holds is reported, unless the statement states it or it is a floor-rounded share", () => {
  const db = seeded();
  const f = addFact(db, 1, "Turned 634 contacts into 309 leads over 3 stages.", [[634, "exact"], [309, "exact"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Turned 634 contacts into 309 leads.")).toEqual([]);
  expect(check("A 3-stage funnel.")).toEqual([]); // in the statement, not a fact_number
  expect(check("A 48% lead rate.")).toEqual([]); // floor(309 / 634 * 100) = 48
  expect(check("A 49% lead rate.")).toEqual(["unmatched-number"]); // rounded up: not supported
  expect(check("Turned 700 contacts into leads.")).toEqual(["unmatched-number"]);
});

test("an approx number needs a hedge before it; an at_least number needs + or 'at least'", () => {
  const db = seeded();
  const f = addFact(db, 1, "Removed about 1,500 duplicate orgs (about 30%) and read 10+ papers.", [[1500, "approx"], [30, "approx"], [10, "at_least"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Removed about 1,500 duplicate orgs (~30%).")).toEqual([]);
  expect(check("Removed 1,500 duplicate orgs (30%).")).toEqual(["missing-hedge", "missing-hedge"]);
  expect(check("Read 10+ papers.")).toEqual([]);
  expect(check("Read at least 10 papers.")).toEqual([]);
  expect(check("Read 10 papers.")).toEqual(["missing-hedge"]);
});

test("a recalled number needs the claim to say it is recalled", () => {
  const db = seeded();
  const f = addFact(db, 1, "Managed a budget of roughly ₹3 lakh.", [[300000, "approx", "recalled"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Managed a roughly ₹3 lakh budget (recalled).")).toEqual([]);
  expect(check("Managed a roughly ₹3 lakh budget.")).toEqual(["missing-recalled"]);
});

test("'estimated' before a recalled number both hedges it and says it is recalled (wording.md, Endings, hedges and joins)", () => {
  const db = seeded();
  const f = addFact(db, 1, "Built it in about 3 hours; by hand it would take 1-2 weeks.", [[3, "approx", "recalled"], [1, "approx", "recalled"], [2, "approx", "recalled"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Built it in an estimated 3 hours versus roughly 1-2 weeks by hand.")).toEqual([]);
  expect(check("Built it in about 3 hours versus roughly 1-2 weeks by hand.")).toEqual(["missing-recalled", "missing-recalled", "missing-recalled"]);
});

test("a hedge before a range covers both of its ends", () => {
  const db = seeded();
  const f = addFact(db, 1, "Roughly 3-4 tenders reached bid submission.", [[3, "approx"], [4, "approx"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("roughly 3-4 reached bid submission")).toEqual([]);
  expect(check("3-4 reached bid submission")).toEqual(["missing-hedge", "missing-hedge"]);
});

const PERSON: Person = { name: "A", location: "", email: "", phone: "", profiles: [] };

test("a pattern Claim limit fires on its own Experience or guarded Fact only; a prose limit is listed once", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  const b = addFact(db, 1, "Logged tenders into the CRM.");
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES
    (1, 'Impact', 'any win rate', 'win rate', 'confirmed', 1),
    (1, 'Who used it', 'that the sales team used it', NULL, 'confirmed', 1),
    (2, 'Other', 'the word tracker', 'tracker', 'confirmed', 1)`);
  const claims = [
    { where: "b1", text: "Built a tender tracker that raised the win rate.", facts: [a] },
    { where: "b2", text: "Logged tenders into the CRM.", facts: [b] },
  ];
  expect(verifyClaims(db, claims).map((f) => [f.check, f.where])).toEqual([
    ["claim-limit-pattern", "b1"],
    ["claim-limit-prose", "b1; b2"],
  ]);
  // Experience 2's limit binds once it guards a cited Fact directly.
  db.query("INSERT INTO claim_limit_fact (claim_limit_id, fact_id) VALUES (3, ?)").run(a);
  expect(verifyClaims(db, claims).filter((f) => f.check === "claim-limit-pattern").map((f) => f.message)).toEqual([
    "matches Claim limit 1 (Impact): must not say any win rate",
    "matches Claim limit 3 (Other): must not say the word tracker",
  ]);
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

test("a Skills item prints only when it is its group's kind and linked to a confirmed Fact", () => {
  const db = seeded();
  const a = addFact(db, 1, "Deduplicated the Pipedrive workspace.");
  const draft = addFact(db, 1, "Set prices.", [], false);
  db.exec("INSERT INTO skill (name, kind) VALUES ('Pipedrive', 'tool'), ('Pricing analysis', 'skill')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?)").run(a, draft);
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      { type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [{ text: "Deduplicated the Pipedrive workspace.", facts: [a] }] }] },
      { type: "skills", groups: [
        { label: "Tools", kind: "tool", items: ["Pipedrive"] },
        { label: "Sales", kind: "skill", items: ["Pipedrive", "Pricing analysis"] },
      ] },
    ],
  };
  expect(verifySkills(db, content).map((f) => f.message)).toEqual([
    '"Pipedrive" is not a skill linked to a confirmed Fact',
    '"Pricing analysis" is not a skill linked to a confirmed Fact',
  ]);
});

test("a line with no kind mixes Skills and Tools, each checked as its own kind", () => {
  const db = seeded();
  const dedup = addFact(db, 1, "Deduplicated the Pipedrive workspace.");
  db.exec("INSERT INTO skill (name, kind) VALUES ('Pipedrive', 'tool'), ('CRM data hygiene', 'skill'), ('Lead scoring', 'skill')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?), (3, ?)").run(dedup, dedup, dedup);
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      { type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [{ text: "Deduplicated the Pipedrive workspace and cleaned the CRM.", facts: [dedup] }] }] },
      { type: "skills", groups: [{ label: "Sales & CRM", items: ["CRM data hygiene", "Lead scoring", "Pipedrive", "Hubspot"] }] },
    ],
  };
  expect(verifySkills(db, content).map((f) => [f.check, f.message])).toEqual([
    ["skill-not-worded", '"Lead scoring" is named in no Bullet that cites its Facts: name it there, or cut it from Skills'],
    ["skill-not-linked", '"Hubspot" is not a skill or tool linked to a confirmed Fact'],
  ]);
});

test("a Skills item prints only when a Bullet on the page cites a Fact that shows it (Quality bar K1)", () => {
  const db = seeded();
  const shown = addFact(db, 1, "Deduplicated the Pipedrive workspace.");
  const unshown = addFact(db, 1, "Built a Clay table.");
  db.exec("INSERT INTO skill (name, kind) VALUES ('Pipedrive', 'tool'), ('Clay', 'tool')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?)").run(shown, unshown);
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      // a Summary is not a Bullet: citing the Clay Fact there doesn't show it
      { type: "summary", claim: { text: "Built a Clay table.", facts: [unshown] } },
      { type: "leadership", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [{ text: "Deduplicated the Pipedrive workspace.", facts: [shown] }] }] },
      { type: "skills", groups: [{ label: "Tools", kind: "tool", items: ["Pipedrive", "Clay"] }] },
    ],
  };
  expect(verifySkills(db, content)).toEqual([
    { check: "skill-not-shown", where: "skills: Tools", message: '"Clay" is shown by no Bullet on the page: no Bullet cites a Fact it is linked to' },
  ]);
});

test("a Skill is named, in one word in any form, by a Bullet that cites its Facts; a Tool needs only the citing Bullet", () => {
  const db = seeded();
  const enrich = addFact(db, 1, "Found contacts with Hunter, RocketReach and HubSpot.");
  const score = addFact(db, 1, "Scored inbound leads.");
  const quote = addFact(db, 1, "Sent 102 quote requests to distributors.");
  db.exec("INSERT INTO skill (name, kind) VALUES ('Hunter', 'tool'), ('HubSpot', 'tool'), ('LinkedIn Sales Navigator', 'tool'), ('Lead scoring', 'skill'), ('CRM data hygiene', 'skill'), ('Supplier sourcing', 'skill')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?), (3, ?), (4, ?), (5, ?), (6, ?)").run(enrich, enrich, enrich, score, score, quote);
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      // HubSpot and LinkedIn Sales Navigator are named in no Bullet, but the
      // enrichment Bullet cites their Fact and shows the work they did (K1)
      { type: "summary", claim: { text: "Used HubSpot.", facts: [enrich] } },
      { type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [
        { text: "Built a lead-enrichment waterfall in Hunter for the sales team", facts: [enrich] },
        { text: "Scored inbound leads and deduplicated the CRM", facts: [score] },
        { text: "Sent 102 quote requests to 27 distributors", facts: [quote] },
      ] }] },
      { type: "skills", groups: [
        { label: "Tools", kind: "tool", items: ["Hunter", "HubSpot", "LinkedIn Sales Navigator"] },
        { label: "GTM", kind: "skill", items: ["Lead scoring", "CRM data hygiene", "Supplier sourcing"] },
      ] },
    ],
  };
  expect(verifySkills(db, content).map((f) => [f.check, f.message])).toEqual([
    ["skill-not-worded", '"Supplier sourcing" is named in no Bullet that cites its Facts: name it there, or cut it from Skills'],
  ]);
});

test("claimsOf and linksOf walk every Section; verifyResume reports a PDF over one page", () => {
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
  expect(verifyResume(seeded(), content, { pages: 2, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(1);
  expect(verifyResume(seeded(), content, { pages: 1, links: [] }).filter((f) => f.check === "page-count")).toHaveLength(0);
});

test("verify.ts reads builder_* views only", () => {
  assertNoBaseTableAccess(join(import.meta.dir, "verify.ts"));
});

test("numbersIn reads unit suffixes, Indian grouping and plural lakhs/crores", () => {
  expect(numbersIn("3.5x faster, 10x, from 40s to 12s, ₹3L, ₹1.2Cr, 5M users, 24hrs, 5K rows").map((n) => n.value)).toEqual([
    3.5, 10, 40, 12, 300000, 12000000, 5000000, 24, 5000,
  ]);
  expect(numbersIn("₹1,50,000 and 10,00,000, ₹3 lakhs, 2.5 crores, 1,500,000").map((n) => n.value)).toEqual([
    150000, 1000000, 300000, 25000000, 1500000,
  ]);
  expect(numbersIn("B2B, 3D, 12th, 2nd").map((n) => n.value)).toEqual([]);
});

test("a sole-credit verb is reported when a cited Fact is collaborated or contributed, not when it is solo", () => {
  const db = seeded();
  const shared = addFact(db, 1, "Ran the pitch with a co-intern.", [], true, "collaborated");
  const minor = addFact(db, 1, "Helped on the tender list.", [], true, "contributed");
  const own = addFact(db, 1, "Negotiated the Red Bull sponsorship.", [], true, "solo");
  const check = (text: string, facts: number[]) => verifyClaims(db, [{ where: "b", text, facts }]).filter((f) => f.check === "ownership-verb").map((f) => f.message);
  expect(check("Led the pitch.", [shared])).toEqual([`"Led" claims sole credit, but Fact ${shared} is collaborated: pick a lower verb`]);
  expect(check("Spearheaded the tender list.", [minor])).toHaveLength(1);
  expect(check("Negotiated an in-kind sponsorship.", [own])).toEqual([]);
  expect(check("Negotiated it together.", [own, shared])).toHaveLength(1);
  expect(check("Pitched alongside a co-intern.", [shared])).toEqual([]);
  // "led to" says one thing caused another; it credits no one with leading.
  expect(check("Ran the outreach, which led to 3 demo sessions.", [minor])).toEqual([]);
  expect(check("Led the outreach, which led to 3 demo sessions.", [minor])).toHaveLength(1);
});

test("saying the work was done solo is reported on every claim, even when the Fact is solo", () => {
  const db = seeded();
  const own = addFact(db, 1, "Scored the inbound leads.", [], true, "solo");
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [own] }]).filter((f) => f.check === "solo-wording").map((f) => f.message);
  expect(check("Scored inbound leads solo.")).toEqual([`"solo" says the work was done alone: state what was done, not that it was done alone`]);
  for (const text of ["Built it single-handedly.", "Built it singlehandedly.", "Scored leads alone.", "Built it by myself.", "Built it on his own.", "Independently built the scorer.", "Sole builder of the scorer."]) {
    expect(check(text)).toHaveLength(1);
  }
  expect(check("Scored inbound leads into hot, warm and cold tiers.")).toEqual([]);
  expect(check("Kept a single source of truth for close dates.")).toEqual([]);
});

function withSelfKnowledge(db: Database): { learning: number; weakness: number } {
  db.exec("INSERT INTO context (experience_id, section, body, happened_precision) VALUES (1, 'learned', 'Check scraped fields before trusting them.', 'within_experience')");
  db.exec("UPDATE context SET status = 'confirmed', readback_id = 1 WHERE id = 1");
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1, 'weakness', 'communication', 'Slow to ask for help.')");
  db.exec("UPDATE attribute SET status = 'confirmed', readback_id = 1 WHERE id = 1");
  return { learning: 1, weakness: 1 };
}

test("a Sent Document may not show Self-assessment; a Private one may", () => {
  const db = seeded();
  const { weakness } = withSelfKnowledge(db);
  const parts = [{ text: "I'm slow to ask for help.", facts: [], attributes: [weakness] }];
  expect(verifyDocument(db, { kind: "form_answer", parts }).map((f) => f.check)).toEqual(["self-assessment-in-sent"]);
  expect(verifyDocument(db, { kind: "story_card", heading: "Elocity", parts })).toEqual([]);
});

test("learnings and attributes must be confirmed; a part citing nothing at all is reported", () => {
  const db = seeded();
  const { learning } = withSelfKnowledge(db);
  const doc: DocumentContent = {
    kind: "story_card",
    parts: [
      { text: "Learned to check fields.", facts: [], learned: [learning] },
      { text: "Learned something else.", facts: [], learned: [99] },
      { text: "A weakness.", facts: [], attributes: [42] },
      { text: "I love this work.", facts: [] },
      { text: "I want to build GTM systems.", facts: [], words: "I want to build GTM systems" },
    ],
  };
  expect(verifyDocument(db, doc).map((f) => [f.check, f.where])).toEqual([
    ["learning-not-confirmed", "story_card: part 2"],
    ["attribute-not-confirmed", "story_card: part 3"],
    ["uncited", "story_card: part 4"],
  ]);
});

test("a part may rest on a confirmed viewpoint or goal, in a Sent Document too; an unconfirmed one is reported", () => {
  const db = seeded();
  db.exec("INSERT INTO viewpoint (statement, status, readback_id) VALUES ('automate the manual, not the important', 'confirmed', 1), ('draft view', 'unconfirmed', NULL)");
  db.exec("INSERT INTO goal (kind, statement, status, readback_id) VALUES ('learn', 'build a sales playbook', 'confirmed', 1), ('build', 'draft goal', 'unconfirmed', NULL)");
  const doc: DocumentContent = {
    kind: "cover_letter",
    parts: [
      { text: "I automate the manual, never the important.", facts: [], viewpoints: [1] },
      { text: "Next, I want to learn to build a sales playbook.", facts: [], goals: [1] },
      { text: "A draft view.", facts: [], viewpoints: [2] },
      { text: "A draft goal.", facts: [], goals: [2] },
    ],
  };
  expect(verifyDocument(db, doc).map((f) => [f.check, f.where])).toEqual([
    ["viewpoint-not-confirmed", "cover_letter: part 3"],
    ["goal-not-confirmed", "cover_letter: part 4"],
  ]);
});

test("Claim limits and links bind a Sent Document only", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES (1, 'Impact', 'any win rate', 'win rate', 'confirmed', 1)");
  const parts = [{ text: "My tender tracker raised the win rate.", facts: [a], link: "https://github.com/x/not-linkable" }];
  expect(verifyDocument(db, { kind: "cover_letter", parts }).map((f) => f.check)).toEqual(["claim-limit-pattern", "link-not-linkable"]);
  expect(verifyDocument(db, { kind: "gap_report", parts })).toEqual([]);
  expect(verifyDocument(db, { kind: "cover_letter", parts: [{ text: "Built a tender tracker.", facts: [a] }] }, { links: ["https://github.com/x/pdf-only"] }).map((f) => f.where)).toEqual(["PDF"]);
});

test("a prose Claim limit is listed once per Document, naming every part it covers; pattern limits stay per part", () => {
  const db = seeded();
  const a = addFact(db, 1, "Built a tender tracker.");
  const b = addFact(db, 1, "Logged tenders into the CRM.");
  const c = addFact(db, 2, "Cold-called retailers.");
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES
    (1, 'Who used it', 'that the sales team used it', NULL, 'confirmed', 1),
    (1, 'Impact', 'any win rate', 'win rate', 'confirmed', 1)`);
  const parts = [
    { text: "Cold-called retailers.", facts: [c] },
    { text: "Built a tender tracker that raised the win rate.", facts: [a] },
    { text: "Logged tenders into the CRM.", facts: [b] },
    { text: "The CRM tracker lifted the win rate.", facts: [a, b] },
  ];
  expect(verifyDocument(db, { kind: "form_answer", parts }).map((f) => [f.check, f.where])).toEqual([
    ["claim-limit-pattern", "form_answer: part 2"],
    ["claim-limit-pattern", "form_answer: part 4"],
    ["claim-limit-prose", "form_answer: part 2; form_answer: part 3; form_answer: part 4"],
  ]);
});

test("number provenance and hedges bind every Document, Private included", () => {
  const db = seeded();
  const f = addFact(db, 1, "About 150 prospects.", [[150, "approx", "recalled"]]);
  expect(verifyDocument(db, { kind: "story_card", parts: [{ text: "Pitched 150 prospects.", facts: [f] }] }).map((x) => x.check)).toEqual(["missing-hedge", "missing-recalled"]);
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
