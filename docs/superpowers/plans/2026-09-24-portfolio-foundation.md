# Portfolio Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give the Portfolio the shape the retrofit needs: an `inbox/` for raw material, a schema that holds Artifacts, people and organisations, outcomes, Skills vs Tools and domain tags, automatic history with undo in place of JSON op files, and the old `experience.db` imported as unconfirmed drafts.

**Architecture:** `scripts/portfolio/schema.ts` stays the single source of truth. Automatic history comes from generated `AFTER INSERT/UPDATE/DELETE` triggers (`history.ts`) that snapshot each row into `row_history` along with the job seeker's words from a one-row `write_context` table. `write.ts` opens the db for a write session (backup, set the words, verify the two-file rule), and `undo.ts` reverses any recorded change. `migrate.ts` brings the real committed db up to the new schema without losing a row. `import-experience-db.ts` is a one-off importer. `apply.ts` is retired.

**Tech Stack:** Bun, `bun:sqlite`, `bun:test`. No Node, no Python.

**Spec:** `docs/superpowers/specs/2026-09-24-resume-builder-retrofit.md` (decisions 10, 11, 13, 14). Terms: `CONTEXT.md`.

## Global Constraints

- Run everything from the repo root `F:\navigator` (bash: `/f/navigator`). Scripts: `bun <file>`; tests: `bun test scripts/ resume/`.
- `portfolio/` holds exactly `portfolio.db` and `portfolio.md`. `PRAGMA journal_mode = DELETE`, never WAL.
- Timestamps are UTC ISO from the system clock at write time (`strftime('%Y-%m-%dT%H:%M:%SZ','now')` in SQL, `new Date().toISOString()` in TS).
- Nothing becomes confirmed without a confirmed Read-back. Imported rows are always `unconfirmed`.
- On Windows, `bun -e` in bash strips backslashes: write ad hoc scripts to the scratchpad and `bun run` them.
- Before editing `portfolio/portfolio.md` or `CLAUDE.md`, load `mattpocock-skills:writing-for-agents`.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Migrating the real `portfolio.db` must lose nothing**: all 208 confirmed Facts, 29 context rows, 23 attributes, 35 Claim limits, and the 8 legacy `row_history` rows must survive with their status intact. Pinned in Task 5's v1-fixture test and its real-run check.
2. **Undoing a change to a `chunk`** must not trip `chunk_immutable`. Undo sets only the columns that changed. Pinned in Task 4.
3. **A write made outside `openForWrite`** (for example an ad hoc SQL script) must still be recorded, with `reply_text` NULL, rather than fail. Pinned in Task 3.
4. **Running the importer twice** must refuse rather than duplicate every draft. Pinned in Task 6.
5. **An old Artifact whose file path points outside the repo and no longer exists** must import as `held = 0`, not crash. Pinned in Task 6.

---

### Task 1: Rename `stories/` to `inbox/`

**Files:**
- Move: `stories/` → `inbox/` (all tracked files, plus the untracked `experience.db`)
- Move: `inbox/verify-provenance.ts` → `scripts/portfolio/verify-provenance.ts`

**Interfaces:**
- Produces: `inbox/` holds every raw source file; `inbox/experience.db` is where Task 6 reads from.

- [ ] **Step 1: Move the folder and the script**

```bash
cd /f/navigator
git mv stories inbox
git mv inbox/verify-provenance.ts scripts/portfolio/verify-provenance.ts
ls inbox   # expect experience.db here too; if git mv left it behind, run: mv stories/experience.db inbox/ && rmdir stories
```

- [ ] **Step 2: Point the script at `inbox/`**

In `scripts/portfolio/verify-provenance.ts`, replace the header comment's first line and the `ROOT` line:

```ts
// Re-hashes every PDF and its .txt extraction under inbox/ against its
```

```ts
const ROOT = join(import.meta.dir, "..", "..", "inbox");
```

and change the `// Run:` line to:

```ts
// Run: bun scripts/portfolio/verify-provenance.ts
```

`rel` is computed from `dirname(ROOT)`, which is now the repo root, so paths still print as `inbox/...`.

- [ ] **Step 3: Run it**

Run: `bun scripts/portfolio/verify-provenance.ts`
Expected: last line `checked 7 PDF(s), 0 problem(s)`, exit 0.

- [ ] **Step 4: Commit**

