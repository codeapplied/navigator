// Brings the live navigator.db (scripts/data-dir.ts) up to scripts/documents/schema.ts: rebuilds
// applications with the 'prospect' status and the job_url rule, and creates
// sent_document, then adds its section_survey column, rebuilds it so a row
// can belong to a Proposal or a platform profile (freelance spec, decision
// 13), adds its requirement_map column, adds profile.languages
// (decision 16), the optional form fields pronouns, gender, race,
// hispanic_latino, veteran_status and sms_consent (#984), adds review_choices (#230), and creates the job-needs
// tally's posting_share and posting_need (#234), and the target-role
// map's market_code, market_posting and market_need (#710), and market_review
// for the batches the job seeker reviews (#714), and the Question bank's
// question and answer_version (#981). SQLite can't alter a
// CHECK, so applications is rebuilt by the documented 12-step procedure
// (foreign keys off, copy, drop, rename, foreign_key_check). Idempotent: a
// current db returns [] and is left untouched.
//
// Run: bun scripts/documents/migrate.ts   (backs up to the data folder's backups/ first)
import { Database } from "bun:sqlite";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, assertNothingRemoved, openDb, schemaSnapshot } from "../data-dir";
import { APPLICATIONS_JOB_URL_CHECK, APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, JOB_NEEDS_SQL, MARKET_REVIEW_SQL, NEED_DROPPED_SQL, JOB_SCORECARD_SQL, MARKET_SQL, QUESTION_BANK_SQL, SENT_DOCUMENT_SQL } from "./schema";

const APPLICATION_COLUMNS =
  "id, job_url, apply_url, company, job_title, location, ats, source, status, skip_reason, applied_at, resume_path, salary_asked, notes, created_at, updated_at";

