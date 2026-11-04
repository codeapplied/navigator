// The profile pass (#755): turns the agent's skill readings (skill_reading,
// one per evidence row and ESCO skill, on O*NET's 0-7 scale) into each skill's
// level, and saves every move with its reason.
//
// The rule: a kind of evidence (programme, role, outcome) counts once, at its
// best reading, however many rows it has. A level stands where 2 of the 3 kinds
// support it, at the highest level two kinds both reach: the second-highest
// kind's best. One kind alone sets no level (single_source). The degree's
// estimate (start_level) is the best programme reading. A top kind more than
// GAP_TOLERANCE above the standing level is a gap: the job seeker strikes or
// keeps that reading (skill_reading.verdict).
//
// Run:
//   bun scripts/portfolio/profile.ts reread "<the words that led to the re-read>"
//   bun scripts/portfolio/profile.ts gaps      readings waiting on strike or keep
//   bun scripts/portfolio/profile.ts single    skills with one kind, no level
//   bun scripts/portfolio/profile.ts check     every level has two kinds and cited rows
import type { Database } from "bun:sqlite";
import { withWrite, dbPath } from "./write";
import { openDb } from "../data-dir";

export const GAP_TOLERANCE = 1;

type Reading = { kind: string; level: number; evidence_id: number; verdict: string | null };
export type Level = {
  status: "stands" | "single_source";
  start_level: number | null;
  level: number | null;
  kinds: string;
  evidence_ids: string;
  gap: string | null;
};

export function levelOf(readings: Reading[]): Level {
  const live = readings.filter((x) => x.verdict !== "struck");
  const best = new Map<string, Reading>();
  for (const x of live) if (!best.has(x.kind) || x.level > best.get(x.kind)!.level) best.set(x.kind, x);
  const ranked = [...best.values()].sort((a, b) => b.level - a.level);
  const kinds = ranked.map((x) => `${x.kind} ${x.level}`).join(", ");
  const evidence_ids = [...new Set(live.map((x) => x.evidence_id))].sort((a, b) => a - b).join(",");
  const start_level = best.get("programme")?.level ?? null;
  if (ranked.length < 2) return { status: "single_source", start_level, level: null, kinds, evidence_ids, gap: null };
  const level = ranked[1].level;
  const top = ranked[0];
  const keptTop = live.filter((x) => x.kind === top.kind && x.level > level + GAP_TOLERANCE).every((x) => x.verdict === "kept");
  const gap = top.level - level > GAP_TOLERANCE && !keptTop
    ? `${top.kind} ${top.level} sits above the ${level} that ${ranked[1].kind} also supports`
    : null;
  return { status: "stands", start_level, level, kinds, evidence_ids, gap };
}

function anchorFor(db: Database, onetId: string, level: number): string | null {
  const rows = db.query("SELECT level, task FROM onet_anchor WHERE onet_id = ? ORDER BY level").all(onetId) as { level: number; task: string }[];
  if (!rows.length) return null;
  // nearest published example; a tie goes to the higher one
  const at = rows.reduce((best, a) => (Math.abs(a.level - level) <= Math.abs(best.level - level) ? a : best));
  return `Nearest O*NET example (level ${at.level}): ${at.task}`;
}

function readingsOf(db: Database, skillId: number): Reading[] {
  return db.query(
    `SELECT e.kind, r.level, r.evidence_id, r.verdict FROM skill_reading r JOIN evidence e ON e.id = r.evidence_id WHERE r.profile_skill_id = ?`,
  ).all(skillId) as Reading[];
}

const skills = (db: Database) =>
  db.query("SELECT id, name, onet_id FROM profile_skill ORDER BY id").all() as { id: number; name: string; onet_id: string }[];

export type Move = { skill: string; from_level: number | null; to_level: number | null; from_status: string | null; to_status: string; reason: string };