```bash
git add -A inbox scripts/portfolio/verify-provenance.ts stories
git commit -m "Rename stories/ to inbox/ and move its provenance check into scripts/portfolio

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

(`inbox/experience.db` stays untracked. Task 6 imports it; Plan 2 retires it.)

---

### Task 2: Schema v2

**Files:**
- Create: `scripts/portfolio/fixtures/schema-v1.sql` (dumped from the real db **before** any schema edit)
- Modify: `scripts/portfolio/schema.ts`
- Test: `scripts/portfolio/schema.test.ts`

**Interfaces:**
- Produces:
  - Tables `artifact`, `party`, `experience_party`, `tag`, `experience_tag`, `write_context`.
  - New columns `chunk.artifact_id`, `chunk.provenance`, `fact.kind`, `fact_number.basis_note`, `skill.kind`.
  - `row_history.action` also accepts `insert`/`update`/`delete`, and `row_history.reply_text` is nullable.
  - Views `builder_artifact`, `builder_linkable_artifact`, `builder_party`, `builder_skill`, `builder_experience_tag`.
  - Gates `artifact_confirm_gate` and `experience_party_confirm_gate`.
  - `export function schemaStatements(): { name: string; sql: string }[]`: every CREATE statement in `SCHEMA_SQL`, in source order.

- [ ] **Step 1: Dump today's schema as the v1 fixture**

Write `<scratchpad>/dump-v1.ts`:

```ts
import { Database } from "bun:sqlite";
import { mkdirSync, writeFileSync } from "node:fs";
const db = new Database("F:/navigator/portfolio/portfolio.db", { readonly: true });
const rows = db.query("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all() as { sql: string }[];
mkdirSync("F:/navigator/scripts/portfolio/fixtures", { recursive: true });
writeFileSync(
  "F:/navigator/scripts/portfolio/fixtures/schema-v1.sql",
  "-- portfolio.db's schema as of 2026-09-24, before schema v2. Used by migrate.test.ts.\n" + rows.map((r) => r.sql + ";").join("\n\n") + "\n",
);
db.close();
```

Run: `bun run <scratchpad>/dump-v1.ts`
Expected: the file exists and contains `CREATE TABLE row_history` with `CHECK (action IN ('edit_narrow','edit_widen','edit_contradict','drop'))`.

- [ ] **Step 2: Write the failing tests**

Append to `scripts/portfolio/schema.test.ts` (it already has `freshDb()` and `blocked()`), and add `schemaStatements` to its import from `./schema`:

```ts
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
  const all = (d: Database) => (d.query("SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all());
  expect(all(replayed)).toEqual(all(direct));
});
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `bun test scripts/portfolio/schema.test.ts`
Expected: FAIL, with `no such table: artifact`, `no such table: party`, and `schemaStatements` not exported.

- [ ] **Step 4: Edit `SCHEMA_SQL` in `scripts/portfolio/schema.ts`**

4a. Directly after the `experience` table, add:

```sql
-- things that exist outside the job seeker's own words: files, URLs, posts, repos, videos, articles, listings
CREATE TABLE artifact (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER REFERENCES experience(id),  -- NULL = the job seeker's own, not one Experience's (a LinkedIn or GitHub profile)
  kind TEXT NOT NULL CHECK (kind IN ('file','web_page','post','repo','video','article','listing','profile')),
  title TEXT NOT NULL,
  location TEXT NOT NULL,  -- a URL, a repo-relative path under inbox/, or an outside path when held = 0
  public INTEGER NOT NULL DEFAULT 0 CHECK (public IN (0,1)),  -- 1 = anyone can open it without logging in
  own_work INTEGER CHECK (own_work IS NULL OR own_work IN (0,1)),  -- NULL = not asked yet
  held INTEGER NOT NULL DEFAULT 1 CHECK (held IN (0,1)),  -- 0 = known to exist but no copy is held, e.g. company work files
  note TEXT,
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id)
);
```

4b. Replace the `chunk` table with (two columns appended at the end, so they match what `ALTER TABLE ADD COLUMN` produces on the real db):

```sql
CREATE TABLE chunk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  raw_text TEXT NOT NULL,
  told_at TEXT NOT NULL DEFAULT (${NOW}),
  artifact_id INTEGER REFERENCES artifact(id),  -- the Artifact this text was taken from, if any
  provenance TEXT NOT NULL DEFAULT 'unknown' CHECK (provenance IN ('unknown','own_words','assistant_writeup','document'))
);
```

4c. In the `fact` table, add this line directly after `readback_id INTEGER REFERENCES readback(id),`:

```sql
  kind TEXT CHECK (kind IS NULL OR kind IN ('action','outcome','recognition','scope','credential')),  -- NULL = not classified yet
```

4d. In `fact_number`, change `as_of TEXT` to:

```sql
  as_of TEXT,
  basis_note TEXT  -- where a documented number came from when no copy is held, e.g. 'company work files, not held'
```

4e. Replace the `skill` line with:

```sql
CREATE TABLE skill (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, proficiency TEXT, kind TEXT NOT NULL DEFAULT 'skill' CHECK (kind IN ('skill','tool')));
```

4f. Replace the `row_history` table with:

```sql
-- audit trail. insert/update/delete rows are written automatically by the
-- history triggers (scripts/portfolio/history.ts). The edit_*/drop rows are
-- legacy entries from the retired apply.ts.
CREATE TABLE row_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_id INTEGER NOT NULL,    -- the changed row's rowid (equal to id on tables that have one)
  action TEXT NOT NULL CHECK (action IN ('insert','update','delete','edit_narrow','edit_widen','edit_contradict','drop')),
  before_json TEXT,           -- full row snapshot before the change (NULL for insert)
  after_json TEXT,            -- full row snapshot after the change (NULL for delete)
  reply_text TEXT,            -- the job seeker's words that drove it, from write_context; NULL when written outside a write session
  happened_at TEXT NOT NULL DEFAULT (${NOW})
);

-- one row, set by write.ts for the length of a write session, read by the history triggers
CREATE TABLE write_context (id INTEGER PRIMARY KEY CHECK (id = 1), reply_text TEXT);

-- people and organisations who figured in an Experience
CREATE TABLE party (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('person','organisation')),
  name TEXT NOT NULL,
  note TEXT,
  UNIQUE (kind, name)
);
CREATE TABLE experience_party (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  party_id INTEGER NOT NULL REFERENCES party(id),
  role TEXT NOT NULL,         -- how they figured in it: mentor, client, judge, teammate, manager, ...
  note TEXT,
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id)
);

-- domain tags (EV, e-commerce, procurement, ...): the agent's own labels, no confirm step
CREATE TABLE tag (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE);
CREATE TABLE experience_tag (experience_id INTEGER NOT NULL REFERENCES experience(id), tag_id INTEGER NOT NULL REFERENCES tag(id), PRIMARY KEY (experience_id, tag_id));
```

4g. After `attribute_confirm_gate`, add:

```sql
CREATE TRIGGER artifact_confirm_gate BEFORE UPDATE OF status ON artifact WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
  SELECT RAISE(ABORT, 'own_work still unknown') WHERE NEW.own_work IS NULL;
END;
CREATE TRIGGER experience_party_confirm_gate BEFORE UPDATE OF status ON experience_party WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
```

4h. At the end of `SCHEMA_SQL` (after `builder_fact_experience`), add:

```sql
CREATE VIEW builder_artifact AS SELECT * FROM artifact WHERE status='confirmed';
-- what a Sent Document may link: confirmed, public, and the job seeker's own work
CREATE VIEW builder_linkable_artifact AS SELECT * FROM artifact WHERE status='confirmed' AND public=1 AND own_work=1;
CREATE VIEW builder_party AS
  SELECT ep.id, ep.experience_id, ep.role, ep.note, p.kind, p.name
  FROM experience_party ep JOIN party p ON p.id = ep.party_id WHERE ep.status='confirmed';
-- one row per (Skill or Tool, confirmed Fact that shows it)
CREATE VIEW builder_skill AS
  SELECT s.id, s.name, s.kind, sf.fact_id
  FROM skill s JOIN skill_fact sf ON sf.skill_id = s.id JOIN fact f ON f.id = sf.fact_id WHERE f.status='confirmed';
CREATE VIEW builder_experience_tag AS
  SELECT et.experience_id, t.name FROM experience_tag et JOIN tag t ON t.id = et.tag_id;
```

Keep every new comment free of a `;` at line end. `schemaStatements()` treats a line-ending `;` as the end of a table or view.

- [ ] **Step 5: Add `schemaStatements()` below `BASE_TABLES` in `schema.ts`**

```ts
// Every CREATE statement in SCHEMA_SQL, in source order, so migrate.ts can
// create exactly the ones a real db is missing without retyping them. A
// table or view ends at the first line-ending ';'. A trigger ends at its
// END; (its body has line-ending semicolons of its own).
export function schemaStatements(): { name: string; sql: string }[] {
  const found: { at: number; name: string; sql: string }[] = [];
  for (const m of SCHEMA_SQL.matchAll(/^CREATE (?:TABLE|VIEW) (\w+)\b[\s\S]*?;[ \t]*$/gm)) found.push({ at: m.index!, name: m[1], sql: m[0] });
  for (const m of SCHEMA_SQL.matchAll(/^CREATE TRIGGER (\w+)\b[\s\S]*?\bEND;/gm)) found.push({ at: m.index!, name: m[1], sql: m[0] });
  return found.sort((a, b) => a.at - b.at).map(({ name, sql }) => ({ name, sql }));
}
```

- [ ] **Step 6: Run the whole suite**

Run: `bun test scripts/ resume/`
Expected: every test passes, the new ones included. `apply.test.ts` still passes because apply.ts writes `edit_*`/`drop`, which the new CHECK still allows.

- [ ] **Step 7: Commit**

```bash
git add scripts/portfolio/schema.ts scripts/portfolio/schema.test.ts scripts/portfolio/fixtures/schema-v1.sql
git commit -m "Add Artifacts, people, tags, Skill/Tool kind and automatic-history columns to the Portfolio schema

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 3: Automatic history triggers

**Files:**
- Create: `scripts/portfolio/history.ts`
- Test: `scripts/portfolio/history.test.ts`

**Interfaces:**
- Consumes: `SCHEMA_SQL`, `COMPETENCY_SEED_SQL` from `./schema`; the `row_history` and `write_context` tables.
- Produces:
  - `historyTriggersCurrent(db: Database): boolean`
  - `installHistoryTriggers(db: Database): boolean`: returns true if it changed anything.
  - Triggers named `hist_<table>_insert|update|delete` on every table except `row_history`, `write_context` and `sqlite_sequence`.

- [ ] **Step 1: Write the failing tests** in `scripts/portfolio/history.test.ts`

```ts
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers, historyTriggersCurrent } from "./history";

function freshDb(reply: string | null = "the user said so"): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  if (reply !== null) db.query("INSERT INTO write_context (id, reply_text) VALUES (1, ?)").run(reply);
  return db;
}

function history(db: Database, table: string): any[] {
  return db.query("SELECT * FROM row_history WHERE table_name = ? ORDER BY id").all(table) as any[];
}

