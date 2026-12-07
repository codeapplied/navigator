import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema, COMPETENCY_SEED_SQL } from "./schema";
import { levelOf, reread, check, gaps, implied, trace, candidates, traits, abilityLevels, checkAbilities } from "./profile";

const r = (kind: string, level: number, evidence_id = 1, verdict: string | null = null) => ({ kind, level, evidence_id, verdict });

test("one kind alone, however many rows, sets no level", () => {
  const got = levelOf([r("role", 4, 1), r("role", 4, 2), r("role", 5, 3)]);
  expect(got.status).toBe("single_source");
  expect(got.level).toBeNull();
});

test("two kinds stand at the higher level both support, not an average", () => {
  const got = levelOf([r("programme", 6, 1), r("outcome", 5, 2), r("outcome", 5.5, 4), r("role", 3, 3)]);
  expect(got.status).toBe("stands");
  expect(got.level).toBe(5);
  expect(got.start_level).toBe(6);
  expect(got.gap).toBeNull();
});

test("a top kind more than 1 level above the standing level is a gap", () => {
  const got = levelOf([r("programme", 6, 1), r("role", 3.12, 2)]);
  expect(got.level).toBe(3.12);
  expect(got.gap).toMatch(/programme 6/);
});

test("a gap within 1 level is agreement", () => {
  expect(levelOf([r("programme", 5, 1), r("role", 4, 2)]).gap).toBeNull();
});

test("a struck reading is ignored; a kept one ends its gap", () => {
  expect(levelOf([r("programme", 6, 1, "struck"), r("role", 3, 2)]).status).toBe("single_source");
  expect(levelOf([r("programme", 6, 1, "kept"), r("role", 3, 2)]).gap).toBeNull();
});

test("own work counts at the level two files reach; one file alone sets no level (#989 D2)", () => {
  const one = levelOf([r("role", 3, 1), r("outcome", 5, 2)]);
  expect(one).toMatchObject({ status: "single_source", level: null, kinds: "role 3, outcome 5 (1 file)" });
  const two = levelOf([r("role", 3, 1), r("outcome", 5, 2), r("outcome", 4.5, 3), r("outcome", 3.5, 4)]);
  expect(two).toMatchObject({ status: "stands", level: 3, kinds: "outcome 4.5, role 3" });
  expect(levelOf([r("programme", 5, 1), r("outcome", 5, 2), r("outcome", 4, 3)]).level).toBe(4);
});

test("two readings of one file are one file; a struck file doesn't count toward the two (#989 D2)", () => {
  expect(levelOf([r("role", 3, 1), r("outcome", 5, 2), r("outcome", 4, 2)]).status).toBe("single_source");
  expect(levelOf([r("role", 3, 1), r("outcome", 5, 2), r("outcome", 4, 3, "struck")]).status).toBe("single_source");
});

function fixture(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec(`
    INSERT INTO experience (kind, org, title, start_date) VALUES ('job','Co','Analyst','2026-01');
    INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'w');
    INSERT INTO fact (statement) VALUES ('Completed a writing course');
    INSERT INTO evidence (kind, fact_id, source, read_on, shows, made_by_job_seeker) VALUES ('programme', 1, 'u', '2026-11-04', 'x', 'unknown');
    INSERT INTO evidence (kind, experience_id, source, read_on, shows, made_by_job_seeker) VALUES ('role', 1, 'u', '2026-11-04', 'x', 'unknown');
    INSERT INTO evidence (kind, source, read_on, shows, made_by_job_seeker) VALUES ('outcome', 'p', '2026-11-04', 'x', 'yes');
    INSERT INTO evidence (kind, source, read_on, shows, made_by_job_seeker) VALUES ('outcome', 'q', '2026-11-04', 'x', 'yes');
    INSERT INTO esco_entry (uri, label, kind, read_on) VALUES ('esco:w', 'write reports', 'skill', '2026-11-04');
    INSERT INTO onet_anchor VALUES ('2.A.1.c', 'Writing', 2, 'Write down an order', 's'), ('2.A.1.c', 'Writing', 4, 'Write an email to staff', 's'), ('2.A.1.c', 'Writing', 6, 'Write a novel', 's');
    INSERT INTO profile_skill (name, esco_uri, onet_id) VALUES ('write reports', 'esco:w', '2.A.1.c');
    INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (1, 1, 5, 'course', '2026-11-04'), (2, 1, 4.12, 'role', '2026-11-04');
    INSERT INTO skill_style (profile_skill_id, reading, by) VALUES (1, 'drafts before polishing', 'agent');
  `);
  return db;
}