export function migrate(db: Database): string[] {
  const apps = db.query("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'applications'").get() as { sql: string } | null;
  if (!apps) throw new Error("navigator.db has no applications table");
  const done: string[] = [];
  const before = schemaSnapshot(db);
  db.exec("PRAGMA foreign_keys = OFF"); // can't change inside a transaction
  try {
    db.transaction(() => {
      if (!apps.sql.includes(APPLICATIONS_JOB_URL_CHECK)) {
        db.exec(APPLICATIONS_SQL.replace("CREATE TABLE applications", "CREATE TABLE applications_new"));
        db.exec(`INSERT INTO applications_new (${APPLICATION_COLUMNS}) SELECT ${APPLICATION_COLUMNS} FROM applications`);
        db.exec("DROP TABLE applications"); // takes applications_touch with it
        db.exec("ALTER TABLE applications_new RENAME TO applications");
        db.exec(APPLICATIONS_TOUCH_SQL);
        done.push(apps.sql.includes("'prospect'") ? "applications: job_url required only when applied" : "applications: added status 'prospect'");
      }
      const appColumns = db.query("PRAGMA table_info(applications)").all() as { name: string }[];
      if (!appColumns.some((c) => c.name === "company_url")) {
        db.exec("ALTER TABLE applications ADD COLUMN company_url TEXT");
        done.push("applications: added company_url");
      }
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sent_document'").get()) {
        for (const sql of SENT_DOCUMENT_SQL) db.exec(sql);
        done.push("created sent_document");
      }
      const columns = db.query("PRAGMA table_info(sent_document)").all() as { name: string }[];
      if (!columns.some((c) => c.name === "section_survey")) {
        db.exec("ALTER TABLE sent_document ADD COLUMN section_survey TEXT");
        db.exec("DROP TRIGGER sent_document_frozen"); // re-created to freeze the new column too
        db.exec(SENT_DOCUMENT_SQL.find((sql) => sql.includes("TRIGGER sent_document_frozen"))!);
        done.push("sent_document: added section_survey");
      }
      if (!(db.query("PRAGMA table_info(sent_document)").all() as { name: string }[]).some((c) => c.name === "proposal_id")) {
        // The kind CHECK and application_id's NOT NULL can't be altered: rebuild.
        const kept = (db.query("PRAGMA table_info(sent_document)").all() as { name: string }[]).map((c) => c.name).join(", ");
        db.exec(SENT_DOCUMENT_SQL[0].replace("CREATE TABLE sent_document (", "CREATE TABLE sent_document_new ("));
        db.exec(`INSERT INTO sent_document_new (${kept}) SELECT ${kept} FROM sent_document`);
        db.exec("DROP TABLE sent_document"); // takes its triggers with it
        db.exec("ALTER TABLE sent_document_new RENAME TO sent_document");
        for (const sql of SENT_DOCUMENT_SQL.slice(1)) db.exec(sql);
        done.push("sent_document: can belong to a Proposal or a platform profile");
      }
      if (!(db.query("PRAGMA table_info(sent_document)").all() as { name: string }[]).some((c) => c.name === "requirement_map")) {
        db.exec("ALTER TABLE sent_document ADD COLUMN requirement_map TEXT");
        db.exec("DROP TRIGGER sent_document_frozen"); // re-created to freeze the new column too
        db.exec(SENT_DOCUMENT_SQL.find((sql) => sql.includes("TRIGGER sent_document_frozen"))!);
        done.push("sent_document: added requirement_map");
      }
      if (!(db.query("PRAGMA table_info(sent_document)").all() as { name: string }[]).some((c) => c.name === "review_choices")) {
        db.exec("ALTER TABLE sent_document ADD COLUMN review_choices TEXT");
        db.exec("DROP TRIGGER sent_document_frozen"); // re-created to freeze the new column too
        db.exec(SENT_DOCUMENT_SQL.find((sql) => sql.includes("TRIGGER sent_document_frozen"))!);
        done.push("sent_document: added review_choices");
      }
      const profile = db.query("PRAGMA table_info(profile)").all() as { name: string }[];
      if (profile.length && !profile.some((c) => c.name === "languages")) {
        db.exec("ALTER TABLE profile ADD COLUMN languages TEXT"); // JSON: [{language, level}], as the job seeker gave them
        done.push("profile: added languages");
      }
      // Optional form fields, as the job seeker answered them on a form (#984): reused on later forms, never guessed
      // remote_ok and contractor_ok: the job seeker's answers on working remotely and as a contractor (#1138)
      const formColumns = ["pronouns", "gender", "race", "hispanic_latino", "veteran_status", "sms_consent", "remote_ok", "contractor_ok"];
      const missing = formColumns.filter((c) => profile.length && !profile.some((p) => p.name === c));
      for (const c of missing) db.exec(`ALTER TABLE profile ADD COLUMN ${c} TEXT`);
      if (missing.length) done.push(`profile: added ${missing.join(", ")}`);
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'posting_share'").get()) {
        for (const sql of JOB_NEEDS_SQL) db.exec(sql);
        done.push("created posting_share and posting_need");
      }
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'need_dropped'").get()) {
        db.exec(NEED_DROPPED_SQL);
        done.push("created need_dropped");
      }
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'market_posting'").get()) {
        for (const sql of MARKET_SQL) db.exec(sql);
        done.push("created market_code, market_posting and market_need");
      }
      const market = db.query("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'market_posting'").get() as { sql: string };
      if (!market.sql.includes("share_id     INTEGER UNIQUE")) {
        // First version (#710) required a link and text, and let a Share in twice: rebuild, keeping every row.
        const kept = (db.query("PRAGMA table_info(market_posting)").all() as { name: string }[]).map((c) => c.name).join(", ");
        db.exec(MARKET_SQL[1].replace("CREATE TABLE market_posting (", "CREATE TABLE market_posting_new ("));
        db.exec(`INSERT INTO market_posting_new (${kept}) SELECT ${kept} FROM market_posting`);
        db.exec("DROP TABLE market_posting");
        db.exec("ALTER TABLE market_posting_new RENAME TO market_posting");
        done.push("market_posting: screenshot and mention Shares allowed, a Share counted once");
      }
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'market_review'").get()) {
        db.exec(MARKET_REVIEW_SQL);
        done.push("created market_review");
      }
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'question'").get()) {
        for (const sql of QUESTION_BANK_SQL) db.exec(sql);
        done.push("created question and answer_version");
      }
      if (!db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'job_scorecard'").get()) {
        db.exec(JOB_SCORECARD_SQL);
        done.push("created job_scorecard");
      }
      const versionColumns = (db.query("PRAGMA table_info(answer_version)").all() as { name: string }[]).map((c) => c.name);
      for (const [column, type] of [["adjective_count", "INTEGER"], ["review", "TEXT"]]) {
        if (!versionColumns.includes(column)) {
          db.exec(`ALTER TABLE answer_version ADD COLUMN ${column} ${type}`);
          done.push(`answer_version: added ${column}`);
        }
      }
      assertNothingRemoved(before, db);
      const broken = db.query("PRAGMA foreign_key_check").all();
      if (broken.length) throw new Error(`foreign key check failed: ${JSON.stringify(broken)}`);
    })();
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
  return done;
}

if (import.meta.main) {
  backupDb(NAVIGATOR_DB, "navigator");
  const db = openDb(NAVIGATOR_DB);
  const done = migrate(db);
  db.close();
  console.log(done.length ? done.join("\n") : "already current");
}