test("an insert is recorded with the full row and the reply that drove it", () => {
  const db = freshDb();
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co','T')");
  const [h] = history(db, "experience");
  expect(h.action).toBe("insert");
  expect(h.row_id).toBe(1);
  expect(h.before_json).toBeNull();
  expect(JSON.parse(h.after_json)).toMatchObject({ id: 1, org: "Co", title: "T" });
  expect(h.reply_text).toBe("the user said so");
});

test("an update keeps both the before and after row", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  db.exec("UPDATE tag SET name = 'electric vehicles' WHERE id = 1");
  const h = history(db, "tag")[1];
  expect(h.action).toBe("update");
  expect(JSON.parse(h.before_json).name).toBe("ev");
  expect(JSON.parse(h.after_json).name).toBe("electric vehicles");
});

test("a delete on a join table with no id column is recorded by rowid", () => {
  const db = freshDb();
  db.exec("INSERT INTO skill (name) VALUES ('x')");
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, 1)");
  db.exec("DELETE FROM skill_fact");
  const h = history(db, "skill_fact")[1];
  expect(h.action).toBe("delete");
  expect(JSON.parse(h.before_json)).toEqual({ skill_id: 1, fact_id: 1 });
  expect(h.after_json).toBeNull();
});

test("a write outside a write session is still recorded, with no reply text", () => {
  const db = freshDb(null);
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  const [h] = history(db, "tag");
  expect(h.action).toBe("insert");
  expect(h.reply_text).toBeNull();
});

test("row_history and write_context are never recorded themselves", () => {
  const db = freshDb();
  db.exec("UPDATE write_context SET reply_text = 'other' WHERE id = 1");
  expect(history(db, "write_context")).toEqual([]);
  expect(history(db, "row_history")).toEqual([]);
});

test("installing is a no-op when current, and rebuilds after a column is added", () => {
  const db = freshDb();
  expect(historyTriggersCurrent(db)).toBe(true);
  expect(installHistoryTriggers(db)).toBe(false);
  db.exec("ALTER TABLE tag ADD COLUMN note TEXT");
  expect(historyTriggersCurrent(db)).toBe(false);
  expect(installHistoryTriggers(db)).toBe(true);
  db.exec("INSERT INTO tag (name, note) VALUES ('x', 'y')");
  expect(JSON.parse(history(db, "tag")[0].after_json).note).toBe("y");
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `bun test scripts/portfolio/history.test.ts`
Expected: FAIL, `Cannot find module './history'`.

- [ ] **Step 3: Write `scripts/portfolio/history.ts`**

```ts
// Automatic history: one AFTER INSERT/UPDATE/DELETE trigger per table writes
// a full-row JSON snapshot into row_history, with the job seeker's words for
// the current write session (write_context, set by write.ts). Any write is
// recorded, whoever makes it -- undo.ts reverses a recorded change.
//
// The triggers are generated from each table's live columns, so after a
// column is added installHistoryTriggers() must run again (migrate.ts does).
import type { Database } from "bun:sqlite";

// row_history is the record itself; write_context is scratch state for one write session.
const UNRECORDED = new Set(["row_history", "write_context", "sqlite_sequence"]);
const HIST_TRIGGERS = "SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'hist\\_%' ESCAPE '\\'";

function recordedTables(db: Database): { table: string; columns: string[] }[] {
  const tables = db.query("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all() as { name: string }[];
  return tables
    .filter((t) => !UNRECORDED.has(t.name))
    .map((t) => ({
      table: t.name,
      columns: (db.query(`PRAGMA table_info(${t.name})`).all() as { name: string }[]).map((c) => c.name),
    }));
}

function triggersFor(table: string, columns: string[]): [string, string][] {
  const snapshot = (row: "NEW" | "OLD") => `json_object(${columns.map((c) => `'${c}', ${row}."${c}"`).join(", ")})`;
  const record = (action: string, rowId: string, before: string, after: string) =>
    `INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) ` +
    `VALUES ('${table}', ${rowId}, '${action}', ${before}, ${after}, (SELECT reply_text FROM write_context WHERE id = 1));`;
  return [
    [`hist_${table}_insert`, `CREATE TRIGGER hist_${table}_insert AFTER INSERT ON ${table} BEGIN ${record("insert", "NEW.rowid", "NULL", snapshot("NEW"))} END`],
    [`hist_${table}_update`, `CREATE TRIGGER hist_${table}_update AFTER UPDATE ON ${table} BEGIN ${record("update", "NEW.rowid", snapshot("OLD"), snapshot("NEW"))} END`],
    [`hist_${table}_delete`, `CREATE TRIGGER hist_${table}_delete AFTER DELETE ON ${table} BEGIN ${record("delete", "OLD.rowid", snapshot("OLD"), "NULL")} END`],
  ];
}

function expected(db: Database): Map<string, string> {
  return new Map(recordedTables(db).flatMap(({ table, columns }) => triggersFor(table, columns)));
}

export function historyTriggersCurrent(db: Database): boolean {
  const want = expected(db);
  const have = new Map((db.query(HIST_TRIGGERS).all() as { name: string; sql: string }[]).map((r) => [r.name, r.sql]));
  if (want.size !== have.size) return false;
  for (const [name, sql] of want) if (have.get(name) !== sql) return false;
  return true;
}

export function installHistoryTriggers(db: Database): boolean {
  if (historyTriggersCurrent(db)) return false;
  for (const r of db.query(HIST_TRIGGERS).all() as { name: string }[]) db.exec(`DROP TRIGGER ${r.name}`);
  for (const sql of expected(db).values()) db.exec(sql);
  return true;
}
```

- [ ] **Step 4: Run the tests**

Run: `bun test scripts/portfolio/history.test.ts`
Expected: 6 pass.

If `installing is a no-op when current` fails, `sqlite_master.sql` differs from the generated text. Print both strings, then make the generator emit exactly what SQLite stores.

- [ ] **Step 5: Commit**

```bash
git add scripts/portfolio/history.ts scripts/portfolio/history.test.ts
git commit -m "Record every Portfolio insert, update and delete automatically in row_history

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 4: Write sessions and undo

**Files:**
- Create: `scripts/portfolio/write.ts`, `scripts/portfolio/undo.ts`
- Modify: `scripts/portfolio/init.ts`
- Test: `scripts/portfolio/write.test.ts`, `scripts/portfolio/undo.test.ts`

**Interfaces:**
- Consumes: `installHistoryTriggers` from `./history`.
- Produces:
  - `DEFAULT_ROOT: string`: `process.env.PORTFOLIO_ROOT`, or the repo root.
  - `dbPath(root?: string): string`
  - `backupPortfolio(root?: string): string`: returns the backup path.
  - `verifyTwoFileRule(root?: string): void`
  - `openForWrite(reply: string, root?: string): Database`
  - `closeWrite(db: Database, root?: string): void`
  - `undo(db: Database, historyId: number): void`
  - CLI: `bun scripts/portfolio/undo.ts <row_history id> "<the job seeker's words>"`

- [ ] **Step 1: Write the failing tests**

`scripts/portfolio/write.test.ts`:

```ts
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { openForWrite, closeWrite } from "./write";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "portfolio-write-test-"));
  mkdirSync(join(root, "portfolio"));
  const db = new Database(join(root, "portfolio", "portfolio.db"));
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.close();
  writeFileSync(join(root, "portfolio", "portfolio.md"), "placeholder\n");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

test("a write session backs up first and records the job seeker's words on every change", () => {
  const db = openForWrite("yes, add the EV tag", root);
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  closeWrite(db, root);

  expect(readdirSync(join(root, "data", "backups")).length).toBe(1);
  const check = new Database(join(root, "portfolio", "portfolio.db"), { readonly: true });
  expect((check.query("SELECT reply_text FROM row_history WHERE table_name = 'tag'").get() as any).reply_text).toBe("yes, add the EV tag");
  expect(check.query("SELECT * FROM write_context").all()).toEqual([]);
  check.close();
});