test("reread saves the level, its O*NET example task and the move from the degree's estimate", () => {
  const db = fixture();
  const moved = reread(db, "2026-11-04");
  expect(moved).toHaveLength(1);
  const lvl = db.query("SELECT * FROM skill_level").get() as any;
  expect(lvl).toMatchObject({ status: "stands", start_level: 5, level: 4.12, evidence_ids: "1,2" });
  expect(lvl.anchor).toBe("Nearest O*NET example (level 4): Write an email to staff");
  const move = db.query("SELECT * FROM skill_level_move").get() as any;
  expect(move).toMatchObject({ from_level: 5, to_level: 4.12, to_status: "stands" });
  expect(move.reason).toMatch(/programme 5.*role 4\.12/);
  expect(check(db)).toEqual([]);
});

test("reread with nothing new moves nothing; new evidence moves the level and says why", () => {
  const db = fixture();
  reread(db, "2026-11-04");
  expect(reread(db, "2026-11-05")).toHaveLength(0);
  db.exec("INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (3, 1, 6, 'report', '2026-11-05')");
  expect(reread(db, "2026-11-05")).toHaveLength(0);
  db.exec("INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (4, 1, 5.5, 'second report', '2026-11-05')");
  const moved = reread(db, "2026-11-05");
  expect(moved).toHaveLength(1);
  expect(moved[0]).toMatchObject({ from_level: 4.12, to_level: 5 });
  expect(moved[0].reason).toMatch(/second-best file/);
  expect((db.query("SELECT count(*) n FROM skill_level_move").get() as any).n).toBe(2);
  expect(check(db)).toEqual([]);
});

test("gaps lists readings still waiting on strike or keep; check flags a level with one kind", () => {
  const db = fixture();
  db.exec("UPDATE skill_reading SET level = 6.5 WHERE id = 1");
  reread(db, "2026-11-04");
  expect(gaps(db)).toHaveLength(1);
  db.exec("UPDATE skill_level SET kinds = 'role 4.12', evidence_ids = '2'");
  expect(check(db).join()).toMatch(/write reports/);
});

test("check flags a skill with no working-style record", () => {
  const db = fixture();
  reread(db, "2026-11-04");
  expect(check(db)).toEqual([]);
  db.exec("DELETE FROM skill_style");
  expect(check(db)).toEqual(["write reports: no working-style record"]);
});

test("a degree and a role only imply a skill; an outcome reading lifts it to own work, and trace shows it (#756)", () => {
  const db = fixture();
  reread(db, "2026-11-05");
  expect(implied(db).map((x) => x.name)).toEqual(["write reports"]);
  db.exec(`INSERT INTO skill (name, kind, profile_skill_id) VALUES ('Report writing', 'skill', 1);
    INSERT INTO skill (name, kind) VALUES ('Pipedrive', 'tool');
    INSERT INTO skill_fact VALUES (2, 1);`);
  const content = { sections: [{ type: "skills", groups: [{ label: "Ops", items: ["Report writing", "Pipedrive", "Excel"] }] }] };
  expect(trace(db, content).map((t) => t.tier)).toEqual(["c: background only", "no confirmed Fact", "not in the Portfolio"]);
  db.exec("INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (3, 1, 4, 'own report', '2026-11-05')");
  reread(db, "2026-11-05");
  expect(implied(db)).toEqual([]);
  expect(trace(db, content)[0]).toMatchObject({ tier: "own work, no linked Fact", evidence: ["4 own report (p)"] });
  // a linked confirmed Fact is what prints it (Quality bar H7, #1056)
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-12-01')");
  db.exec("UPDATE fact SET status = 'confirmed', readback_id = 1, ownership = 'solo', happened_precision = 'within_experience' WHERE id = 1");
  db.exec("INSERT INTO skill_fact VALUES (1, 1)");
  expect(trace(db, content)[0]?.tier).toBe("a: linked Fact");
});

test("candidates lists an own-work skill no Resume Skill names, until one does (#756)", () => {
  const db = fixture();
  db.exec("INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (3, 1, 4.5, 'own report', '2026-11-05')");
  reread(db, "2026-11-05");
  expect(candidates(db)).toEqual([{ name: "write reports", level: 4.12, kinds: "programme 5, role 4.12, outcome 4.5 (1 file)", work_rows: 1, whole_person: null }]);
  db.exec("INSERT INTO skill (name, kind, profile_skill_id) VALUES ('Business writing', 'skill', 1)");
  expect(candidates(db)).toEqual([]);
});

