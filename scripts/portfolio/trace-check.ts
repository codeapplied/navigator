// Trace listing (#1107 D6): which `quoting` claims lack a speaker, a source artifact or a quote position, and,
// apart, which rows have no stance yet. Read-only. Rows with no stance are "stance unknown", not failures.
//
//   bun scripts/portfolio/trace-check.ts
import type { Database } from "bun:sqlite";
import { openDb } from "../data-dir";
import { dbPath } from "./write";

export interface TraceReport {
  quotingTotal: number;
  quotingGaps: { id: number; statement: string; missing: string[] }[];
  stanceUnknown: { id: number; statement: string }[];
}

export function traceCheck(db: Database): TraceReport {
  const quoting = db.query(
    `SELECT v.id, v.statement, v.speaker_party_id, v.source_artifact_id,
            EXISTS (SELECT 1 FROM viewpoint_source s WHERE s.viewpoint_id = v.id AND s.locator IS NOT NULL AND s.locator <> '') AS has_position
     FROM viewpoint v WHERE v.stance = 'quoting' ORDER BY v.id`,
  ).all() as { id: number; statement: string; speaker_party_id: number | null; source_artifact_id: number | null; has_position: number }[];
  const quotingGaps = quoting
    .map((q) => ({
      id: q.id,
      statement: q.statement,
      missing: [q.speaker_party_id == null && "speaker", q.source_artifact_id == null && "source artifact", !q.has_position && "quote position"].filter(Boolean) as string[],
    }))
    .filter((g) => g.missing.length > 0);
  const stanceUnknown = db.query("SELECT id, statement FROM viewpoint WHERE stance IS NULL ORDER BY id").all() as { id: number; statement: string }[];
  return { quotingTotal: quoting.length, quotingGaps, stanceUnknown };
}

if (import.meta.main) {
  const r = traceCheck(openDb(dbPath(), { readonly: true }));
  console.log(`quoting claims: ${r.quotingTotal}; with a gap: ${r.quotingGaps.length}; stance unknown: ${r.stanceUnknown.length}`);
  for (const g of r.quotingGaps) console.log(`GAP #${g.id}: ${g.statement} (missing ${g.missing.join(", ")})`);
  for (const u of r.stanceUnknown) console.log(`stance unknown #${u.id}: ${u.statement}`);
}