test("a write session refuses to start without the job seeker's words", () => {
  expect(() => openForWrite("   ", root)).toThrow(/words/);
});

test("closing a write session flags a stray file in portfolio/", () => {
  const db = openForWrite("ok", root);
  writeFileSync(join(root, "portfolio", "notes.txt"), "stray");
  expect(() => closeWrite(db, root)).toThrow(/exactly portfolio.db and portfolio.md/);
});
```

`scripts/portfolio/undo.test.ts`:

```ts
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { undo } from "./undo";

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  installHistoryTriggers(db);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co','T')");
  return db;
}

const lastHistoryId = (db: Database) => (db.query("SELECT max(id) AS id FROM row_history").get() as any).id as number;

test("undoing an insert removes the row", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  undo(db, lastHistoryId(db));
  expect(db.query("SELECT * FROM tag").all()).toEqual([]);
});

test("undoing an update restores only the changed columns, so a chunk change can be undone past chunk_immutable", () => {
  const db = freshDb();
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("UPDATE chunk SET provenance = 'own_words' WHERE id = 1");
  undo(db, lastHistoryId(db));
  expect(db.query("SELECT raw_text, provenance FROM chunk WHERE id = 1").get()).toEqual({ raw_text: "words", provenance: "unknown" });
});

test("undoing a delete puts a join-table row back", () => {
  const db = freshDb();
  db.exec("INSERT INTO skill (name) VALUES ('x')");
  db.exec("INSERT INTO fact (statement) VALUES ('s')");
  db.exec("INSERT INTO skill_fact (skill_id, fact_id) VALUES (1, 1)");
  db.exec("DELETE FROM skill_fact");
  undo(db, lastHistoryId(db));
  expect(db.query("SELECT skill_id, fact_id FROM skill_fact").all()).toEqual([{ skill_id: 1, fact_id: 1 }]);
});

test("undo itself is recorded, so it can be undone too", () => {
  const db = freshDb();
  db.exec("INSERT INTO tag (name) VALUES ('ev')");
  const before = lastHistoryId(db);
  undo(db, before);
  expect(lastHistoryId(db)).toBeGreaterThan(before);
});

