// Brings data/navigator.db up to scripts/documents/schema.ts: rebuilds
// applications with the 'prospect' status and the job_url rule, and creates
// sent_document, then adds its section_survey column, rebuilds it so a row
// can belong to a Proposal or a platform profile (freelance spec, decision
// 13), adds its requirement_map column, and adds profile.languages
// (decision 16). SQLite can't alter a
// CHECK, so applications is rebuilt by the documented 12-step procedure
// (foreign keys off, copy, drop, rename, foreign_key_check). Idempotent: a
// current db returns [] and is left untouched.
//
// Run: bun scripts/documents/migrate.ts   (backs up to data/backups/ first)
import { Database } from "bun:sqlite";
import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { APPLICATIONS_JOB_URL_CHECK, APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, SENT_DOCUMENT_SQL } from "./schema";

const APPLICATION_COLUMNS =
  "id, job_url, apply_url, company, job_title, location, ats, source, status, skip_reason, applied_at, resume_path, salary_asked, notes, created_at, updated_at";

export function migrate(db: Database): string[] {
  const apps = db.query("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'applications'").get() as { sql: string } | null;
  if (!apps) throw new Error("navigator.db has no applications table");
  const done: string[] = [];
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
      const profile = db.query("PRAGMA table_info(profile)").all() as { name: string }[];
      if (profile.length && !profile.some((c) => c.name === "languages")) {
        db.exec("ALTER TABLE profile ADD COLUMN languages TEXT"); // JSON: [{language, level}], as the job seeker gave them
        done.push("profile: added languages");
      }
      const broken = db.query("PRAGMA foreign_key_check").all();
      if (broken.length) throw new Error(`foreign key check failed: ${JSON.stringify(broken)}`);
    })();
  } finally {
    db.exec("PRAGMA foreign_keys = ON");
  }
  return done;
}

if (import.meta.main) {
  const root = join(import.meta.dir, "..", "..");
  const path = join(root, "data", "navigator.db");
  const backups = join(root, "data", "backups");
  mkdirSync(backups, { recursive: true });
  copyFileSync(path, join(backups, `navigator-${new Date().toISOString().replace(/[:.]/g, "-")}.db`));
  const db = new Database(path);
  const done = migrate(db);
  db.close();
  console.log(done.length ? done.join("\n") : "already current");
}
