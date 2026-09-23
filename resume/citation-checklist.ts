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

interface ExperienceRow {
  id: number;
  org: string;
  title: string;
}

export function citationChecklist(db: Database): ChecklistExperience[] {
  const experiences = db.query("SELECT id, org, title FROM builder_experience ORDER BY id").all() as ExperienceRow[];
  return experiences.map((ex) => ({
    ...ex,
    facts: db
      .query(
        `SELECT f.id, f.statement FROM builder_fact f
         JOIN builder_fact_experience fe ON fe.fact_id = f.id
         WHERE fe.experience_id = ?
         ORDER BY f.id`
      )
      .all(ex.id) as ChecklistFact[],
  }));
}