test("undo refuses a legacy apply.ts entry and an unknown id", () => {
  const db = freshDb();
  db.exec("INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) VALUES ('fact', 1, 'edit_narrow', '{}', '{}', 'old')");
  expect(() => undo(db, lastHistoryId(db))).toThrow(/legacy/);
  expect(() => undo(db, 999999)).toThrow(/no row_history entry/);
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `bun test scripts/portfolio/write.test.ts scripts/portfolio/undo.test.ts`
Expected: FAIL, `Cannot find module './write'` and `'./undo'`.

- [ ] **Step 3: Write `scripts/portfolio/write.ts`**

```ts
// A write session on portfolio/portfolio.db: back up, open, and record the job
// seeker's words in write_context so every change the history triggers log
// carries them. The agent writes plain SQL on the handle it gets back --
// wrap related writes in db.transaction(...)() so a failure rolls them all back.
//
//   const db = openForWrite("<the job seeker's reply, verbatim>");
//   db.transaction(() => { db.query("INSERT INTO ...").run(...); })();
//   closeWrite(db);
import { Database } from "bun:sqlite";
import { copyFileSync, mkdirSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

export const DEFAULT_ROOT = process.env.PORTFOLIO_ROOT ?? join(import.meta.dir, "..", "..");
const MAX_BACKUPS = 20;

export function dbPath(root = DEFAULT_ROOT): string {
  return join(root, "portfolio", "portfolio.db");
}

export function backupPortfolio(root = DEFAULT_ROOT): string {
  const dir = join(root, "data", "backups");
  mkdirSync(dir, { recursive: true });
  const dest = join(dir, `portfolio-${new Date().toISOString().replace(/[:.]/g, "-")}.db`);
  copyFileSync(dbPath(root), dest);
  const backups = readdirSync(dir)
    .filter((f) => f.startsWith("portfolio-") && f.endsWith(".db"))
    .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  for (const stale of backups.slice(MAX_BACKUPS)) unlinkSync(join(dir, stale.f));
  return dest;
}

export function verifyTwoFileRule(root = DEFAULT_ROOT): void {
  const entries = readdirSync(join(root, "portfolio")).sort();
  if (entries.join(",") !== "portfolio.db,portfolio.md") {
    throw new Error(`portfolio/ must hold exactly portfolio.db and portfolio.md; found: ${entries.join(", ")}`);
  }
}

export function openForWrite(reply: string, root = DEFAULT_ROOT): Database {
  if (!reply.trim()) throw new Error("a write session needs the job seeker's words that drove it");
  backupPortfolio(root);
  const db = new Database(dbPath(root));
  db.exec("PRAGMA journal_mode = DELETE;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.query("INSERT INTO write_context (id, reply_text) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET reply_text = excluded.reply_text").run(reply);
  return db;
}

export function closeWrite(db: Database, root = DEFAULT_ROOT): void {
  try {
    db.exec("DELETE FROM write_context");
  } finally {
    db.close();
  }
  verifyTwoFileRule(root);
}
```

- [ ] **Step 4: Write `scripts/portfolio/undo.ts`**

```ts
// Reverses one recorded change (a row_history insert/update/delete entry).
// The undo is itself a write, so the history triggers record it too.
//
// Run: bun scripts/portfolio/undo.ts <row_history id> "<the job seeker's words asking for it>"
import type { Database } from "bun:sqlite";
import { openForWrite, closeWrite } from "./write";

export function undo(db: Database, historyId: number): void {
  const h = db.query("SELECT * FROM row_history WHERE id = ?").get(historyId) as any;
  if (!h) throw new Error(`no row_history entry ${historyId}`);
  const table: string = h.table_name;
  if (!/^\w+$/.test(table)) throw new Error(`row_history ${historyId} names an unsafe table: ${table}`);

  if (h.action === "insert") {
    db.query(`DELETE FROM ${table} WHERE rowid = ?`).run(h.row_id);
  } else if (h.action === "update") {
    const before = JSON.parse(h.before_json);
    const after = JSON.parse(h.after_json);
    // Only what changed -- re-setting an unchanged raw_text would trip chunk_immutable.
    const cols = Object.keys(before).filter((c) => before[c] !== after[c]);
    if (!cols.length) return;
    db.query(`UPDATE ${table} SET ${cols.map((c) => `"${c}" = ?`).join(", ")} WHERE rowid = ?`).run(...cols.map((c) => before[c]), h.row_id);
  } else if (h.action === "delete") {
    const before = JSON.parse(h.before_json);
    const cols = Object.keys(before);
    db.query(`INSERT INTO ${table} (rowid, ${cols.map((c) => `"${c}"`).join(", ")}) VALUES (?, ${cols.map(() => "?").join(", ")})`)
      .run(h.row_id, ...cols.map((c) => before[c]));
  } else {
    throw new Error(`row_history ${historyId} is a legacy '${h.action}' entry from apply.ts; restore it by hand from its before_json`);
  }
}

if (import.meta.main) {
  const [id, reply] = process.argv.slice(2);
  if (!id || !reply) {
    console.error('Usage: bun scripts/portfolio/undo.ts <row_history id> "<the job seeker\'s words>"');
    process.exit(2);
  }
  const db = openForWrite(reply);
  try {
    db.transaction(() => undo(db, Number(id)))();
  } finally {
    closeWrite(db);
  }
  console.log(`undid row_history ${id}`);
}
```

- [ ] **Step 5: Make `init.ts` install the triggers**

In `scripts/portfolio/init.ts`, add `import { installHistoryTriggers } from "./history";` and, after `db.exec(COMPETENCY_SEED_SQL);`, add:

```ts
installHistoryTriggers(db);
```

Change its header comment's "through the apply command (scripts/portfolio/apply.ts)" to "through a write session (scripts/portfolio/write.ts)".

- [ ] **Step 6: Run the tests**

Run: `bun test scripts/portfolio/`
Expected: all pass.

- [ ] **Step 7: Commit**

```bash
git add scripts/portfolio/write.ts scripts/portfolio/undo.ts scripts/portfolio/init.ts scripts/portfolio/write.test.ts scripts/portfolio/undo.test.ts
git commit -m "Add Portfolio write sessions and undo for any recorded change

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 5: Migrate the real `portfolio.db` to schema v2

**Files:**
- Modify (rewrite): `scripts/portfolio/migrate.ts`
- Test: `scripts/portfolio/migrate.test.ts`

**Interfaces:**
- Consumes: `schemaStatements` from `./schema`; `historyTriggersCurrent`, `installHistoryTriggers` from `./history`; `DEFAULT_ROOT`, `dbPath`, `backupPortfolio` from `./write`; `fixtures/schema-v1.sql`.
- Produces: the real `portfolio/portfolio.db` at schema v2, with history triggers installed.

- [ ] **Step 1: Update and extend the tests**

In `scripts/portfolio/migrate.test.ts`:

- Replace `PORTFOLIO_APPLY_ROOT` with `PORTFOLIO_ROOT` in `run()`.
- Add `readFileSync` to the `node:fs` import, and add `import { installHistoryTriggers } from "./history";`.
- In the test `is a no-op, and doesn't touch the db or write a backup, when nothing is missing`, add `installHistoryTriggers(db);` directly after `db.exec(COMPETENCY_SEED_SQL);`.
- Append:

```ts
function v1DbWithData(dbPath: string): void {
  const db = new Database(dbPath);
  db.exec(readFileSync(join(import.meta.dir, "fixtures", "schema-v1.sql"), "utf8"));
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Co','T')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-20T00:00:00Z')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision) VALUES ('s','solo','within_experience')");
  db.exec("UPDATE fact SET status='confirmed', readback_id=1 WHERE id=1");
  db.exec("INSERT INTO row_history (table_name, row_id, action, before_json, after_json, reply_text) VALUES ('fact', 1, 'edit_narrow', '{}', '{}', 'old reply')");
  db.close();
}

test("brings a v1 db up to schema v2 without losing confirmed rows or legacy history", () => {
  const dbPath = join(root, "portfolio", "portfolio.db");
  v1DbWithData(dbPath);

  const result = run();
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("added column chunk.provenance");
  expect(result.stdout).toContain("rebuilt row_history");
  expect(result.stdout).toContain("created artifact");
  expect(result.stdout).toContain("installed history triggers");

  const db = new Database(dbPath);
  try {
    expect((db.query("SELECT status FROM fact WHERE id = 1").get() as any).status).toBe("confirmed");
    expect((db.query("SELECT provenance FROM chunk WHERE id = 1").get() as any).provenance).toBe("unknown");
    expect((db.query("SELECT reply_text FROM row_history WHERE id = 1").get() as any).reply_text).toBe("old reply");
    db.exec("INSERT INTO tag (name) VALUES ('ev')");
    const newest = db.query("SELECT id, action FROM row_history ORDER BY id DESC LIMIT 1").get() as any;
    expect(newest.action).toBe("insert");
    expect(newest.id).toBeGreaterThan(1);
  } finally {
    db.close();
  }

  expect(run().stdout).toContain("nothing to migrate");
});
```

- [ ] **Step 2: Run the tests to see them fail**

Run: `bun test scripts/portfolio/migrate.test.ts`
Expected: FAIL. The old migrate.ts reads `PORTFOLIO_APPLY_ROOT` and knows nothing of columns, row_history or triggers.

- [ ] **Step 3: Rewrite `scripts/portfolio/migrate.ts`**

```ts
// Brings the real portfolio.db up to schema.ts, additively and idempotently:
// adds missing columns, rebuilds row_history if its action list predates
// automatic history, creates every table/view/trigger schema.ts defines that
// the db lacks, and (re)installs the history triggers. Backs up first. Prints
// "nothing to migrate" and writes nothing when the db is already current.
//
// init.ts refuses to run against an existing file, so this is the only way a
// later schema.ts change reaches the committed db.
//
// Run: bun scripts/portfolio/migrate.ts
import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { schemaStatements } from "./schema";
import { historyTriggersCurrent, installHistoryTriggers } from "./history";
import { DEFAULT_ROOT, dbPath, backupPortfolio } from "./write";

// Columns schema.ts gained after the real db was created. Each definition
// must match the column's own definition inside schema.ts's CREATE TABLE.
const COLUMN_ADDITIONS = [
  { table: "chunk", column: "artifact_id", definition: "INTEGER REFERENCES artifact(id)" },
  { table: "chunk", column: "provenance", definition: "TEXT NOT NULL DEFAULT 'unknown' CHECK (provenance IN ('unknown','own_words','assistant_writeup','document'))" },
  { table: "fact", column: "kind", definition: "TEXT CHECK (kind IS NULL OR kind IN ('action','outcome','recognition','scope','credential'))" },
  { table: "fact_number", column: "basis_note", definition: "TEXT" },
  { table: "skill", column: "kind", definition: "TEXT NOT NULL DEFAULT 'skill' CHECK (kind IN ('skill','tool'))" },
];

const path = dbPath(DEFAULT_ROOT);
if (!existsSync(path)) throw new Error(`${path} does not exist -- run init.ts first`);

const db = new Database(path);
db.exec("PRAGMA journal_mode = DELETE;");
db.exec("PRAGMA foreign_keys = ON;");

const hasColumn = (table: string, column: string) =>
  (db.query(`PRAGMA table_info(${table})`).all() as { name: string }[]).some((c) => c.name === column);
const existingNames = new Set((db.query("SELECT name FROM sqlite_master").all() as { name: string }[]).map((r) => r.name));
const rowHistorySql = (db.query("SELECT sql FROM sqlite_master WHERE name = 'row_history'").get() as { sql: string } | null)?.sql ?? "";

const missingColumns = COLUMN_ADDITIONS.filter((c) => !hasColumn(c.table, c.column));
const staleRowHistory = rowHistorySql !== "" && !rowHistorySql.includes("'insert'");
const missingStatements = schemaStatements().filter((s) => !existingNames.has(s.name));

if (!missingColumns.length && !staleRowHistory && !missingStatements.length && historyTriggersCurrent(db)) {
  console.log("nothing to migrate -- portfolio.db already matches schema.ts.");
  db.close();
  process.exit(0);
}

backupPortfolio(DEFAULT_ROOT);
db.transaction(() => {
  for (const c of missingColumns) {
    db.exec(`ALTER TABLE ${c.table} ADD COLUMN ${c.column} ${c.definition}`);
    console.log(`added column ${c.table}.${c.column}`);
  }
  if (staleRowHistory) {
    for (const r of db.query("SELECT name FROM sqlite_master WHERE type = 'trigger' AND name LIKE 'hist\\_%' ESCAPE '\\'").all() as { name: string }[]) {
      db.exec(`DROP TRIGGER ${r.name}`);
    }
    const definition = schemaStatements().find((s) => s.name === "row_history")!.sql.replace("CREATE TABLE row_history", "CREATE TABLE row_history_v2");
    db.exec(definition);
    db.exec("INSERT INTO row_history_v2 SELECT * FROM row_history");
    db.exec("DROP TABLE row_history");
    db.exec("ALTER TABLE row_history_v2 RENAME TO row_history");
    console.log("rebuilt row_history for automatic insert/update/delete entries");
  }
  for (const s of missingStatements) {
    db.exec(s.sql);
    console.log(`created ${s.name}`);
  }
  if (installHistoryTriggers(db)) console.log("installed history triggers");
})();
db.close();
```

- [ ] **Step 4: Run the tests**

Run: `bun test scripts/portfolio/`
Expected: all pass.

- [ ] **Step 5: Record the real db's counts, migrate it, and compare**

Write `<scratchpad>/counts.ts`:

```ts
import { Database } from "bun:sqlite";
const db = new Database("F:/navigator/portfolio/portfolio.db", { readonly: true });
for (const t of ["experience", "chunk", "fact", "fact_number", "context", "attribute", "claim_limit", "framing", "open_question", "row_history"]) {
  const r = db.query(`SELECT count(*) AS n, sum(CASE WHEN ${t === "attribute" || ["fact", "context", "claim_limit"].includes(t) ? "status='confirmed'" : "1"} THEN 1 ELSE 0 END) AS confirmed FROM ${t}`).get();
  console.log(t, JSON.stringify(r));
}
db.close();
```

```bash
bun run <scratchpad>/counts.ts > <scratchpad>/before.txt
bun scripts/portfolio/migrate.ts
bun run <scratchpad>/counts.ts > <scratchpad>/after.txt
diff <scratchpad>/before.txt <scratchpad>/after.txt && echo SAME
bun scripts/portfolio/migrate.ts
ls portfolio
```

Expected:
- The first migrate prints `added column ...` ×5, `rebuilt row_history ...`, `created artifact` and the other new names, then `installed history triggers`.
- The diff prints `SAME`: fact is `{"n":208,"confirmed":208}` both times, and row_history is 8 both times.
- The second migrate prints `nothing to migrate`.
- `ls portfolio` shows only `portfolio.db` and `portfolio.md`.

If anything differs, restore the newest `data/backups/portfolio-*.db` over `portfolio/portfolio.db` and stop.

- [ ] **Step 6: Commit**

```bash
git add scripts/portfolio/migrate.ts scripts/portfolio/migrate.test.ts portfolio/portfolio.db
git commit -m "Migrate portfolio.db to schema v2 with automatic history

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 6: Import the old `experience.db` as unconfirmed drafts

**Files:**
- Create: `scripts/portfolio/import-experience-db.ts`
- Test: `scripts/portfolio/import-experience-db.test.ts`

**Interfaces:**
- Consumes: `openForWrite`, `closeWrite`, `DEFAULT_ROOT` from `./write`; schema v2 tables.
- Produces:
  - `IMPORT_MARKER = "Imported from inbox/experience.db"`
  - `EXPERIENCE_MAP: Record<number, number>`
  - `importExperienceDb(oldDb: Database, db: Database, opts: { map: Record<number, number>; inboxDir: string; repoRoot: string }): ImportReport`, where `ImportReport = { chunks: number; artifacts: number; parties: number; facts: number; learnings: number; skills: number; tags: number }`

**How old rows map** (spec decision 14). Every row lands `unconfirmed`, for Plan 2's Read-backs:

| old table | becomes |
|---|---|
| `experiences` row + all its child rows | one `chunk` (provenance `assistant_writeup`) holding them as JSON: the source every quote below points at |
| `artifacts` | `artifact` (URL → `public=1`, LinkedIn project ID moved into `note`; a PDF found by file name in `inbox/` → that path; otherwise the old path with `held` = whether it still exists) |
| `connections` | `party` (person if the name starts with Prof/Dr/Mr/Ms/Mrs, else organisation) + `experience_party` (`role` = `shape_type`) |
| `outcomes` | `fact` with `kind='outcome'`, sourced by quote from the import chunk |
| `reflections` | `context` with `section='learned'`, `happened_precision='within_experience'` |
| `capabilities.skill`, `skill_tags` (except the `:reflection`/`:outcome` ones) | `skill` (`kind='skill'`), unlinked until a Read-back ties them to Facts |
| `domain_tags` | `tag` + `experience_tag` |

Old → new Experience ids, matched by org and title on 2026-09-24: 1→2 (Easy Flux), 2→5 (PLA thesis), 3→4 (Asia Book of Records), 4→7 (Subject Representative), 5→8 (Cultural Core), 6→9 (NCC), 7→6 (NSS Film Fest), 8→1 (Elocity).

- [ ] **Step 1: Write the failing test** in `scripts/portfolio/import-experience-db.test.ts`

```ts
import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { importExperienceDb, IMPORT_MARKER } from "./import-experience-db";

const OLD_SCHEMA = `
CREATE TABLE experiences (id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT, organization TEXT, title TEXT, context TEXT, start_date TEXT, end_date TEXT, depth TEXT, status TEXT, resume_experience_id TEXT, domain_tags TEXT, skill_tags TEXT, tag_confidence TEXT);
CREATE TABLE capabilities (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, skill TEXT, ownership TEXT, ownership_note TEXT);
CREATE TABLE connections (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, category TEXT, shape_type TEXT, name TEXT, description TEXT);
CREATE TABLE outcomes (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, description TEXT, claim_type TEXT, metric TEXT);
CREATE TABLE reflections (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, learning TEXT);
CREATE TABLE artifacts (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id TEXT, title TEXT, type TEXT, status TEXT, location TEXT, description TEXT);
`;

let dir: string;
let oldDb: Database;
let db: Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "import-test-"));
  mkdirSync(join(dir, "inbox", "easyflux"), { recursive: true });
  writeFileSync(join(dir, "inbox", "easyflux", "deck.pdf"), "pdf");

  oldDb = new Database(":memory:");
  oldDb.exec(OLD_SCHEMA);
  oldDb.exec(`INSERT INTO experiences (id, slug, organization, title, domain_tags, skill_tags) VALUES
    (1, 'film', 'NSS Film Fest', 'Cinematography', 'film, science-communication', 'camera-work:solo, time-management:reflection, finalist:outcome')`);
  oldDb.exec(`INSERT INTO capabilities (experience_id, skill, ownership) VALUES ('1', 'Camera operation', 'Team')`);
  oldDb.exec(`INSERT INTO connections (experience_id, category, shape_type, name, description) VALUES
    ('1', 'External', 'mentor', 'Prof. Sanjeev G', 'gave access'), ('1', 'External', 'judge', 'NSS Film Fest', 'screening body')`);
  oldDb.exec(`INSERT INTO outcomes (experience_id, description, claim_type, metric) VALUES ('1', 'Festival finalist', 'Qualitative', 'Finalist (not winner)')`);
  oldDb.exec(`INSERT INTO reflections (experience_id, learning) VALUES ('1', 'Time management')`);
  oldDb.exec(`INSERT INTO artifacts (experience_id, title, type, location, description) VALUES
    ('1', 'Short film', 'Website (YouTube)', 'https://www.youtube.com/watch?v=abc', 'posted 2017'),
    ('1', 'Project post', 'URL', 'https://www.linkedin.com/in/x/details/projects/ (project ID 123)', 'LinkedIn project'),
    ('1', 'Deck', 'PDF', 'F:\\\\old\\\\place\\\\deck.pdf', 'the deck'),
    ('1', 'Lost report', 'PDF', 'Z:\\\\nowhere\\\\report.pdf', 'thesis report')`);

  db = new Database(":memory:");
  db.exec(SCHEMA_SQL);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('achievement', 'IISER Pune / NSS Film Fest', 'Cinematography')");
});

