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
  // Existence is checked directly: bun's run().changes also counts the rows a
  // history trigger writes, so it can't tell a new row from an ignored one.
  const addSkill = (name: string) => {
    if (db.query("SELECT 1 FROM skill WHERE name = ?").get(name)) return;
    db.query("INSERT INTO skill (name, kind) VALUES (?, 'skill')").run(name);
    report.skills++;
  };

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
        if (!db.query("SELECT 1 FROM tag WHERE name = ?").get(t)) {
          db.query("INSERT INTO tag (name) VALUES (?)").run(t);
          report.tags++;
        }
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
