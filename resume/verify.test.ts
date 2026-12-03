// Tests for resume/verify.ts: a report-only check of a finished Resume
// against the confirmed Facts it cites.
import { verifyVerbs } from "./verify";
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "../scripts/portfolio/schema";
import { numbersIn, summarizeProse, verifyClaims, verifyLinks, verifySkills, verifyResume, verifyDocument, factIdsOf, claimsOf, linksOf } from "./verify";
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

test("a Resume carries no 'estimated' or 'recalled' word: the precision hedge alone covers a recalled figure (Quality bar H6, #1043)", () => {
  const db = seeded();
  const f = addFact(db, 1, "Built it in about 3 hours; by hand it would take 1-2 weeks.", [[3, "approx", "recalled"], [1, "approx", "recalled"], [2, "approx", "recalled"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }], { lineEvidence: true }).map((x) => x.check);
  expect(check("Built it in about 3 hours versus roughly 1-2 weeks by hand.")).toEqual([]);
  expect(check("Built it in an estimated 3 hours versus roughly 1-2 weeks by hand.")).toEqual(["recalled-word"]);
  expect(check("Built it in about 3 hours (recalled) versus roughly 1-2 weeks by hand.")).toEqual(["recalled-word"]);
  expect(check("Built it in 3 hours versus roughly 1-2 weeks by hand.")).toEqual(["missing-hedge"]);
});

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

// a profile skill (#755) with its level; kinds as profile.ts writes them
function addProfileSkill(db: Database, name: string, kinds: string, parent?: { uri: string; group: string }): number {
  const uri = `esco:${name}`;
  db.query("INSERT INTO esco_entry (uri, label, kind, read_on) VALUES (?, ?, 'skill', 'd')").run(uri, name);
  if (parent) {
    db.query("INSERT OR IGNORE INTO esco_entry (uri, label, kind, read_on, transversal_group) VALUES (?, ?, 'skill', 'd', ?)").run(parent.uri, parent.uri, parent.group);
    db.query("INSERT INTO esco_parent VALUES (?, ?)").run(uri, parent.uri);
  }
  const id = (db.query("INSERT INTO profile_skill (name, esco_uri, onet_id) VALUES (?, ?, 'x') RETURNING id").get(name, uri) as any).id;
  const stands = kinds.includes(",");
  db.query("INSERT INTO skill_level (profile_skill_id, status, level, kinds, evidence_ids, updated_on) VALUES (?, ?, ?, ?, '1', 'd')").run(id, stands ? "stands" : "single_source", stands ? 4 : null, kinds);
  return id;
}

test("a Skills item is checked as its group's kind, and must be in the Portfolio", () => {
  const db = seeded();
  const a = addFact(db, 1, "Deduplicated the Pipedrive workspace.");
  db.exec("INSERT INTO skill (name, kind) VALUES ('Pipedrive', 'tool')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?)").run(a);
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      { type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [{ text: "Deduplicated the Pipedrive workspace.", facts: [a] }] }] },
      { type: "skills", groups: [
        { label: "Tools", kind: "tool", items: ["Pipedrive"] },
        { label: "Sales", kind: "skill", items: ["Pipedrive", "Hubspot"] },
      ] },
    ],
  };
  expect(verifySkills(db, content).map((f) => f.message)).toEqual([
    '"Pipedrive" is not a skill in the Portfolio',
    '"Hubspot" is not a skill in the Portfolio',
  ]);
});

