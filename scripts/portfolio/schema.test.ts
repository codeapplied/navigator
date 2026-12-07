// Ports prototypes/context-capture/PROTOTYPE-gates.ts's ~20 assertions onto
// the real schema (scripts/portfolio/schema.ts), plus coverage for what
// changed versus the prototype: the *_source join tables, the weakness kind's
// evidence-free confirm path, and the fact_dependents view.
//
// Unlike the prototype (one shared DB, tests chained in sequence), each test
// gets its own fresh in-memory database, seeded with one experience and one
// chunk, so a failing test can never cascade into unrelated failures.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, createSchema, COMPETENCY_SEED_SQL, schemaStatements } from "./schema";

function freshDb(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Test Co','Tester','2026-01')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'test words')");
  return db;
}

function blocked(fn: () => void): string | null {
  try {
    fn();
    return null;
  } catch (e: any) {
    return e.message as string;
  }
}

test("raw chunk words are never edited", () => {
  const db = freshDb();
  expect(blocked(() => db.exec("UPDATE chunk SET raw_text='changed' WHERE id=1"))).toBeTruthy();
});

test("fact confirm blocked with no read-back", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  expect(blocked(() => db.exec("UPDATE fact SET status='confirmed' WHERE id=1"))).toBeTruthy();
});

