// Framings (spec decision 15): a saved way of telling one Experience's Facts
// for one discipline -- its lead and its Bullets in order, each Bullet the
// Facts it draws on. /yaarjoy-navi-write starts from the saved Framing, adjusts it, and
// saves the better version back with saveFraming(), in a write session
// carrying the job seeker's approval, so row_history can undo it.
import type { Database } from "bun:sqlite";
import { withWrite, DEFAULT_ROOT } from "./write";

export interface Framing {
  id: number;
  experienceId: number;
  discipline: string;
  lead: string | null;
  bullets: number[][]; // bullets[i] = the Fact ids of Bullet i+1
}

export type FramingInput = Omit<Framing, "id">;

type Row = { framing_id: number; experience_id: number; discipline: string; lead: string | null; position: number; fact_id: number };

function grouped(rows: Row[]): Framing[] {
  const byId = new Map<number, Framing>();
  for (const r of rows) {
    let f = byId.get(r.framing_id);
    if (!f) byId.set(r.framing_id, (f = { id: r.framing_id, experienceId: r.experience_id, discipline: r.discipline, lead: r.lead, bullets: [] }));
    (f.bullets[r.position - 1] ??= []).push(r.fact_id);
  }
  // a Bullet whose Facts are all unconfirmed now leaves a hole: close it
  return [...byId.values()].map((f) => ({ ...f, bullets: f.bullets.filter((b) => b?.length) }));
}

const ORDER = "ORDER BY framing_id, position, fact_id";

export function disciplines(db: Database): string[] {
  return (db.query("SELECT DISTINCT discipline FROM builder_framing ORDER BY discipline").all() as { discipline: string }[]).map((r) => r.discipline);
}

export function framingsFor(db: Database, discipline: string): Framing[] {
  return grouped(db.query(`SELECT * FROM builder_framing WHERE discipline = ? ${ORDER}`).all(discipline) as Row[]);
}

export function framingsOf(db: Database, experienceId: number): Framing[] {
  return grouped(db.query(`SELECT * FROM builder_framing WHERE experience_id = ? ${ORDER}`).all(experienceId) as Row[]);
}

// Replaces the Framing for (experienceId, discipline), or creates it. Every
// Fact must be confirmed and belong to that Experience: a Framing adds
// nothing its Experience's Facts don't hold (CONTEXT.md).
export function saveFraming(reply: string, f: FramingInput, root = DEFAULT_ROOT): number {
  if (!f.bullets.length || f.bullets.some((b) => !b.length)) throw new Error("a Framing needs at least one Bullet, and every Bullet at least one Fact");
  return withWrite(
    reply,
    (db) => {
      for (const id of new Set(f.bullets.flat())) {
        if (!db.query("SELECT 1 FROM builder_fact WHERE id = ?").get(id)) throw new Error(`Fact ${id} is not a confirmed Fact`);
        if (!db.query("SELECT 1 FROM builder_fact_experience WHERE fact_id = ? AND experience_id = ?").get(id, f.experienceId)) {
          throw new Error(`Fact ${id} is not one of Experience ${f.experienceId}'s Facts`);
        }
      }
      const found = db.query("SELECT id FROM framing WHERE experience_id = ? AND discipline = ?").get(f.experienceId, f.discipline) as { id: number } | null;
      let id: number;
      if (found) {
        id = found.id;
        db.query("UPDATE framing SET lead = ? WHERE id = ?").run(f.lead, id);
        db.query("DELETE FROM framing_fact WHERE framing_id = ?").run(id);
      } else {
        id = (db.query("INSERT INTO framing (experience_id, discipline, lead) VALUES (?, ?, ?) RETURNING id").get(f.experienceId, f.discipline, f.lead) as { id: number }).id;
      }
      const add = db.query("INSERT INTO framing_fact (framing_id, fact_id, position) VALUES (?, ?, ?)");
      f.bullets.forEach((facts, i) => {
        for (const fact of new Set(facts)) add.run(id, fact, i + 1);
      });
      return id;
    },
    root,
  );
}