test("a Skill prints when a confirmed Fact is linked to it, with no outcome reading needed; never with no Fact, no profile skill, or as a whole-person ability (Quality bar H7, #1056)", () => {
  const db = seeded();
  const fact = addFact(db, 1, "Deduplicated the Pipedrive workspace.");
  const draft = addFact(db, 1, "Drew a part in CAD.", [], false);
  const hygiene = addProfileSkill(db, "implement data quality processes", "outcome 5");
  const cad = addProfileSkill(db, "use CAD software", "programme 5");
  const analysis = addProfileSkill(db, "perform data analysis", "programme 5, outcome 5");
  const empathy = addProfileSkill(db, "show empathy", "programme 4.5, role 3.12", { uri: "esco:consider", group: "attitudes and values" });
  db.query("INSERT INTO skill (name, kind, profile_skill_id) VALUES ('CRM data hygiene', 'skill', ?), ('CAD', 'skill', ?), ('Funnel analytics', 'skill', ?), ('Customer empathy', 'skill', ?), ('SQL', 'skill', NULL), ('Drafting', 'skill', ?)")
    .run(hygiene, cad, analysis, empathy, cad);
  // CRM data hygiene: own work and a Fact. CAD: background only, but a Fact is linked, so it prints (#1056 D2).
  // Funnel analytics: an outcome reading alone, no Fact. Customer empathy: a Fact, but whole-person.
  // SQL: a Fact, but no profile skill. Drafting: its Fact is not confirmed.
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?), (4, ?), (5, ?), (6, ?)").run(fact, fact, fact, fact, draft);
  const content: ResumeContent = {
    person: PERSON,
    // no Bullet names or cites any of them: the linked Fact is what backs a Skill
    sections: [{ type: "skills", groups: [{ label: "Data", items: ["CRM data hygiene", "CAD", "Funnel analytics", "Customer empathy", "SQL", "Drafting"] }] }],
  };
  expect(verifySkills(db, content).map((f) => [f.check, f.message])).toEqual([
    ["skill-not-backed", '"Funnel analytics" is linked to no confirmed Fact'],
    ["skill-whole-person", '"Customer empathy" is a whole-person ability (show empathy, ESCO attitudes and values): show it in a Bullet or the Summary, not the Skills line'],
    ["skill-not-backed", '"SQL" is linked to no profile skill'],
    ["skill-not-backed", '"Drafting" is linked to no confirmed Fact'],
  ]);
});

test("a trade skill the job seeker named prints though ESCO files it under a whole-person group (#756)", () => {
  const db = seeded();
  const fact = addFact(db, 1, "Booked 3 meetings from signal-led outbound.");
  const prospect = addProfileSkill(db, "prospect new customers", "outcome 4", { uri: "esco:opportunities", group: "thinking" });
  const persuade = addProfileSkill(db, "persuade others", "programme 4.5, outcome 4.5", { uri: "esco:opportunities", group: "thinking" });
  db.query("UPDATE profile_skill SET trade_skill = 'a sales task, not a trait' WHERE id = ?").run(prospect);
  db.query("INSERT INTO skill (name, kind, profile_skill_id) VALUES ('Signal-based prospecting', 'skill', ?), ('Persuasion', 'skill', ?)").run(prospect, persuade);
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?)").run(fact, fact);
  const content: ResumeContent = { person: PERSON, sections: [{ type: "skills", groups: [{ label: "GTM", items: ["Signal-based prospecting", "Persuasion"] }] }] };
  expect(verifySkills(db, content).map((f) => f.check)).toEqual(["skill-whole-person"]);
});

test("a Tool prints when a confirmed Fact is linked to it, with no Bullet on the page needed; never with none (Quality bar H7, #1056)", () => {
  const db = seeded();
  const clay = addFact(db, 1, "Built a Clay table.");
  const draft = addFact(db, 1, "Tried Exa.", [], false);
  db.exec("INSERT INTO skill (name, kind) VALUES ('Clay', 'tool'), ('Exa', 'tool'), ('Gong', 'tool')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?), (2, ?)").run(clay, draft);
  const content: ResumeContent = {
    person: PERSON,
    // no Bullet cites the Clay Fact: the link alone prints it
    sections: [{ type: "skills", groups: [{ label: "Tools", kind: "tool", items: ["Clay", "Exa", "Gong"] }] }],
  };
  // Exa: its only Fact is not confirmed. Gong: no Fact at all.
  expect(verifySkills(db, content)).toEqual([
    { check: "skill-not-linked", where: "skills: Tools", message: '"Exa" is not a tool linked to a confirmed Fact' },
    { check: "skill-not-linked", where: "skills: Tools", message: '"Gong" is not a tool linked to a confirmed Fact' },
  ]);
});

