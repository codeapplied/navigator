// Applies the job seeker's Read-back reply: saves it verbatim as an own_words
// chunk, records the Read-back, sets fields, answers open questions and
// confirms rows, in that order. Adding or deleting rows varies too much for a
// fixed shape: call applyReadback from code inside the same withWrite and use
// the returned chunk id for the new rows' sources.
//
//   @'
//   {"experience_id": 1, "reply": "<the reply, verbatim>",
//    "set": [{"table": "fact", "id": 3, "fields": {"statement": "..."}}],
//    "answers": [{"question": 127, "answer": "..."}],
//    "confirm": [{"table": "fact", "id": 3}],
//    "endorse": [{"id": 8, "endorsement": "agree", "why": "<their words>"}]}   (#1104)
//   '@ | bun scripts/portfolio/apply-readback.ts
import type { Database } from "bun:sqlite";
import { recordReadback, confirmRows } from "./readback";
import { withWrite } from "./write";

export interface ReadbackPlan {
  experience_id: number;
  reply: string;
  set?: { table: string; id: number; fields: Record<string, string | number | null> }[];
  answers?: { question: number; answer: string }[];
  confirm?: { table: string; id: number }[];
  // A viewpoint's endorsement and why (#1104). Runs after confirm: agree and partly
  // need the row's Read-back confirmed (the viewpoint_endorsement_gate_* triggers).
  // The why is saved as a viewpoint_source on this reply's own_words chunk.
  endorse?: { id: number; endorsement: "agree" | "partly" | "curious" | "reject"; why?: string }[];
}

function setFields(db: Database, table: string, id: number, fields: Record<string, string | number | null>): void {
  const cols = new Set((db.query(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
  if (!cols.size) throw new Error(`no table ${table}`);
  const names = Object.keys(fields);
  for (const n of names) {
    if (n === "id") throw new Error(`${table} id is not settable`);
    if (!cols.has(n)) throw new Error(`${table} has no column ${n}`);
  }
  if (!db.query(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) throw new Error(`${table} ${id} matches no row`);
  db.query(`UPDATE ${table} SET ${names.map((n) => `"${n}" = ?`).join(", ")} WHERE id = ?`).run(...names.map((n) => fields[n]), id);
}

export function applyReadback(db: Database, plan: ReadbackPlan): { chunk: number; readback: number } {
  const chunk = (db.query("INSERT INTO chunk (experience_id, raw_text, provenance) VALUES (?, ?, 'own_words') RETURNING id").get(plan.experience_id, plan.reply) as { id: number }).id;
  const readback = recordReadback(db, chunk, plan.reply);
  for (const s of plan.set ?? []) setFields(db, s.table, s.id, s.fields);
  for (const a of plan.answers ?? []) {
    if (!db.query("SELECT 1 FROM open_question WHERE id = ?").get(a.question)) throw new Error(`open_question ${a.question} matches no row`);
    db.query("UPDATE open_question SET answer = ?, answered_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = ?").run(a.answer, a.question);
  }
  confirmRows(db, readback, plan.confirm ?? []);
  for (const e of plan.endorse ?? []) {
    if (!db.query("SELECT 1 FROM viewpoint WHERE id = ?").get(e.id)) throw new Error(`viewpoint ${e.id} matches no row`);
    db.query("UPDATE viewpoint SET endorsement = ? WHERE id = ?").run(e.endorsement, e.id);
    if (e.why?.trim()) db.query("INSERT INTO viewpoint_source (viewpoint_id, chunk_id, quote) VALUES (?, ?, ?)").run(e.id, chunk, e.why.trim());
  }
  return { chunk, readback };
}

if (import.meta.main) {
  const input = await Bun.stdin.text();
  if (!input.trim()) {
    console.error("Usage: pipe a Read-back plan as JSON into bun scripts/portfolio/apply-readback.ts (see the header comment)");
    process.exit(2);
  }
  const plan = JSON.parse(input) as ReadbackPlan;
  console.log(JSON.stringify(withWrite(plan.reply, (db) => applyReadback(db, plan))));
}
