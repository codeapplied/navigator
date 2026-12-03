// The "who shaped me" listing (#1104, #1098 D4): speakers whose quoted claims
// the job seeker endorsed (agree or partly), grouped by the source they said
// it in. Read-only; no table: it is read from `viewpoint` (confirmed rows).
// A source's title stands for the topic until a topic column is wanted.
//
//   bun scripts/portfolio/influences.ts
import type { Database } from "bun:sqlite";
import { dbPath } from "./write";
import { openDb } from "../data-dir";

export interface Influence {
  speaker: string;
  sources: { source: string; claims: { statement: string; endorsement: string; locators: string[] }[] }[];
}

export function influences(db: Database): Influence[] {
  const rows = db.query(
    `SELECT v.id, v.statement, v.endorsement, p.name AS speaker, a.title AS source
       FROM viewpoint v JOIN party p ON p.id = v.speaker_party_id JOIN artifact a ON a.id = v.source_artifact_id
      WHERE v.stance = 'quoting' AND v.status = 'confirmed' AND v.endorsement IN ('agree','partly')
      ORDER BY p.name, a.title, v.id`,
  ).all() as { id: number; statement: string; endorsement: string; speaker: string; source: string }[];
  const out: Influence[] = [];
  for (const r of rows) {
    const locators = (db.query("SELECT locator FROM viewpoint_source WHERE viewpoint_id = ? AND locator IS NOT NULL ORDER BY id").all(r.id) as { locator: string }[]).map((l) => l.locator);
    let who = out.find((o) => o.speaker === r.speaker);
    if (!who) out.push((who = { speaker: r.speaker, sources: [] }));
    let src = who.sources.find((s) => s.source === r.source);
    if (!src) who.sources.push((src = { source: r.source, claims: [] }));
    src.claims.push({ statement: r.statement, endorsement: r.endorsement, locators });
  }
  return out;
}

export function renderInfluences(list: Influence[]): string {
  if (!list.length) return "No endorsed quoted claims yet.";
  return list
    .map((w) => {
      const n = w.sources.reduce((s, x) => s + x.claims.length, 0);
      const body = w.sources.map((s) => `  ${s.source}\n${s.claims.map((c) => `    [${c.endorsement}] ${c.statement}${c.locators.length ? ` (${c.locators.join(", ")})` : ""}`).join("\n")}`).join("\n");
      return `${w.speaker} (${n} claim${n === 1 ? "" : "s"})\n${body}`;
    })
    .join("\n\n");
}

if (import.meta.main) {
  const db = openDb(dbPath(), { readonly: true });
  console.log(renderInfluences(influences(db)));
  db.close();
}