test("fact confirms with an unknown owner, date and number precision (#1116 reverses #28)", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE fact SET readback_id=1 WHERE id=1");
  db.exec("INSERT INTO fact_number (fact_id, label) VALUES (1,'n')");
  expect(blocked(() => db.exec("UPDATE fact SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("a date set on a Fact must be well formed; an unset date no longer blocks confirming (#1116)", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement, ownership) VALUES ('s','solo')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE fact SET readback_id=1 WHERE id=1");

  expect(blocked(() => db.exec("UPDATE fact SET happened_precision='exact' WHERE id=1"))).toBeTruthy(); // exact with no date
  expect(blocked(() => db.exec("UPDATE fact SET happened_on='last spring', happened_precision='approx' WHERE id=1"))).toBeTruthy(); // malformed date

  db.exec("UPDATE fact SET happened_on='2026-05', happened_precision='approx' WHERE id=1");
  db.exec("INSERT INTO fact_number (fact_id, label, precision) VALUES (1,'n','approx')");
  expect(blocked(() => db.exec("UPDATE fact SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("fact confirm no longer blocked while a linked number's precision is unknown (#1116)", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES ('s','solo','2026-05','approx')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE fact SET readback_id=1 WHERE id=1");
  db.exec("INSERT INTO fact_number (fact_id, label) VALUES (1,'n')"); // precision defaults to 'unknown'
  expect(blocked(() => db.exec("UPDATE fact SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("not_applicable ownership + within_experience precision confirms with no happened_on", () => {
  const db = freshDb();
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision, readback_id) VALUES ('count fact','not_applicable','within_experience',1)");
  expect(blocked(() => db.exec("UPDATE fact SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("invalid ownership value is rejected by the CHECK constraint", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  expect(blocked(() => db.exec("UPDATE fact SET ownership='boss' WHERE id=1"))).toBeTruthy();
});

test("context confirms with an unknown date (#1116)", () => {
  const db = freshDb();
  db.exec("INSERT INTO context (experience_id, section, body) VALUES (1,'situation','b')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE context SET readback_id=1 WHERE id=1");
  expect(blocked(() => db.exec("UPDATE context SET status='confirmed' WHERE id=1"))).toBeNull();

  db.exec("UPDATE context SET happened_on='2026', happened_precision='approx' WHERE id=1");
  expect(blocked(() => db.exec("UPDATE context SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("a Strength-side attribute (trait/capability/working_style) needs evidence to confirm", () => {
  const db = freshDb();
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1,'trait','ownership','x')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE attribute SET readback_id=1 WHERE id=1");
  expect(blocked(() => db.exec("UPDATE attribute SET status='confirmed' WHERE id=1"))).toBeTruthy();

  db.exec("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote) VALUES (1,1,'test')");
  expect(blocked(() => db.exec("UPDATE attribute SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("a Weakness attribute confirms without evidence (opinion-only, issue #8)", () => {
  const db = freshDb();
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1,'weakness','ownership','x')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE attribute SET readback_id=1 WHERE id=1");
  expect(blocked(() => db.exec("UPDATE attribute SET status='confirmed' WHERE id=1"))).toBeNull();

  const row = db.query("SELECT evidenced FROM builder_attribute WHERE id=1").get() as any;
  expect(row.evidenced).toBe(0); // an opinion-only Weakness is confirmed but stays unevidenced
});

test("competency name must be on the fixed list", () => {
  const db = freshDb();
  expect(blocked(() => db.exec("INSERT INTO attribute (experience_id,kind,competency,statement) VALUES (1,'trait','charisma','x')"))).toBeTruthy();
  expect(blocked(() => db.exec("INSERT INTO attribute (experience_id,kind,competency,statement) VALUES (1,'trait','integrity','x')"))).toBeNull();
});

test("claim limit confirm blocked on an unconfirmed read-back, then allowed once confirmed", () => {
  const db = freshDb();
  db.exec("INSERT INTO readback (chunk_id) VALUES (1)"); // never confirmed
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say, readback_id) VALUES (1,'s','x',1)");
  expect(blocked(() => db.exec("UPDATE claim_limit SET status='confirmed' WHERE id=1"))).toBeTruthy();

  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE claim_limit SET readback_id=2 WHERE id=1");
  expect(blocked(() => db.exec("UPDATE claim_limit SET status='confirmed' WHERE id=1"))).toBeNull();
});

test("told_at (when the story was told) stays separate from happened_on (the career timeline)", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES ('s','solo','2026-05','approx')");
  const row = db.query("SELECT told_at, (SELECT happened_on FROM fact WHERE id=1) h FROM chunk WHERE id=1").get() as any;
  expect(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(row.told_at)).toBe(true);
  expect(row.h).toBe("2026-05");
});

test("fact_source/context_source/claim_limit_source hold each row's per-source quote", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1,1,'first telling')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1,'a correction')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1,2,'corrected telling')");
  const sources = db.query("SELECT quote FROM fact_source WHERE fact_id=1 ORDER BY id").all() as any[];
  expect(sources.map((s) => s.quote)).toEqual(["first telling", "corrected telling"]);
});

test("fact_dependents lists everything that cites a Fact", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO fact_number (fact_id, label) VALUES (1,'n')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1,'2026-09-20T00:00:00Z')");
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say, readback_id) VALUES (1,'s','x',1)");
  db.exec("INSERT INTO claim_limit_fact (claim_limit_id, fact_id) VALUES (1,1)");

  const deps = db.query("SELECT dependent_table FROM fact_dependents WHERE fact_id=1 ORDER BY dependent_table").all() as any[];
  expect(deps.map((d) => d.dependent_table)).toEqual(["claim_limit_fact", "fact_number"]);

  db.exec("INSERT INTO fact (statement) VALUES ('unused')");
  const noDeps = db.query("SELECT * FROM fact_dependents WHERE fact_id=2").all();
  expect(noDeps).toEqual([]);
});

test("builder_experience exposes an experience's org without a confirm gate", () => {
  const db = freshDb();
  const row = db.query("SELECT org FROM builder_experience WHERE id=1").get() as any;
  expect(row.org).toBe("Test Co");
});

test("builder_attribute_evidence exposes a confirmed attribute's evidence, hides an unconfirmed one's", () => {
  const db = freshDb();
  db.exec("INSERT INTO attribute (experience_id, kind, competency, statement) VALUES (1,'weakness','ownership','x')");
  db.exec("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote) VALUES (1,1,'evidence quote')");
  expect(db.query("SELECT * FROM builder_attribute_evidence WHERE attribute_id=1").all()).toEqual([]);

  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE attribute SET readback_id=1, status='confirmed' WHERE id=1");
  const rows = db.query("SELECT quote FROM builder_attribute_evidence WHERE attribute_id=1").all() as any[];
  expect(rows.map((r) => r.quote)).toEqual(["evidence quote"]);
});

test("builder_fact_experience resolves a confirmed Fact to its source chunk's real experience, hides an unconfirmed Fact", () => {
  const db = freshDb();
  db.exec("INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Other Co','Other Role','2025-01')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (2, 'other words')"); // chunk 2, belongs to experience 2

  db.exec("INSERT INTO fact (statement, ownership, happened_on, happened_precision) VALUES ('confirmed thing','solo','2026-01','approx')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1,2,'confirmed thing')"); // sourced from experience 2's chunk
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (2, '2026-09-20T00:00:00Z')");
  db.exec("UPDATE fact SET status='confirmed', readback_id=1 WHERE id=1");

  db.exec("INSERT INTO fact (statement) VALUES ('unconfirmed thing')");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (2,1,'unconfirmed thing')");

  const rows = db.query("SELECT fact_id, experience_id FROM builder_fact_experience ORDER BY fact_id").all() as any[];
  expect(rows).toEqual([{ fact_id: 1, experience_id: 2 }]); // attributed to chunk 2's real owner (experience 2), not experience 1
});

test("artifact confirm blocked until own_work is answered, then allowed", () => {
  const db = freshDb();
  db.exec("INSERT INTO artifact (experience_id, kind, title, location) VALUES (1,'video','Film','https://example.com/v')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  expect(blocked(() => db.exec("UPDATE artifact SET status='confirmed', readback_id=1 WHERE id=1"))).toBeTruthy();
  db.exec("UPDATE artifact SET own_work=1 WHERE id=1");
  expect(blocked(() => db.exec("UPDATE artifact SET status='confirmed', readback_id=1 WHERE id=1"))).toBeNull();
});

test("artifact confirm blocked with no confirmed read-back", () => {
  const db = freshDb();
  db.exec("INSERT INTO artifact (experience_id, kind, title, location, own_work) VALUES (1,'video','Film','https://example.com/v',1)");
  expect(blocked(() => db.exec("UPDATE artifact SET status='confirmed' WHERE id=1"))).toBeTruthy();
});

test("builder_linkable_artifact shows only confirmed, public, own-work Artifacts", () => {
  const db = freshDb();
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  db.exec(`INSERT INTO artifact (experience_id, kind, title, location, public, own_work) VALUES
    (1,'repo','mine and public','https://github.com/x/a',1,1),
    (1,'file','mine and private','inbox/deck.pdf',0,1),
    (1,'repo','public fork','https://github.com/x/fork',1,0),
    (1,'repo','unconfirmed','https://github.com/x/b',1,1)`);
  db.exec("UPDATE artifact SET status='confirmed', readback_id=1 WHERE id IN (1,2,3)");
  const titles = (db.query("SELECT title FROM builder_linkable_artifact").all() as { title: string }[]).map((r) => r.title);
  expect(titles).toEqual(["mine and public"]);
});

test("experience_party confirm needs a confirmed read-back; builder_party shows it with the party's name", () => {
  const db = freshDb();
  db.exec("INSERT INTO party (kind, name) VALUES ('person','Prof. Sanjeev G')");
  db.exec("INSERT INTO experience_party (experience_id, party_id, role) VALUES (1,1,'mentor')");
  expect(blocked(() => db.exec("UPDATE experience_party SET status='confirmed' WHERE id=1"))).toBeTruthy();
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  db.exec("UPDATE experience_party SET status='confirmed', readback_id=1 WHERE id=1");
  expect(db.query("SELECT name, role, kind FROM builder_party").get()).toEqual({ name: "Prof. Sanjeev G", role: "mentor", kind: "person" });
});

test("builder_skill lists a Skill or Tool only once it is linked to a confirmed Fact", () => {
  const db = freshDb();
  db.exec("INSERT INTO skill (name, kind) VALUES ('Pipedrive','tool'), ('CRM data hygiene','skill')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('s','solo','within_experience')");
  db.exec("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1,1)");
  expect(db.query("SELECT * FROM builder_skill").all()).toEqual([]);
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  db.exec("UPDATE fact SET status='confirmed', readback_id=1 WHERE id=1");
  expect(db.query("SELECT name, kind, fact_id FROM builder_skill").all()).toEqual([{ name: "Pipedrive", kind: "tool", fact_id: 1 }]);
});

test("skill.kind and chunk.provenance reject values outside their lists", () => {
  const db = freshDb();
  expect(blocked(() => db.exec("INSERT INTO skill (name, kind) VALUES ('x','language')"))).toBeTruthy();
  expect(blocked(() => db.exec("INSERT INTO chunk (experience_id, raw_text, provenance) VALUES (1,'w','hearsay')"))).toBeTruthy();
  expect((db.query("SELECT provenance FROM chunk WHERE id=1").get() as any).provenance).toBe("unknown");
});

test("fact.kind is optional and limited to its list", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('no kind yet')");
  db.exec("INSERT INTO fact (statement, kind) VALUES ('a record', 'recognition')");
  expect(blocked(() => db.exec("INSERT INTO fact (statement, kind) VALUES ('x', 'vibe')"))).toBeTruthy();
});

test("row_history accepts automatic insert/update/delete entries with no reply text", () => {
  const db = freshDb();
  db.exec("INSERT INTO row_history (table_name, row_id, action, after_json) VALUES ('tag', 1, 'insert', '{}')");
  expect(blocked(() => db.exec("INSERT INTO row_history (table_name, row_id, action) VALUES ('tag', 1, 'rename')"))).toBeTruthy();
});

test("write_context holds at most one row", () => {
  const db = freshDb();
  db.exec("INSERT INTO write_context (id, reply_text) VALUES (1, 'yes')");
  expect(blocked(() => db.exec("INSERT INTO write_context (id, reply_text) VALUES (2, 'no')"))).toBeTruthy();
});

test("schemaStatements returns every CREATE statement in order, and replaying them rebuilds the same schema", () => {
  const statements = schemaStatements();
  const names = statements.map((s) => s.name);
  expect(names).toContain("chunk_immutable");
  expect(names).toContain("artifact_confirm_gate");
  expect(names.indexOf("experience")).toBeLessThan(names.indexOf("builder_experience"));
  expect(statements.find((s) => s.name === "fact_confirm_gate")!.sql.trimEnd().endsWith("END;")).toBe(true);

  const replayed = new Database(":memory:");
  for (const s of statements) replayed.exec(s.sql);
  const direct = new Database(":memory:");
  direct.exec(SCHEMA_SQL);
  const all = (d: Database) => d.query("SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all();
  expect(all(replayed)).toEqual(all(direct));
});

test("viewpoint and goal confirm only through a confirmed read-back; their builder views show confirmed rows only", () => {
  const db = freshDb();
  db.exec("INSERT INTO viewpoint (statement, experience_id) VALUES ('automate the manual, not the important', 1)");
  db.exec("INSERT INTO goal (kind, statement) VALUES ('learn', 'build a sales playbook')");
  expect(blocked(() => db.exec("UPDATE viewpoint SET status='confirmed' WHERE id=1"))).toBeTruthy();
  expect(blocked(() => db.exec("UPDATE goal SET status='confirmed' WHERE id=1"))).toBeTruthy();
  expect(db.query("SELECT * FROM builder_viewpoint").all()).toEqual([]);
  expect(db.query("SELECT * FROM builder_goal").all()).toEqual([]);
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-27T00:00:00Z')");
  db.exec("UPDATE viewpoint SET status='confirmed', readback_id=1 WHERE id=1");
  db.exec("UPDATE goal SET status='confirmed', readback_id=1 WHERE id=1");
  expect((db.query("SELECT statement FROM builder_viewpoint").get() as any).statement).toBe("automate the manual, not the important");
  expect(db.query("SELECT kind, progress FROM builder_goal").get()).toEqual({ kind: "learn", progress: "open" });
  expect(blocked(() => db.exec("INSERT INTO goal (kind, statement) VALUES ('wish', 'x')"))).toBeTruthy();
});

test("viewpoint stance is saw, believe or quoting (no did); quoting needs a speaker and a source; builder_viewpoint shows them", () => {
  const db = freshDb();
  db.exec("INSERT INTO party (kind, name) VALUES ('person', 'April Dunford')");
  db.exec("INSERT INTO artifact (kind, title, location) VALUES ('article', 'Obviously Awesome', 'https://example.com/book')");
  db.exec("INSERT INTO viewpoint (statement) VALUES ('no stance yet')");
  expect((db.query("SELECT stance FROM viewpoint WHERE id=1").get() as any).stance).toBeNull();
  expect(blocked(() => db.exec("INSERT INTO viewpoint (statement, stance) VALUES ('x', 'did')"))).toBeTruthy();
  db.exec("INSERT INTO viewpoint (statement, stance) VALUES ('saw it', 'saw'), ('my view', 'believe')");
  expect(blocked(() => db.exec("INSERT INTO viewpoint (statement, stance) VALUES ('q', 'quoting')"))).toContain("quoting needs a speaker and a source");
  expect(blocked(() => db.exec("INSERT INTO viewpoint (statement, stance, speaker_party_id) VALUES ('q', 'quoting', 1)"))).toContain("quoting needs a speaker and a source");
  expect(blocked(() => db.exec("UPDATE viewpoint SET stance='quoting' WHERE id=1"))).toContain("quoting needs a speaker and a source");
  db.exec("INSERT INTO viewpoint (statement, stance, speaker_party_id, source_artifact_id) VALUES ('positioning comes first', 'quoting', 1, 1)");
  expect(blocked(() => db.exec("UPDATE viewpoint SET source_artifact_id=NULL WHERE stance='quoting'"))).toContain("quoting needs a speaker and a source");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-12-02T00:00:00Z')");
  db.exec("UPDATE viewpoint SET status='confirmed', readback_id=1 WHERE stance='quoting'");
  expect(db.query("SELECT statement, stance, speaker_party_id, source_artifact_id FROM builder_viewpoint").get()).toEqual({
    statement: "positioning comes first", stance: "quoting", speaker_party_id: 1, source_artifact_id: 1,
  });
});

test("viewpoint endorsement is agree, partly, curious or reject, NULL until read back; agree and partly need a confirmed read-back (#1104)", () => {
  const db = freshDb();
  db.exec("INSERT INTO viewpoint (statement) VALUES ('a'), ('b'), ('c')");
  expect((db.query("SELECT endorsement FROM viewpoint WHERE id=1").get() as any).endorsement).toBeNull();
  expect(blocked(() => db.exec("UPDATE viewpoint SET endorsement='love' WHERE id=1"))).toBeTruthy();
  // curious and reject are the job seeker's stance, not a claim made on their behalf: no gate
  db.exec("UPDATE viewpoint SET endorsement='curious' WHERE id=1");
  db.exec("UPDATE viewpoint SET endorsement='reject' WHERE id=2");
  // agree and partly wait for the Read-back
  expect(blocked(() => db.exec("UPDATE viewpoint SET endorsement='agree' WHERE id=3"))).toContain("endorsement needs a confirmed read-back");
  expect(blocked(() => db.exec("UPDATE viewpoint SET endorsement='partly' WHERE id=3"))).toContain("endorsement needs a confirmed read-back");
  expect(blocked(() => db.exec("INSERT INTO viewpoint (statement, endorsement) VALUES ('d', 'agree')"))).toContain("endorsement needs a confirmed read-back");
  db.exec("INSERT INTO readback (chunk_id) VALUES (1)");
  db.exec("UPDATE viewpoint SET readback_id=1 WHERE id=3");
  expect(blocked(() => db.exec("UPDATE viewpoint SET endorsement='agree' WHERE id=3"))).toContain("endorsement needs a confirmed read-back");
  db.exec("UPDATE readback SET confirmed_at='2026-12-03T00:00:00Z' WHERE id=1");
  db.exec("UPDATE viewpoint SET endorsement='agree' WHERE id=3");
  // a Read-back that is later unlinked can't leave an agree standing on a new row of the same viewpoint
  expect(blocked(() => db.exec("UPDATE viewpoint SET readback_id=NULL WHERE id=3"))).toContain("endorsement needs a confirmed read-back");
  db.exec("UPDATE viewpoint SET status='confirmed' WHERE id=3");
  expect(db.query("SELECT endorsement FROM builder_viewpoint").all()).toEqual([{ endorsement: "agree" }]);
});

test("viewpoint_source takes a locator, a timestamp or paragraph in its source (#1104)", () => {
  const db = freshDb();
  db.exec("INSERT INTO viewpoint (statement) VALUES ('v')");
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote) VALUES (1, 1, 'no locator')");
  expect((db.query("SELECT locator FROM viewpoint_source WHERE id=1").get() as any).locator).toBeNull();
  db.exec("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote, locator) VALUES (1, 1, 'with', '00:41:12')");
  expect((db.query("SELECT locator FROM viewpoint_source WHERE id=2").get() as any).locator).toBe("00:41:12");
});

test("fact_dependents includes a viewpoint that cites the Fact", () => {
  const db = freshDb();
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO viewpoint (statement) VALUES ('v')");
  db.exec("INSERT INTO viewpoint_fact (viewpoint_id, fact_id) VALUES (1, 1)");
  expect(db.query("SELECT dependent_table FROM fact_dependents WHERE fact_id = 1").all()).toEqual([{ dependent_table: "viewpoint_fact" }]);
});

test("createSchema builds the same schema as SCHEMA_SQL run bare, with foreign keys on", () => {
  const built = new Database(":memory:");
  createSchema(built);
  const bare = new Database(":memory:");
  bare.exec(SCHEMA_SQL);
  const all = (d: Database) => d.query("SELECT type, name, sql FROM sqlite_master ORDER BY name").all();
  expect(all(built)).toEqual(all(bare));
  expect(built.query("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
});

test("evidence (#754): each kind needs its target, and no builder view shows it", () => {
  const db = freshDb();
  const row = (kind: string, fact: string, exp: string) =>
    `INSERT INTO evidence (kind, fact_id, experience_id, source, read_on, shows, made_by_job_seeker) VALUES ('${kind}', ${fact}, ${exp}, 'src', '2026-11-04', 'x', 'unknown')`;
  expect(blocked(() => db.exec(row("role", "NULL", "NULL")))).toMatch(/CHECK/);
  expect(blocked(() => db.exec(row("programme", "NULL", "1")))).toMatch(/CHECK/);
  expect(blocked(() => db.exec(row("role", "NULL", "1")))).toBeNull();
  expect(blocked(() => db.exec(row("outcome", "NULL", "NULL")))).toBeNull();
  expect(blocked(() => db.exec("UPDATE evidence SET made_by_job_seeker = 'maybe'"))).toMatch(/CHECK/);
  const viewSql = schemaStatements().filter((s) => s.name.startsWith("builder_")).map((s) => s.sql).join("\n");
  expect(viewSql).not.toMatch(/\b(FROM|JOIN) evidence\b/);
});

test("benchmark needs its source and links to no fact (#1116 D4: an outside figure is never the job seeker's own result)", () => {
  const db = freshDb();
  const cols = (db.query("PRAGMA table_info(benchmark)").all() as { name: string; notnull: number }[]);
  expect(cols.filter((c) => c.notnull).map((c) => c.name).sort()).toEqual(["claim", "fetched_on", "source_date", "source_name", "source_url"].sort());
  expect(cols.map((c) => c.name).filter((n) => /fact/.test(n))).toEqual([]);
  expect(db.query("SELECT 1 FROM pragma_foreign_key_list('benchmark') WHERE \"table\" IN ('fact','fact_number')").get()).toBeNull();
  expect(blocked(() => db.exec("INSERT INTO benchmark (claim) VALUES ('x')"))).toBeTruthy();
  db.exec("INSERT INTO benchmark (claim, source_name, source_url, source_date) VALUES ('c','s','https://x.test','2026')");
  expect((db.query("SELECT fetched_on FROM benchmark").get() as any).fetched_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