test("a Tool the job seeker can use today prints on their word, held as a confirmed Fact (#1010 D23)", () => {
  const db = seeded();
  const word = addFact(db, 1, "Can use Apollo today.");
  db.exec("INSERT INTO skill (name, kind, proficiency) VALUES ('Apollo', 'tool', 'can use today'), ('Apify', 'tool', 'can use today')");
  db.query("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, ?)").run(word);
  const content: ResumeContent = { person: PERSON, sections: [{ type: "skills", groups: [{ label: "Tools", kind: "tool", items: ["Apollo", "Apify"] }] }] };
  // Apollo: the job seeker's word is enough. Apify: no confirmed Fact holds their word.
  expect(verifySkills(db, content).map((f) => f.message)).toEqual([
    '"Apify" is not a tool linked to a confirmed Fact',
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

// ---- Line evidence (#815) ----
import { loadLineEvidence } from "../scripts/portfolio/line-evidence";
import { decideDrill, saveDrill, saveRecompute } from "../scripts/portfolio/line-drill";

function withLine(db: Database, o: { wording: string; result?: string | null; precision?: string | null; ownership?: string; before?: number; after?: number }) {
  db.query(`INSERT INTO line_evidence (wording, experience_id, source, method, result, precision, my_part, ownership, before_n, after_n, made_on)
            VALUES (?, 1, 'pipedrive.db', 'median days', ?, ?, 'built the report', ?, ?, ?, '2026-11-07')`)
    .run(o.wording, o.result ?? null, o.precision ?? null, o.ownership ?? "solo", o.before ?? null, o.after ?? null);
  return loadLineEvidence(db).get(o.wording)!;
}
const drillHold = (db: Database, r: ReturnType<typeof withLine>) =>
  decideDrill(db, saveDrill(db, { lineEvidenceId: r.id, wording: r.wording, transcript: [], grade: "hold", gradeReason: "held", softerWording: null }), "hold");
const line = (text: string) => ({ text, facts: [] as number[], where: "experience: Elocity, bullet 1" });
const checks = (db: Database, text: string) => verifyClaims(db, [line(text)], { lineEvidence: true }).map((f) => f.check);

test("a Resume line resting on drilled, recomputed Line evidence passes; other kinds still need a Fact (#815)", () => {
  const db = seeded();
  const text = "Cut median days in stage from 13 to 7 across 23 deals";
  const r = withLine(db, { wording: text, result: "13 to 7 days", precision: "exact", before: 12, after: 23 });
  drillHold(db, r);
  saveRecompute(db, r, { measures: "median days per stage", value: "13 to 7 days", working: "w", matches: true });
  expect(checks(db, text)).toEqual([]);
  expect(verifyClaims(db, [line(text)]).map((f) => f.check)).toEqual(["uncited"]);
});

test("a record-backed line fails when undrilled, unrecomputed, recomputed to differ, or its wording changed (#815)", () => {
  const db = seeded();
  const text = "Cut median days in stage from 13 to 7";
  const r = withLine(db, { wording: text, result: "13 to 7 days", precision: "exact" });
  expect(checks(db, text)).toEqual(["line-not-recomputed"]); // a number needs no drill (#1035 D5)
  drillHold(db, r);
  saveRecompute(db, r, { measures: "m", value: "13 to 11 days", working: "w", matches: false });
  expect(checks(db, text)).toEqual(["line-not-recomputed"]);
  expect(checks(db, "Cut median days in stage from 13 to 6")).toEqual(["uncited"]);
});

test("a record-backed line's numbers come from its result, an estimate is hedged, and shared work bars sole-credit verbs (#815)", () => {
  const db = seeded();
  const r = withLine(db, { wording: "Led a cut in stage time to 7 days from 13 and 40 deals", result: "13 to 7 days", precision: "estimated", ownership: "collaborated" });
  drillHold(db, r);
  saveRecompute(db, r, { measures: "m", value: "13 to 7 days", working: "w", matches: true });
  expect(checks(db, r.wording).sort()).toEqual(["missing-hedge", "missing-hedge", "ownership-verb", "unmatched-number"]);
  const scope = withLine(db, { wording: "Built the stage report reps used in reviews" });
  expect(checks(db, scope.wording)).toEqual(["line-not-drilled"]); // no number: the drill stays
  drillHold(db, scope);
  expect(checks(db, scope.wording)).toEqual([]);
});

test("Claim limits on a record-backed line's Experience apply (#815)", () => {
  const db = seeded();
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES (1, 'title', 'GTM Engineer', 'GTM Engineer', 'confirmed', 1)");
  const r = withLine(db, { wording: "Worked as GTM Engineer on the stage report" });
  drillHold(db, r);
  expect(checks(db, r.wording)).toEqual(["claim-limit-pattern"]);
});

test("a $ figure needs an INR Fact number with that year's rate range, and sits at or below the lowest result (#1012)", () => {
  const db = seeded();
  const f = addFact(db, 1, "Budget of roughly ₹300,000.", [[300000, "approx"]]);
  const check = (text: string) => verifyClaims(db, [{ where: "b", text, facts: [f] }]).map((x) => x.check);
  expect(check("Ran a roughly $4,000 budget")).toEqual(["unrecorded-conversion"]);
  db.query("UPDATE fact_number SET unit = 'INR', fx_low = 68.38, fx_high = 72.17, fx_source = 'ValutaFX 2019 history' WHERE fact_id = ?").run(f);
  expect(check("Ran a roughly $4,000 budget")).toEqual([]);
  expect(check("Ran a $4,000 budget")).toEqual(["unrecorded-conversion"]);
  expect(check("Ran a roughly $4,400 budget")).toEqual(["unrecorded-conversion"]);
  expect(check("Ran a roughly $2,000 budget")).toEqual(["unrecorded-conversion"]);
});

test("two Bullets of one Entry opening with the same verb are a repeated-verb finding (Quality bar H8, #1010)", () => {
  const content = { person: {}, sections: [{ type: "experience", entries: [{ org: "Elocity", bullets: [{ text: "Built a waterfall", facts: [1] }, { text: "Ran outbound", facts: [1] }, { text: "Built: lead scoring", facts: [1] }] }, { org: "Easy Flux", bullets: [{ text: "Built a catalogue", facts: [1] }] }] }] } as any;
  const f = verifyVerbs(content);
  expect(f).toHaveLength(1);
  expect(f[0]).toMatchObject({ check: "repeated-verb", where: "experience: Elocity, bullet 3" });
  expect(f[0].message).toContain('opens with "built", like bullet 1');
});

// Profile statements (#1035 D1): the Summary's profile line and a Skills item
// may cite a confirmed viewpoint, goal or attribute; nothing else may.
import { verifyProfile } from "./verify";

function profiled(): Database {
  const db = seeded();
  db.exec("INSERT INTO viewpoint (statement, experience_id, status, readback_id) VALUES ('signal-driven outbound', 1, 'confirmed', 1), ('draft view', 1, 'unconfirmed', NULL)");
  db.exec("INSERT INTO goal (kind, statement, status, readback_id) VALUES ('role', 'join a unified GTM team', 'confirmed', 1)");
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement, status, readback_id) VALUES (1, 'capability', 'problem_solving', 'finds where a process breaks', 'inferred', 1), (1, 'weakness', 'execution', 'rushes', 'inferred', 1)");
  db.exec("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote) VALUES (1, 1, 'I can find where the process is breaking')");
  db.exec("UPDATE attribute SET status = 'confirmed'");
  return db;
}
const summary = (text: string, cite: object = { viewpoints: [1] }): ResumeContent => ({
  person: PERSON,
  sections: [{ type: "summary", claim: { text: "Revenue operations analyst.", facts: [] }, profileLine: { text, ...cite } }],
});
const profileChecks = (db: Database, c: ResumeContent) => verifyProfile(db, c).map((f) => f.check);

test("a Profile line in 'can do' or 'focused on' wording, citing confirmed rows, has no findings", () => {
  const db = profiled();
  expect(profileChecks(db, summary("Focused on signal-driven outbound and finding where a process breaks.", { viewpoints: [1], goals: [1], attributes: [1] }))).toEqual([]);
});

test("a Profile line citing an unconfirmed row, a weakness, or nothing is reported", () => {
  const db = profiled();
  expect(profileChecks(db, summary("Focused on outbound.", { viewpoints: [2] }))).toEqual(["profile-not-confirmed"]);
  expect(profileChecks(db, summary("Focused on outbound.", { attributes: [2] }))).toEqual(["profile-not-confirmed"]);
  expect(profileChecks(db, summary("Focused on outbound.", {}))).toEqual(["uncited"]);
});

test("a Profile line may not tell a past event, a number, ownership, solo work or experience", () => {
  const db = profiled();
  const msg = (t: string) => verifyProfile(db, summary(t)).filter((f) => f.check === "profile-wording").map((f) => f.message.split('"')[1]);
  expect(msg("Built production LLM workflows.")).toEqual(["Built"]);
  expect(msg("Improved data quality across the CRM.")).toEqual(["Improved"]);
  expect(msg("Have shipped tools for sales.")).toEqual(["shipped"]);
  expect(msg("Can help a team grow 10x.")).toEqual(["10x"]);
  expect(msg("Can own outcomes, not activities.")).toEqual(["own"]);
  expect(msg("Can run outbound on my own.")).toEqual(["on my own"]);
  expect(msg("Experienced at PLG companies.")).toEqual(["Experienced"]);
  expect(msg("Detail-oriented and focused on clean, automated CRM data.")).toEqual([]);
});

test("a Profile line is checked against every pattern Claim limit, and lists its rows' prose limits", () => {
  const db = profiled();
  db.exec(`INSERT INTO claim_limit (experience_id, subject, must_not_say, pattern, status, readback_id) VALUES
    (2, 'Title', 'GTM Engineer', 'GTM engineer', 'confirmed', 1),
    (1, 'Sales', 'that the sales team used it', NULL, 'confirmed', 1)`);
  expect(profileChecks(db, summary("Focused on GTM engineer work."))).toEqual(["claim-limit-pattern", "claim-limit-prose"]);
});

test("a Profile cite outside the Summary's profile line and Skills is reported; a Tool never takes one", () => {
  const db = profiled();
  db.exec("INSERT INTO skill (name, kind) VALUES ('Clay', 'tool')");
  const content: ResumeContent = {
    person: PERSON,
    sections: [
      { type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [{ text: "Finds broken processes.", facts: [], attributes: [1] } as any] }] },
      { type: "skills", groups: [{ label: "Tools", items: ["Clay"], profileCites: { Clay: { attributes: [1] }, Gong: { attributes: [1] } } }] },
    ],
  };
  expect(verifyProfile(db, content).map((f) => [f.check, f.where])).toEqual([
    ["profile-out-of-place", "experience: Elocity, bullet 1"],
    ["profile-out-of-place", "skills: Tools, Clay"],
    ["profile-out-of-place", "skills: Tools, Gong"],
  ]);
});

// A belief rides on a Bullet with its Fact (#1103, reversing #1075 D2, #1076 D2).
function withBeliefs(): { db: Database; fact: number; other: number } {
  const db = profiled();
  const fact = addFact(db, 1, "Connected the CRM by API.");
  const other = addFact(db, 1, "Wrote the outbound sequences.");
  db.exec("INSERT INTO viewpoint (statement, experience_id, status, readback_id, stance) VALUES ('clean CRM data beats more tools', 1, 'confirmed', 1, 'believe'), ('saw reps ignore dirty leads', 1, 'confirmed', 1, 'saw'), ('someone else said so', 1, 'confirmed', 1, NULL), ('unlinked view', 1, 'confirmed', 1, 'believe')");
  db.exec("UPDATE viewpoint SET stance = 'believe' WHERE statement = 'unlinked view'");
  return { db, fact, other };
}
const bulletOf = (b: object): ResumeContent => ({
  person: PERSON,
  sections: [{ type: "experience", entries: [{ org: "Elocity", title: "MT", dates: "2025", bullets: [b as any] }] }],
});
// viewpoint ids in withBeliefs(): 3 believe, 4 saw, 5 no stance, 6 believe; profiled() made 1 and 2
const vp = (db: Database, s: string) => (db.query("SELECT id FROM viewpoint WHERE statement = ?").get(s) as { id: number }).id;

test("a Bullet may cite a belief or a saw viewpoint its own Fact links to", () => {
  const { db, fact } = withBeliefs();
  const b = vp(db, "clean CRM data beats more tools"), s = vp(db, "saw reps ignore dirty leads");
  db.query("INSERT INTO viewpoint_fact (viewpoint_id, fact_id) VALUES (?, ?), (?, ?)").run(b, fact, s, fact);
  expect(verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [b] }))).toEqual([]);
  expect(verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [s] }))).toEqual([]);
});

