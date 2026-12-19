// Everything still waiting on a Read-back for one Experience, with what
// blocks each Fact and Artifact from confirming -- the material for one
// batch Read-back (see .claude/skills/yaarjoy-navi-ingest/SKILL.md). An open
// question listed in inbox/.parked (parked.ts) is held out of the Read-back,
// under `parked` with the issue it waits on.
//
// Run: bun scripts/portfolio/pending.ts              one line per Experience with drafts
//      bun scripts/portfolio/pending.ts <experience_id>   that Experience's drafts, as JSON
import { Database } from "bun:sqlite";
import { join } from "node:path";
import { REPO_ROOT, dbPath } from "./write";
import { openDb } from "../data-dir";
import { type Parked, parkedOpenQuestion, readParked } from "./parked";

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
  defenceCards: Row[];
  openQuestions: Row[];
  parked: (Row & { issue: number })[];
}

export function pendingDrafts(db: Database, experienceId: number, parkedItems: Parked[] = []): PendingDrafts {
  const openQuestions = (db.query(
    `SELECT q.* FROM open_question q JOIN chunk c ON c.id = q.chunk_id
     WHERE c.experience_id = ? AND q.answer IS NULL ORDER BY q.id`,
  ).all(experienceId) as Row[]).map((q) => ({ ...q, issue: parkedOpenQuestion(parkedItems, q.id) }));
  const facts = (db.query(
    `SELECT DISTINCT f.* FROM fact f JOIN fact_source fs ON fs.fact_id = f.id JOIN chunk c ON c.id = fs.chunk_id
     WHERE c.experience_id = ? AND f.status = 'unconfirmed' ORDER BY f.id`,
  ).all(experienceId) as Row[]).map((f) => {
    const numbers = db.query("SELECT * FROM fact_number WHERE fact_id = ? ORDER BY id").all(f.id) as Row[];
    // #1116: an unknown owner, date or number precision no longer blocks; Claude fills the gap and keeps a private inferred_note.
    return { ...f, numbers, blockers: [] as string[] };
  });
  const artifacts = (db.query("SELECT * FROM artifact WHERE experience_id = ? AND status = 'unconfirmed' ORDER BY id").all(experienceId) as Row[])
    .map((a) => ({ ...a, blockers: a.own_work === null ? ["own_work"] : [] }));
  // Blockers mirror the confirm gates in schema.ts: an artifact needs own_work; a non-weakness attribute needs evidence.
  const context = (db.query("SELECT * FROM context WHERE experience_id = ? AND status = 'unconfirmed' ORDER BY id").all(experienceId) as Row[])
    .map((c) => ({ ...c, blockers: [] as string[] }));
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
    // A defence card (#1185) is read back with the lowest-numbered Experience its Facts were told under; a card with no Fact has none, and shows nowhere.
    defenceCards: (db.query(
      `SELECT dc.* FROM defence_card dc WHERE dc.status = 'unconfirmed' AND
         (SELECT MIN(c.experience_id) FROM defence_card_fact dcf JOIN fact_source fs ON fs.fact_id = dcf.fact_id JOIN chunk c ON c.id = fs.chunk_id
          WHERE dcf.defence_card_id = dc.id) = ? ORDER BY dc.id`,
    ).all(experienceId) as Row[]).map((d) => {
      const facts = db.query("SELECT f.id, f.statement, f.status FROM defence_card_fact dcf JOIN fact f ON f.id = dcf.fact_id WHERE dcf.defence_card_id = ? ORDER BY f.id").all(d.id) as Row[];
      return { ...d, facts, blockers: facts.some((f) => f.status !== "confirmed") ? ["fact"] : [] };
    }),
    openQuestions: openQuestions.filter((q) => q.issue === undefined).map(({ issue, ...q }) => q),
    parked: openQuestions.filter((q) => q.issue !== undefined) as (Row & { issue: number })[],
  };
}

export interface PendingSummary {
  experience_id: number;
  org: string;
  title: string;
  total: number;
  parked: { issue: number; count: number }[];
}

export function pendingSummary(db: Database, parkedItems: Parked[] = []): PendingSummary[] {
  const out: PendingSummary[] = [];
  for (const e of db.query("SELECT id, org, title FROM experience ORDER BY id").all() as Row[]) {
    const { parked: held, ...drafts } = pendingDrafts(db, e.id, parkedItems);
    const total = Object.values(drafts).reduce((sum, rows) => sum + rows.length, 0);
    const parked: PendingSummary["parked"] = [];
    for (const r of held) {
      const p = parked.find((x) => x.issue === r.issue);
      if (p) p.count++;
      else parked.push({ issue: r.issue, count: 1 });
    }
    if (total || parked.length) out.push({ experience_id: e.id, org: e.org, title: e.title, total, parked });
  }
  return out;
}

if (import.meta.main) {
  const db = openDb(dbPath(), { readonly: true });
  const parked = readParked(join(REPO_ROOT, "inbox"));
  const arg = process.argv[2];
  const line = (id: number, count: number, state: string, s: PendingSummary) =>
    console.log(`${String(id).padStart(3)}  ${String(count).padStart(4)} ${state}  ${s.org} -- ${s.title}`);
  if (arg) console.log(JSON.stringify(pendingDrafts(db, Number(arg), parked), null, 2));
  else for (const s of pendingSummary(db, parked)) {
    if (s.total) line(s.experience_id, s.total, "pending", s);
    for (const p of s.parked) line(s.experience_id, p.count, `parked #${p.issue}`, s);
  }
  db.close();
}