afterEach(() => {
  oldDb.close();
  db.close();
  rmSync(dir, { recursive: true, force: true });
});

const opts = () => ({ map: { 1: 1 }, inboxDir: join(dir, "inbox"), repoRoot: dir });

test("imports every old row as an unconfirmed draft, sourced from one import chunk", () => {
  const report = importExperienceDb(oldDb, db, opts());
  expect(report).toEqual({ chunks: 1, artifacts: 4, parties: 2, facts: 1, learnings: 1, skills: 2, tags: 2 });

  const chunk = db.query("SELECT * FROM chunk").get() as any;
  expect(chunk.raw_text.startsWith(IMPORT_MARKER)).toBe(true);
  expect(chunk.provenance).toBe("assistant_writeup");

  const artifacts = db.query("SELECT title, kind, location, public, held, note, status FROM artifact ORDER BY id").all() as any[];
  expect(artifacts[0]).toMatchObject({ kind: "video", location: "https://www.youtube.com/watch?v=abc", public: 1, status: "unconfirmed" });
  expect(artifacts[1]).toMatchObject({ kind: "post", location: "https://www.linkedin.com/in/x/details/projects/" });
  expect(artifacts[1].note).toContain("LinkedIn project ID 123");
  expect(artifacts[2]).toMatchObject({ kind: "file", location: "inbox/easyflux/deck.pdf", public: 0, held: 1 });
  expect(artifacts[3]).toMatchObject({ kind: "file", held: 0 });

  expect(db.query("SELECT p.kind, p.name, ep.role, ep.status FROM experience_party ep JOIN party p ON p.id = ep.party_id ORDER BY ep.id").all()).toEqual([
    { kind: "person", name: "Prof. Sanjeev G", role: "mentor", status: "unconfirmed" },
    { kind: "organisation", name: "NSS Film Fest", role: "judge", status: "unconfirmed" },
  ]);

  const fact = db.query("SELECT statement, kind, status FROM fact").get() as any;
  expect(fact).toEqual({ statement: "Festival finalist (Finalist (not winner))", kind: "outcome", status: "unconfirmed" });
  expect((db.query("SELECT quote FROM fact_source").get() as any).quote).toBe("Festival finalist");

  expect(db.query("SELECT section, body, status FROM context").get()).toEqual({ section: "learned", body: "Time management", status: "unconfirmed" });
  expect((db.query("SELECT name FROM skill ORDER BY name").all() as any[]).map((r) => r.name)).toEqual(["Camera operation", "camera work"]);
  expect((db.query("SELECT name FROM builder_experience_tag ORDER BY name").all() as any[]).map((r) => r.name)).toEqual(["film", "science-communication"]);
});