test("a Bullet's belief with no link to a Fact the Bullet cites is refused, naming the link", () => {
  const { db, fact, other } = withBeliefs();
  const b = vp(db, "clean CRM data beats more tools");
  const f1 = verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [b] }));
  expect(f1.map((f) => f.check)).toEqual(["profile-out-of-place"]);
  expect(f1[0].message).toContain("viewpoint_fact");
  db.query("INSERT INTO viewpoint_fact (viewpoint_id, fact_id) VALUES (?, ?)").run(b, other); // linked, but to a Fact this Bullet does not cite
  expect(verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [b] })).map((f) => f.check)).toEqual(["profile-out-of-place"]);
});

test("a quoting viewpoint, an unread-back one or an unconfirmed one never rides on a Bullet, even linked", () => {
  const { db, fact } = withBeliefs();
  db.exec("INSERT INTO party (id, kind, name) VALUES (90, 'person', 'A speaker')");
  db.exec("INSERT INTO artifact (id, kind, title, location) VALUES (90, 'article', 'a talk', 'https://example.com/talk')");
  db.exec("INSERT INTO viewpoint (statement, experience_id, status, readback_id, stance, speaker_party_id, source_artifact_id) VALUES ('quoted line', 1, 'confirmed', 1, 'quoting', 90, 90)");
  const q = vp(db, "quoted line"), none = vp(db, "someone else said so");
  for (const id of [q, none, 2]) db.query("INSERT INTO viewpoint_fact (viewpoint_id, fact_id) VALUES (?, ?)").run(id, fact);
  for (const id of [q, none, 2]) {
    expect(verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [id] })).map((f) => f.check)).toContain("profile-out-of-place");
  }
});

