// Everything still waiting on a Read-back for one Experience, with what
// blocks each Fact and Artifact from confirming -- the material for one
// batch Read-back (see .claude/skills/yaarjoy-navi-ingest/SKILL.md).
//
// Run: bun scripts/portfolio/pending.ts              one line per Experience with drafts
//      bun scripts/portfolio/pending.ts <experience_id>   that Experience's drafts, as JSON
import { Database } from "bun:sqlite";
import { DEFAULT_ROOT, dbPath } from "./write";

type Row = Record<string, any>;
export type PendingFact = Row & { numbers: Row[]; blockers: string[] };
export interface PendingDrafts {
  facts: PendingFact[];
  context: Row[];
  artifacts: Row[];
  parties: Row[];
  claimLimits: Row[];
  attributes: Row[];
  viewpoints: Row[];
  goals: Row[];
  openQuestions: Row[];
}

export function pendingDrafts(db: Database, experienceId: number): PendingDrafts {
  const facts = (db.query(
    `SELECT DISTINCT f.* FROM fact f JOIN fact_source fs ON fs.fact_id = f.id JOIN chunk c ON c.id = fs.chunk_id
     WHERE c.experience_id = ? AND f.status = 'unconfirmed' ORDER BY f.id`,
  ).all(experienceId) as Row[]).map((f) => {
    const numbers = db.query("SELECT * FROM fact_number WHERE fact_id = ? ORDER BY id").all(f.id) as Row[];
    const blockers: string[] = [];
    if (f.ownership === "unknown") blockers.push("ownership");
    if (f.happened_precision === "unknown") blockers.push("date");
    for (const n of numbers) if (n.precision === "unknown") blockers.push(`precision of ${n.label}`);
    return { ...f, numbers, blockers };
  });
  const artifacts = (db.query("SELECT * FROM artifact WHERE experience_id = ? AND status = 'unconfirmed' ORDER BY id").all(experienceId) as Row[])
    .map((a) => ({ ...a, blockers: a.own_work === null ? ["own_work"] : [] }));
  // Blockers mirror the confirm gates in schema.ts: context needs a date; a non-weakness attribute needs evidence.
  const context = (db.query("SELECT * FROM context WHERE experience_id = ? AND status = 'unconfirmed' ORDER BY id").all(experienceId) as Row[])
    .map((c) => ({ ...c, blockers: c.happened_precision === "unknown" ? ["date"] : [] }));
  const attributes = (db.query(
    `SELECT a.*, EXISTS (SELECT 1 FROM attribute_evidence e WHERE e.attribute_id = a.id) AS has_evidence
     FROM attribute a WHERE a.experience_id = ? AND a.status = 'inferred' ORDER BY a.id`,
  ).all(experienceId) as Row[])
    .map(({ has_evidence, ...a }) => ({ ...a, blockers: a.kind !== "weakness" && !has_evidence ? ["evidence"] : [] }));
  return {
    facts,
    context,
    artifacts,
    parties: db.query(
      `SELECT ep.*, p.kind AS party_kind, p.name FROM experience_party ep JOIN party p ON p.id = ep.party_id
       WHERE ep.experience_id = ? AND ep.status = 'unconfirmed' ORDER BY ep.id`,
    ).all(experienceId) as Row[],
    claimLimits: db.query("SELECT * FROM claim_limit WHERE experience_id = ? AND status = 'unconfirmed' ORDER BY id").all(experienceId) as Row[],
    attributes,
    // A viewpoint or goal need not belong to one Experience; it is read back with the Experience its source was told under.
    viewpoints: db.query(
      `SELECT DISTINCT v.* FROM viewpoint v JOIN viewpoint_source s ON s.viewpoint_id = v.id JOIN chunk c ON c.id = s.chunk_id
       WHERE c.experience_id = ? AND v.status = 'unconfirmed' ORDER BY v.id`,
    ).all(experienceId) as Row[],
    goals: db.query(
      `SELECT DISTINCT g.* FROM goal g JOIN goal_source s ON s.goal_id = g.id JOIN chunk c ON c.id = s.chunk_id
       WHERE c.experience_id = ? AND g.status = 'unconfirmed' ORDER BY g.id`,
    ).all(experienceId) as Row[],
    openQuestions: db.query(
      `SELECT q.* FROM open_question q JOIN chunk c ON c.id = q.chunk_id
       WHERE c.experience_id = ? AND q.answer IS NULL ORDER BY q.id`,
    ).all(experienceId) as Row[],
  };
}

export function pendingSummary(db: Database): { experience_id: number; org: string; title: string; total: number }[] {
  const out: { experience_id: number; org: string; title: string; total: number }[] = [];
  for (const e of db.query("SELECT id, org, title FROM experience ORDER BY id").all() as Row[]) {
    const total = Object.values(pendingDrafts(db, e.id)).reduce((sum, rows) => sum + rows.length, 0);
    if (total) out.push({ experience_id: e.id, org: e.org, title: e.title, total });
  }
  return out;
}

if (import.meta.main) {
  const db = new Database(dbPath(DEFAULT_ROOT), { readonly: true });
  const arg = process.argv[2];
  if (arg) console.log(JSON.stringify(pendingDrafts(db, Number(arg)), null, 2));
  else for (const s of pendingSummary(db)) console.log(`${String(s.experience_id).padStart(3)}  ${String(s.total).padStart(4)} pending  ${s.org} -- ${s.title}`);
  db.close();
}