test("refuses to import twice", () => {
  importExperienceDb(oldDb, db, opts());
  expect(() => importExperienceDb(oldDb, db, opts())).toThrow(/already imported/);
});

test("refuses an old Experience with no mapping, and writes nothing", () => {
  expect(() => importExperienceDb(oldDb, db, { ...opts(), map: {} })).toThrow(/no mapping for old experience 1/);
  expect(db.query("SELECT count(*) AS n FROM chunk").get()).toEqual({ n: 0 });
});
```

- [ ] **Step 2: Run the test to see it fail**

Run: `bun test scripts/portfolio/import-experience-db.test.ts`
Expected: FAIL, `Cannot find module './import-experience-db'`.

- [ ] **Step 3: Write `scripts/portfolio/import-experience-db.ts`**

```ts
// One-off: imports the job seeker's earlier inbox/experience.db into the
// Portfolio as unconfirmed drafts (spec decision 14). Nothing it writes is
// confirmed -- each Experience's drafts go through a batch Read-back next.
//
// Run: bun scripts/portfolio/import-experience-db.ts
import { Database } from "bun:sqlite";
import { existsSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { DEFAULT_ROOT, openForWrite, closeWrite } from "./write";

export const IMPORT_MARKER = "Imported from inbox/experience.db";

// old experiences.id -> portfolio experience.id, matched by org and title on 2026-09-24
export const EXPERIENCE_MAP: Record<number, number> = { 1: 2, 2: 5, 3: 4, 4: 7, 5: 8, 6: 9, 7: 6, 8: 1 };

export interface ImportReport { chunks: number; artifacts: number; parties: number; facts: number; learnings: number; skills: number; tags: number }

const NOT_SKILL_SUFFIXES = new Set(["reflection", "outcome"]);

function filesByName(dir: string, repoRoot: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) for (const [k, v] of filesByName(p, repoRoot)) out.set(k, v);
    else out.set(entry.name, relative(repoRoot, p).replaceAll("\\", "/"));
  }
  return out;
}

function toArtifact(a: any, inboxFiles: Map<string, string>) {
  const loc = String(a.location ?? "").trim();
  if (/^https?:\/\//.test(loc)) {
    const m = loc.match(/^(\S+)\s*\(project ID (\d+)\)$/);
    const url = m ? m[1] : loc;
    const kind = /youtube\.com|youtu\.be/.test(url) ? "video"
      : /linkedin\.com/.test(url) ? "post"
      : /news/i.test(a.type ?? "") ? "article"
      : "web_page";
    const note = [a.description, m ? `LinkedIn project ID ${m[2]}` : null].filter(Boolean).join(" | ");
    return { kind, location: url, public: 1, held: 1, note };
  }
  const name = loc.split(/[\\/]/).pop()!;
  const inInbox = inboxFiles.get(name);
  if (inInbox) return { kind: "file", location: inInbox, public: 0, held: 1, note: [a.description, `originally at ${loc}`].filter(Boolean).join(" | ") };
  return { kind: "file", location: loc, public: 0, held: existsSync(loc) ? 1 : 0, note: a.description ?? null };
}