test("a goal or an attribute on a Bullet stays refused beside a linked belief", () => {
  const { db, fact } = withBeliefs();
  const b = vp(db, "clean CRM data beats more tools");
  db.query("INSERT INTO viewpoint_fact (viewpoint_id, fact_id) VALUES (?, ?)").run(b, fact);
  const checks = (extra: object) => verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [b], ...extra })).map((f) => f.check);
  expect(checks({ goals: [1] })).toEqual(["profile-out-of-place"]);
  expect(checks({ attributes: [1] })).toEqual(["profile-out-of-place"]);
});

test("a Bullet with two belief clauses is refused", () => {
  const { db, fact } = withBeliefs();
  const b = vp(db, "clean CRM data beats more tools"), s = vp(db, "saw reps ignore dirty leads");
  db.query("INSERT INTO viewpoint_fact (viewpoint_id, fact_id) VALUES (?, ?), (?, ?)").run(b, fact, s, fact);
  const f = verifyProfile(db, bulletOf({ text: "Connected the CRM by API.", facts: [fact], viewpoints: [b, s] }));
  expect(f.map((x) => x.check)).toEqual(["profile-out-of-place"]);
  expect(f[0].message).toContain("one belief");
});

test("a background-only Skill prints when a Profile statement backs it; a whole-person one still doesn't", () => {
  const db = profiled();
  const cad = addProfileSkill(db, "use CAD software", "programme 5");
  const empathy = addProfileSkill(db, "show empathy", "programme 4.5", { uri: "esco:consider", group: "attitudes and values" });
  db.query("INSERT INTO skill (name, kind, profile_skill_id) VALUES ('CAD', 'skill', ?), ('Customer empathy', 'skill', ?)").run(cad, empathy);
  const groups = [{ label: "Data", items: ["CAD", "Customer empathy"], profileCites: { CAD: { attributes: [1] }, "Customer empathy": { attributes: [1] } } }];
  expect(verifySkills(db, { person: PERSON, sections: [{ type: "skills", groups }] }).map((f) => f.check)).toEqual(["skill-whole-person"]);
  expect(verifyProfile(db, { person: PERSON, sections: [{ type: "skills", groups }] })).toEqual([]);
});