test("an outcome the job seeker did not make counts for nothing; unknown and yes still count (#772)", () => {
  const db = fixture();
  db.exec("INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (3, 1, 6, 'report', '2026-11-05')");
  db.exec("UPDATE evidence SET made_by_job_seeker = 'no' WHERE id = 3");
  reread(db, "2026-11-05");
  expect(db.query("SELECT kinds FROM skill_level").get()).toEqual({ kinds: "programme 5, role 4.12" });
  expect(candidates(db)).toEqual([]);
  expect(trace(db, { sections: [{ type: "skills", groups: [{ label: "x", items: ["Report writing"] }] }] })[0]?.evidence ?? []).toEqual([]);
  db.exec("UPDATE evidence SET made_by_job_seeker = 'yes' WHERE id = 3");
  db.exec("UPDATE skill_reading SET level = 7 WHERE id = 3");
  db.exec("INSERT INTO skill_reading (evidence_id, profile_skill_id, level, reason, read_on) VALUES (4, 1, 6.5, 'report two', '2026-11-05')");
  reread(db, "2026-11-05");
  expect(gaps(db).map((g: any) => g.evidence_id)).toEqual([3, 4]);
  db.exec("UPDATE evidence SET made_by_job_seeker = 'no' WHERE id = 3;");
  reread(db, "2026-11-05");
  expect(gaps(db)).toEqual([]);
  expect((db.query("SELECT kinds FROM skill_level").get() as any).kinds).toMatch(/outcome 6.5 \(1 file\)/);
  db.exec("UPDATE evidence SET made_by_job_seeker = 'unknown' WHERE id = 3");
  reread(db, "2026-11-05");
  expect((db.query("SELECT kinds FROM skill_level").get() as any).kinds).toMatch(/outcome 6.5,/);
  expect(check(db)).toEqual([]);
});

// Traits and abilities (#778)
function traitDb(): Database {
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec(`
    INSERT INTO experience (kind, org, title, start_date) VALUES ('job','A','x','2026-01'), ('job','B','y','2026-01'), ('job','C','z','2026-01');
    INSERT INTO chunk (experience_id, raw_text) VALUES (1,'w'), (2,'w'), (3,'w');
    INSERT INTO attribute (experience_id, kind, competency, statement, status) VALUES
      (1,'trait','leadership','led a','confirmed'), (2,'trait','leadership','led b','confirmed'), (3,'trait','leadership','led c','inferred'),
      (1,'trait','communication','pitched','confirmed');
  `);
  return db;
}
const ev = (db: Database, attr: number, chunk: number, quote: string, ability: string | null, level: number | null, approved = 0) =>
  db.query("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote, ability, level, level_reason, approved) VALUES (?,?,?,?,?,?,?)")
    .run(attr, chunk, quote, ability, level, level === null ? null : "r", approved);

test("trait view counts distinct episodes and settings, yours apart from my reading", () => {
  const db = traitDb();
  ev(db, 1, 1, "q1", null, null); ev(db, 1, 1, "q1", null, null); ev(db, 2, 2, "q2", null, null); ev(db, 3, 3, "q3", null, null);
  const lead = traits(db).find((t) => t.competency === "leadership")!;
  expect(lead).toEqual({ competency: "leadership", yours_episodes: 2, reading_episodes: 1, settings: 3 });
});

test("an ability stands at the second-highest rating with 3 episodes in 2 settings", () => {
  const db = traitDb();
  ev(db, 1, 1, "q1", "leading", 3); ev(db, 2, 2, "q2", "leading", 5); ev(db, 3, 3, "q3", "leading", 4);
  const a = abilityLevels(db).find((x) => x.ability === "leading")!;
  expect(a.level).toBe(4);
});

test("too few episodes or one setting gives no level", () => {
  const db = traitDb();
  ev(db, 1, 1, "q1", "persuasion", 5); ev(db, 1, 1, "q2", "persuasion", 4); ev(db, 1, 1, "q3", "persuasion", 6);
  expect(abilityLevels(db).find((x) => x.ability === "persuasion")!.level).toBeNull();
  ev(db, 2, 2, "q4", "leading", 5); ev(db, 2, 2, "q5", "leading", 5);
  expect(abilityLevels(db).find((x) => x.ability === "leading")!.level).toBeNull();
});

test("learning from experience counts only approved descriptions", () => {
  const db = traitDb();
  ev(db, 1, 1, "q1", "learning_from_experience", 3, 1); ev(db, 2, 2, "q2", "learning_from_experience", 5, 1); ev(db, 3, 3, "q3", "learning_from_experience", 4);
  let a = abilityLevels(db).find((x) => x.ability === "learning_from_experience")!;
  expect(a.level).toBeNull();
  expect(a.pending).toBe(1);
  db.exec("UPDATE attribute_evidence SET approved = 1");
  a = abilityLevels(db).find((x) => x.ability === "learning_from_experience")!;
  expect(a.level).toBe(4);
});

test("a rating needs ability, level and reason together", () => {
  const db = traitDb();
  ev(db, 1, 1, "q1", "leading", 3);
  expect(checkAbilities(db)).toEqual([]);
  db.exec("INSERT INTO attribute_evidence (attribute_id, chunk_id, quote, level) VALUES (1, 1, 'bad', 3)");
  expect(checkAbilities(db)).toHaveLength(1);
});