export function importExperienceDb(
  oldDb: Database,
  db: Database,
  opts: { map: Record<number, number>; inboxDir: string; repoRoot: string },
): ImportReport {
  const already = db.query("SELECT 1 FROM chunk WHERE raw_text LIKE ? LIMIT 1").get(`${IMPORT_MARKER}%`);
  if (already) throw new Error("experience.db is already imported (an import chunk exists)");

  const inboxFiles = filesByName(opts.inboxDir, opts.repoRoot);
  const report: ImportReport = { chunks: 0, artifacts: 0, parties: 0, facts: 0, learnings: 0, skills: 0, tags: 0 };
  const rowsFor = (table: string, oldId: number) => oldDb.query(`SELECT * FROM ${table} WHERE experience_id = ? ORDER BY id`).all(String(oldId)) as any[];
  const addSkill = (name: string) => { report.skills += db.query("INSERT OR IGNORE INTO skill (name, kind) VALUES (?, 'skill')").run(name).changes; };

  db.transaction(() => {
    for (const old of oldDb.query("SELECT * FROM experiences ORDER BY id").all() as any[]) {
      const expId = opts.map[old.id];
      if (expId === undefined) throw new Error(`no mapping for old experience ${old.id} (${old.slug})`);
      const artifacts = rowsFor("artifacts", old.id);
      const capabilities = rowsFor("capabilities", old.id);
      const connections = rowsFor("connections", old.id);
      const outcomes = rowsFor("outcomes", old.id);
      const reflections = rowsFor("reflections", old.id);

      const rawText = `${IMPORT_MARKER} (old experience id ${old.id}, ${old.slug}):\n` +
        JSON.stringify({ experience: old, artifacts, capabilities, connections, outcomes, reflections }, null, 2);
      const chunkId = (db.query("INSERT INTO chunk (experience_id, raw_text, provenance) VALUES (?, ?, 'assistant_writeup') RETURNING id").get(expId, rawText) as any).id;
      report.chunks++;

      for (const a of artifacts) {
        const x = toArtifact(a, inboxFiles);
        db.query("INSERT INTO artifact (experience_id, kind, title, location, public, held, note) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(expId, x.kind, a.title, x.location, x.public, x.held, x.note);
        report.artifacts++;
      }

      for (const c of connections) {
        const kind = /^(Prof|Dr|Mr|Ms|Mrs)\.?\s/i.test(c.name) ? "person" : "organisation";
        db.query("INSERT OR IGNORE INTO party (kind, name) VALUES (?, ?)").run(kind, c.name);
        const partyId = (db.query("SELECT id FROM party WHERE kind = ? AND name = ?").get(kind, c.name) as any).id;
        db.query("INSERT INTO experience_party (experience_id, party_id, role, note) VALUES (?, ?, ?, ?)")
          .run(expId, partyId, c.shape_type ?? c.category, [c.category, c.description].filter(Boolean).join(": "));
        report.parties++;
      }

      for (const o of outcomes) {
        const statement = o.metric ? `${o.description} (${o.metric})` : o.description;
        const factId = (db.query("INSERT INTO fact (statement, kind) VALUES (?, 'outcome') RETURNING id").get(statement) as any).id;
        db.query("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (?, ?, ?)").run(factId, chunkId, o.description);
        report.facts++;
      }

      for (const r of reflections) {
        const contextId = (db.query("INSERT INTO context (experience_id, section, body, happened_precision) VALUES (?, 'learned', ?, 'within_experience') RETURNING id").get(expId, r.learning) as any).id;
        db.query("INSERT INTO context_source (context_id, chunk_id, quote) VALUES (?, ?, ?)").run(contextId, chunkId, r.learning);
        report.learnings++;
      }

      for (const c of capabilities) addSkill(c.skill);
      for (const t of String(old.skill_tags ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
        const [name, suffix] = t.split(":");
        if (!NOT_SKILL_SUFFIXES.has(suffix)) addSkill(name.replaceAll("-", " "));
      }

      for (const t of String(old.domain_tags ?? "").split(",").map((s) => s.trim()).filter(Boolean)) {
        report.tags += db.query("INSERT OR IGNORE INTO tag (name) VALUES (?)").run(t).changes;
        const tagId = (db.query("SELECT id FROM tag WHERE name = ?").get(t) as any).id;
        db.query("INSERT OR IGNORE INTO experience_tag (experience_id, tag_id) VALUES (?, ?)").run(expId, tagId);
      }
    }
  })();
  return report;
}

if (import.meta.main) {
  const oldDb = new Database(join(DEFAULT_ROOT, "inbox", "experience.db"), { readonly: true });
  const db = openForWrite("8. migrate");
  try {
    const report = importExperienceDb(oldDb, db, { map: EXPERIENCE_MAP, inboxDir: join(DEFAULT_ROOT, "inbox"), repoRoot: DEFAULT_ROOT });
    console.log(JSON.stringify(report));
  } finally {
    oldDb.close();
    closeWrite(db);
  }
}
```

- [ ] **Step 4: Run the tests**

Run: `bun test scripts/portfolio/`
Expected: all pass.

- [ ] **Step 5: Run it on the real db**

Run: `bun scripts/portfolio/import-experience-db.ts`
Expected: one JSON line with `"chunks":8`, `"artifacts":16`, `"parties":12`, `"facts":24` and `"learnings":23`. The skills and tags counts are whatever the unique names come to.

Then check: the confirmed Fact count is still 208, and `SELECT count(*) FROM fact WHERE status='unconfirmed'` is 24. Run `bun scripts/portfolio/import-experience-db.ts` again and expect `already imported`.

- [ ] **Step 6: Commit**

```bash
git add scripts/portfolio/import-experience-db.ts scripts/portfolio/import-experience-db.test.ts portfolio/portfolio.db
git commit -m "Import the earlier experience.db into the Portfolio as unconfirmed drafts

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

### Task 7: Retire `apply.ts` and update the agent docs

**Files:**
- Delete: `scripts/portfolio/apply.ts`, `scripts/portfolio/apply.test.ts`
- Modify: `portfolio/portfolio.md`, `CLAUDE.md` (folder tree only; the rest is Plan 4)

**Interfaces:**
- Consumes: everything above. After this task, `write.ts` is the documented way to write.

- [ ] **Step 1: Load `mattpocock-skills:writing-for-agents`**

Draft the doc changes below, then check them against it.

- [ ] **Step 2: Delete apply.ts**

```bash
git rm scripts/portfolio/apply.ts scripts/portfolio/apply.test.ts
```

- [ ] **Step 3: Rewrite `portfolio/portfolio.md`**

Keep its current sections on the confirm rule, Tables and What the builder may read, with these changes:

- **Opening paragraph:** replace "The only writer is `scripts/portfolio/apply.ts`… never edit this file's rows any other way." with: "Write through a write session (`scripts/portfolio/write.ts`, see "Writing"). Every insert, update and delete is recorded in `row_history` automatically."
- **Confirm-rule gate table:** add the rows `artifact | own_work still NULL` and `experience_party | (read-back only)`.
- **Batch Read-back:** add a line under the confirm rule: "A Read-back covers everything drafted from one source at once. Several rows point at the same `readback_id`, and each is confirmed or corrected on its own."
- **Tables:** add entries for `artifact` (kind, location, `public`/`own_work`/`held`, confirm gate), `party`/`experience_party`, `tag`/`experience_tag`, `write_context`, the new columns (`chunk.artifact_id`, `chunk.provenance`, `fact.kind`, `fact_number.basis_note`, `skill.kind` = skill|tool), and `context` `section='learned'` as where learnings live. Rewrite the `row_history` entry: automatic insert/update/delete snapshots with `reply_text` from the write session, plus legacy `edit_*`/`drop` rows from the retired apply.ts.
- **Builder views:** add `builder_artifact`, `builder_linkable_artifact` (what a Sent Document may link), `builder_party`, `builder_skill` and `builder_experience_tag`.
- **Replace "Editing and dropping" and "Adding data"** with one section:

````markdown
## Writing

Open a write session with the job seeker's words that drove the change, write
plain SQL, and close it. Put the script in the scratchpad and `bun run` it.

```ts
import { openForWrite, closeWrite } from "F:/navigator/scripts/portfolio/write.ts";
const db = openForWrite("<the job seeker's reply, verbatim>");
try {
  db.transaction(() => {
    // INSERT / UPDATE / DELETE as needed
  })();
} finally {
  closeWrite(db);
}
```

`openForWrite` backs up `portfolio.db` to `data/backups/` (keeping the last 20),
and `closeWrite` checks the two-file rule. Each change lands in `row_history`
with those words.

- **Widening or contradicting a confirmed row** (it would claim more, or
  conflicts with what's stored): set `status='unconfirmed'` in the same UPDATE,
  so it drops out of the builder views until the next Read-back. Narrowing
  (claiming less) is applied in place.
- **Deleting a Fact** that anything still cites is refused by its foreign keys.
  Delete or repoint the citing rows first, in the same transaction.
- **Undo** any recorded change: `bun scripts/portfolio/undo.ts <row_history id> "<words>"`.
- **After a schema change** to `scripts/portfolio/schema.ts`, run
  `bun scripts/portfolio/migrate.ts` (additive, idempotent), then
  `bun test scripts/portfolio/`.
````

- [ ] **Step 4: Update `CLAUDE.md`'s folder tree**

Replace the `portfolio/` block's first line and add `inbox/`:

```
├── inbox/               raw career material in any format (stories, PDFs, drafts), the source the Portfolio is built from
├── portfolio/           career context on a timeline; exactly two files, nothing else beside them
```

- [ ] **Step 5: Run the whole suite**

Run: `bun test scripts/ resume/`
Expected: all pass. No test file references `apply.ts` any more.

Run: `git grep -n "apply.ts" -- ':!docs/research' ':!docs/superpowers'`
Expected: only historical comments (`resume/access-contract.ts`, `schema.ts`'s header notes). Reword any that tell a reader to *use* apply.ts.

- [ ] **Step 6: Commit**

```bash
git add -A scripts/portfolio portfolio/portfolio.md CLAUDE.md
git commit -m "Retire apply.ts in favour of write sessions, and document the v2 Portfolio

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

---

## After this plan

Plans 2–4 (spec, "Plans") are written next, against the schema this plan produces. Plan 2 (`/ingest`) runs the first batch Read-backs: the 24 imported outcome Facts, 16 Artifacts and 12 people and organisations, the six `master_cv_draft.pdf` figures, the Fact 9 correction, the Claim limit #8 widening, and capturing the LinkedIn project and GitHub Artifacts. Then `inbox/experience.db` is retired.