import { summaryLines, bulletLines } from "./verify";
test("the Summary's printed lines are counted up to the next Section heading (Quality bar H4, #1035)", () => {
  expect(summaryLines("Name\nSUMMARY\nline one\nline two\nEXPERIENCE\nElocity")).toBe(2);
  expect(summaryLines("SUMMARY\none\ntwo\nthree\nLEADERSHIP & ACTIVITIES\nx")).toBe(3);
  expect(summaryLines("no summary here")).toBeNull();
  expect(summaryLines("SUMMARY\nline one about\nGTM and\nCRM\nEXPERIENCE\nx")).toBe(3); // an acronym-only line is no heading
});

// ---- Quieter reruns (#1073) ----
test("a figure a Line evidence row backs is not unmatched; an unbacked one still is (#1073 D2, D3)", () => {
  const db = seeded();
  const f = addFact(db, 1, "Connected the CRM by API.");
  withLine(db, { wording: "Connected the CRM by API: 1,340 new contacts", result: "1,340 of them created", precision: "exact" });
  const check = (text: string, on = true) => verifyClaims(db, [{ where: "b", text, facts: [f] }], { lineEvidence: on, claimLimits: false }).map((x) => x.check);
  expect(check("Created 1,340 contacts.")).toEqual([]);
  expect(check("Created 1,341 contacts.")).toEqual(["unmatched-number"]);
  expect(check("Created 1,340 contacts.", false)).toEqual(["unmatched-number"]);
});

test("summarizeProse folds the prose Claim limits into one line and leaves every other finding (#1073 D1, D3)", () => {
  const prose = (w: string) => ({ check: "claim-limit-prose" as const, where: w, message: "check by hand" });
  const other = { check: "claim-limit-pattern" as const, where: "b1", message: "matches" };
  const out = summarizeProse([prose("a"), other, prose("b")]);
  expect(out.map((f) => f.check)).toEqual(["claim-limit-pattern", "claim-limit-prose"]);
  expect(out[1].message).toContain("2 prose Claim limits");
  expect(out[1].message).toContain("--limits");
  expect(summarizeProse([other])).toEqual([other]);
});