// Recomputes every skill's level from its readings and saves what moved.
export function reread(db: Database, today: string): Move[] {
  const moves: Move[] = [];
  for (const s of skills(db)) {
    const now = levelOf(readingsOf(db, s.id));
    const was = db.query("SELECT * FROM skill_level WHERE profile_skill_id = ?").get(s.id) as (Level & { anchor: string | null }) | null;
    const anchor = now.level === null ? null : anchorFor(db, s.onet_id, now.level);
    const same = was && was.status === now.status && was.level === now.level && was.start_level === now.start_level
      && was.kinds === now.kinds && was.evidence_ids === now.evidence_ids && was.gap === now.gap && was.anchor === anchor;
    if (same) continue;
    db.query(
      `INSERT INTO skill_level (profile_skill_id, status, start_level, level, anchor, kinds, evidence_ids, gap, updated_on)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (profile_skill_id) DO UPDATE SET status = excluded.status, start_level = excluded.start_level,
         level = excluded.level, anchor = excluded.anchor, kinds = excluded.kinds, evidence_ids = excluded.evidence_ids,
         gap = excluded.gap, updated_on = excluded.updated_on`,
    ).run(s.id, now.status, now.start_level, now.level, anchor, now.kinds, now.evidence_ids, now.gap, today);
    // first reading: the move runs from the degree's estimate
    const from_level = was ? was.level : now.start_level;
    const from_status = was ? was.status : null;
    if (was && from_level === now.level && from_status === now.status) continue;
    const reason = now.status === "stands"
      ? `best per kind: ${now.kinds}; two kinds reach ${now.level}`
      : `best per kind: ${now.kinds || "none"}; one kind alone sets no level`;
    db.query(
      "INSERT INTO skill_level_move (profile_skill_id, from_level, to_level, from_status, to_status, reason, moved_on) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(s.id, from_level, now.level, from_status, now.status, reason, today);
    moves.push({ skill: s.name, from_level, to_level: now.level, from_status, to_status: now.status, reason });
  }
  return moves;
}

// The Check line: every standing level has two kinds and cited evidence rows,
// and matches what its readings give now; every skill has a working-style record.
export function check(db: Database): string[] {
  const problems: string[] = [];
  for (const s of skills(db)) {
    const stored = db.query("SELECT * FROM skill_level WHERE profile_skill_id = ?").get(s.id) as Level | null;
    const now = levelOf(readingsOf(db, s.id));
    if (!db.query("SELECT 1 FROM skill_style WHERE profile_skill_id = ?").get(s.id)) problems.push(`${s.name}: no working-style record`);
    if (!stored) { problems.push(`${s.name}: no level row; run reread`); continue; }
    if (stored.status !== now.status || stored.level !== now.level || stored.kinds !== now.kinds || stored.evidence_ids !== now.evidence_ids)
      problems.push(`${s.name}: stored level differs from its readings; run reread`);
    if (stored.status === "stands") {
      if (stored.kinds.split(", ").length < 2) problems.push(`${s.name}: level ${stored.level} has fewer than two kinds`);
      const ids = stored.evidence_ids.split(",").filter(Boolean).map(Number);
      const found = ids.filter((id) => db.query("SELECT 1 FROM evidence WHERE id = ?").get(id)).length;
      if (!ids.length || found !== ids.length) problems.push(`${s.name}: level cites a missing evidence row`);
    }
  }
  return problems;
}

export function gaps(db: Database) {
  return db.query(
    `SELECT p.name skill, l.level, l.gap, r.id reading_id, e.kind, r.level reading_level, r.evidence_id, r.reason
     FROM skill_level l JOIN profile_skill p ON p.id = l.profile_skill_id
     JOIN skill_reading r ON r.profile_skill_id = p.id JOIN evidence e ON e.id = r.evidence_id
     WHERE l.gap IS NOT NULL AND r.verdict IS NULL AND r.level > l.level + ${GAP_TOLERANCE}
     ORDER BY p.name, r.level DESC`,
  ).all();
}

if (import.meta.main) {
  const [cmd, words] = process.argv.slice(2);
  const today = new Date().toISOString().slice(0, 10);
  if (cmd === "reread") {
    if (!words) throw new Error('reread needs the words that led to it: profile.ts reread "<words>"');
    const moves = withWrite(words, (db) => reread(db, today));
    console.log(moves.length ? moves.map((m) => `${m.skill}: ${m.from_level ?? "-"} -> ${m.to_level ?? "-"} (${m.to_status}) ${m.reason}`).join("\n") : "nothing moved");
  } else {
    const db = openDb(dbPath(), { readonly: true });
    if (cmd === "gaps") console.log(JSON.stringify(gaps(db), null, 1));
    else if (cmd === "single") console.log(JSON.stringify(db.query("SELECT p.name, l.kinds, l.evidence_ids FROM skill_level l JOIN profile_skill p ON p.id = l.profile_skill_id WHERE l.status = 'single_source' ORDER BY p.name").all(), null, 1));
    else if (cmd === "check") { const p = check(db); console.log(p.length ? p.join("\n") : "check passed"); if (p.length) process.exit(1); }
    else throw new Error("usage: profile.ts reread \"<words>\" | gaps | single | check");
  }
}
