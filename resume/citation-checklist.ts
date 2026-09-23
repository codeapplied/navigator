// The base-Resume citation checklist (issue #51): a pure, standalone helper
// that mechanically enumerates every confirmed Experience together with
// every confirmed Fact under it, so an agent assembling a base Resume's
// Selection (issue #49) has a complete checklist and can't miss an
// Experience or Fact by omission. It only produces the checklist -- it never
// writes Bullet wording, and it is not wired into check.ts/render.ts/
// build-log.ts.
//
// Access contract (portfolio.md, wayfinder issue #11): this file may only
// query builder_* views, never a base table -- enforced by this file's own
// "never names a base table" test in citation-checklist.test.ts.
import { Database } from "bun:sqlite";

export interface ChecklistFact {
  id: number;
  statement: string;
}

export interface ChecklistExperience {
  id: number;
  org: string;
  title: string;
  facts: ChecklistFact[];
}

interface ChecklistRow {
  experience_id: number;
  org: string;
  title: string;
  fact_id: number | null;
  statement: string | null;
}

// One query (a LEFT JOIN through the experience -> Fact chain, rather than
// one query per Experience) so a checklist covering the whole Portfolio
// costs a single round trip regardless of how many Experiences it lists.
// The LEFT JOIN is what lets an Experience with zero confirmed Facts still
// appear, with fact_id/statement NULL, instead of being dropped by an INNER
// JOIN.
export function citationChecklist(db: Database): ChecklistExperience[] {
  const rows = db
    .query(
      `SELECT e.id AS experience_id, e.org, e.title, f.id AS fact_id, f.statement
       FROM builder_experience e
       LEFT JOIN builder_fact_experience fe ON fe.experience_id = e.id
       LEFT JOIN builder_fact f ON f.id = fe.fact_id
       ORDER BY e.id, f.id`
    )
    .all() as ChecklistRow[];

  const byExperience = new Map<number, ChecklistExperience>();
  for (const row of rows) {
    let entry = byExperience.get(row.experience_id);
    if (!entry) {
      entry = { id: row.experience_id, org: row.org, title: row.title, facts: [] };
      byExperience.set(row.experience_id, entry);
    }
    if (row.fact_id != null) entry.facts.push({ id: row.fact_id, statement: row.statement! });
  }
  return [...byExperience.values()];
}
