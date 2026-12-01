// The profile pass (#755): turns the agent's skill readings (skill_reading,
// one per evidence row and ESCO skill, on O*NET's 0-7 scale) into each skill's
// level, and saves every move with its reason.
//
// The rule: a kind of evidence (programme, role, outcome) counts once. A
// programme or role counts at its best reading; own work (outcome) at the level
// two of its files reach, its second-best file (#989 D2, RPL's "sufficient"
// rule), so one file alone sets no level: it still shows as own work, marked
// "(1 file)". A level stands where 2 of the 3 kinds support it, at the highest
// level two kinds both reach: the second-highest kind's count. One kind alone
// sets no level (single_source). The degree's estimate (start_level) is the
// best programme reading. A top kind more than GAP_TOLERANCE above the standing
// level is a gap: the job seeker strikes or keeps that reading
// (skill_reading.verdict).
//
// Run:
//   bun scripts/portfolio/profile.ts reread "<the words that led to the re-read>"
//   bun scripts/portfolio/profile.ts gaps      readings waiting on strike or keep
//   bun scripts/portfolio/profile.ts single    skills with one kind, no level
//   bun scripts/portfolio/profile.ts check     every level has two kinds and cited rows
//   bun scripts/portfolio/profile.ts candidates   own-work skills no Resume Skill names yet: propose one (#756)
//   bun scripts/portfolio/profile.ts implied   skills a degree or role implies with no own work: ask for an episode (#756)
//   bun scripts/portfolio/profile.ts traits    per trait: episodes and settings, "yours" and "my reading"; a level for three abilities only (#778)
//   bun scripts/portfolio/profile.ts trace <content.json>   each Skills item of a Resume, traced to its evidence (#756)
import type { Database } from "bun:sqlite";
import { withWrite, dbPath } from "./write";
import { openDb } from "../data-dir";

export const GAP_TOLERANCE = 1;

// Work the job seeker did not make (made_by_job_seeker = 'no') shows no skill of theirs
// (#772); 'unknown' keeps counting. One rule for levels, own_work, candidates and trace.
export const COUNTS = "NOT (e.kind = 'outcome' AND e.made_by_job_seeker = 'no')";

type Reading = { kind: string; level: number; evidence_id: number; verdict: string | null };
export type Level = {
  status: "stands" | "single_source";
  start_level: number | null;
  level: number | null;
  kinds: string;
  evidence_ids: string;
  gap: string | null;
};

export const ONE_FILE = "(1 file)";

// A kind's count: its best reading, or for own work its second-best file.
function countOf(kind: string, rows: Reading[]): { level: number | null; best: number } {
  const perFile = new Map<number, number>();
  for (const x of rows) perFile.set(x.evidence_id, Math.max(perFile.get(x.evidence_id) ?? -Infinity, x.level));
  const levels = [...perFile.values()].sort((a, b) => b - a);
  if (kind !== "outcome") return { level: levels[0], best: levels[0] };
  return { level: levels.length >= 2 ? levels[1] : null, best: levels[0] };
}

export function levelOf(readings: Reading[]): Level {
  const live = readings.filter((x) => x.verdict !== "struck");
  const byKind = new Map<string, Reading[]>();
  for (const x of live) byKind.set(x.kind, [...(byKind.get(x.kind) ?? []), x]);
  const counted: { kind: string; level: number }[] = [];
  const oneFile: string[] = [];
  for (const [kind, rows] of byKind) {
    const c = countOf(kind, rows);
    if (c.level === null) oneFile.push(`${kind} ${c.best} ${ONE_FILE}`);
    else counted.push({ kind, level: c.level });
  }
  const ranked = counted.sort((a, b) => b.level - a.level);
  const kinds = [...ranked.map((x) => `${x.kind} ${x.level}`), ...oneFile].join(", ");
  const evidence_ids = [...new Set(live.map((x) => x.evidence_id))].sort((a, b) => a - b).join(",");
  const start_level = byKind.has("programme") ? countOf("programme", byKind.get("programme")!).level : null;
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
    `SELECT e.kind, r.level, r.evidence_id, r.verdict FROM skill_reading r JOIN evidence e ON e.id = r.evidence_id WHERE r.profile_skill_id = ? AND ${COUNTS}`,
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
      ? `per kind (own work at its second-best file): ${now.kinds}; two kinds reach ${now.level}`
      : `per kind (own work at its second-best file): ${now.kinds || "none"}; one kind alone sets no level`;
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
      if (stored.kinds.split(", ").filter((k) => !k.endsWith(ONE_FILE)).length < 2) problems.push(`${s.name}: level ${stored.level} has fewer than two kinds`);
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
     WHERE l.gap IS NOT NULL AND r.verdict IS NULL AND ${COUNTS} AND r.level > l.level + ${GAP_TOLERANCE}
     ORDER BY p.name, r.level DESC`,
  ).all();
}

// The profile drives the Skills line (#756): every profile skill own work backs
// that no Resume Skill stands for yet, with its work readings, so the writer
// proposes a Resume Skill for it, or shows it through Bullets if whole-person.
export function candidates(db: Database) {
  return db.query(
    `WITH RECURSIVE up(pid, uri) AS (SELECT id, esco_uri FROM profile_skill UNION SELECT up.pid, p.parent_uri FROM up JOIN esco_parent p ON p.uri = up.uri)
     SELECT p.name, l.level, l.kinds,
       (SELECT count(*) FROM skill_reading r JOIN evidence e ON e.id = r.evidence_id WHERE r.profile_skill_id = p.id AND e.kind = 'outcome' AND ${COUNTS} AND r.verdict IS NOT 'struck') AS work_rows,
       CASE WHEN p.trade_skill IS NULL THEN (SELECT group_concat(DISTINCT x.transversal_group) FROM up JOIN esco_entry x ON x.uri = up.uri
         WHERE up.pid = p.id AND x.transversal_group IN ('thinking','social interaction','attitudes and values')) END AS whole_person
     FROM profile_skill p JOIN skill_level l ON l.profile_skill_id = p.id
     WHERE l.kinds LIKE '%outcome%' AND NOT EXISTS (SELECT 1 FROM skill s WHERE s.profile_skill_id = p.id)
     ORDER BY whole_person IS NOT NULL, l.level IS NULL, l.level DESC, p.name`,
  ).all() as { name: string; level: number | null; kinds: string; work_rows: number; whole_person: string | null }[];
}

// Tier c, background only (#756): a skill only a degree or role backs. It counts for matching
// and the Gap report, never prints; an episode on file (a Fact) lifts it.
export function implied(db: Database) {
  return db.query(
    `SELECT p.name, l.status, l.level, l.kinds FROM skill_level l JOIN profile_skill p ON p.id = l.profile_skill_id
     WHERE l.kinds NOT LIKE '%outcome%' ORDER BY l.level IS NULL, l.level DESC, p.name`,
  ).all() as { name: string; status: string; level: number | null; kinds: string }[];
}

type SkillsContent = { sections: { type: string; groups?: { label: string; items: string[] }[] }[] };
// Each Skills item of a Resume with its tier and the evidence behind it: the
// linked confirmed Facts that print it (Quality bar H7, #1056), then for a
// Skill its own-work outcome rows. Tier a, "linked Fact", is what prints; an
// own-work Skill with no Fact needs one linked before it can.
export function trace(db: Database, content: SkillsContent) {
  const out: { item: string; kind: string; profile: string | null; tier: string; evidence: string[] }[] = [];
  for (const s of content.sections) for (const g of s.groups ?? []) for (const item of g.items) {
    const p = db.query("SELECT kind, profile_skill_id, profile_name, whole_person, own_work FROM builder_skill_profile WHERE name = ?").get(item) as
      { kind: string; profile_skill_id: number | null; profile_name: string | null; whole_person: string | null; own_work: number } | null;
    if (!p) { out.push({ item, kind: "?", profile: null, tier: "not in the Portfolio", evidence: [] }); continue; }
    const facts = (db.query("SELECT f.id, f.statement FROM skill s JOIN skill_fact sf ON sf.skill_id = s.id JOIN fact f ON f.id = sf.fact_id WHERE s.name = ? AND f.status = 'confirmed'").all(item) as { id: number; statement: string }[])
      .map((f) => `fact ${f.id}: ${f.statement}`);
    if (p.kind === "tool") {
      out.push({ item, kind: "tool", profile: null, tier: facts.length ? "a: linked Fact" : "no confirmed Fact", evidence: facts });
      continue;
    }
    const tier = !p.profile_skill_id ? "no profile skill" : p.whole_person ? `whole-person (${p.whole_person})` : facts.length ? "a: linked Fact" : p.own_work ? "own work, no linked Fact" : "c: background only";
    const rows = p.profile_skill_id ? db.query(
      `SELECT e.source, r.level, r.reason FROM skill_reading r JOIN evidence e ON e.id = r.evidence_id
       WHERE r.profile_skill_id = ? AND e.kind = 'outcome' AND ${COUNTS} AND r.verdict IS NOT 'struck' ORDER BY r.level DESC`,
    ).all(p.profile_skill_id) as { source: string; level: number; reason: string }[] : [];
    out.push({ item, kind: "skill", profile: p.profile_name, tier, evidence: [...facts, ...rows.map((r) => `${r.level} ${r.reason} (${r.source})`)] });
  }
  return out;
}

// Traits and abilities (#778). Per competency (the trait layer): distinct episodes (cited
// quotes) and distinct settings (experiences), split into "yours" (confirmed attribute) and
// "my reading" (inferred). No number prints. Only three abilities get a level.
export const ABILITIES = ["persuasion", "leading", "learning_from_experience"] as const;
export const MIN_EPISODES = 3;
export const MIN_SETTINGS = 2;

export type TraitRow = { competency: string; yours_episodes: number; reading_episodes: number; settings: number };

export function traits(db: Database): TraitRow[] {
  return db.query(
    `SELECT a.competency,
       count(DISTINCT CASE WHEN a.status = 'confirmed' THEN ae.chunk_id || '|' || ae.quote END) AS yours_episodes,
       count(DISTINCT CASE WHEN a.status <> 'confirmed' THEN ae.chunk_id || '|' || ae.quote END) AS reading_episodes,
       count(DISTINCT a.experience_id) AS settings
     FROM attribute a JOIN attribute_evidence ae ON ae.attribute_id = a.id
     WHERE a.kind <> 'weakness' GROUP BY a.competency ORDER BY a.competency`,
  ).all() as TraitRow[];
}

export type AbilityLevel = { ability: string; episodes: number; settings: number; level: number | null; pending: number; why: string };

// An ability stands at the second-highest rating once MIN_EPISODES distinct episodes in
// MIN_SETTINGS settings are rated; learning_from_experience counts approved rows only.
export function abilityLevels(db: Database): AbilityLevel[] {
  return ABILITIES.map((ability) => {
    const rows = db.query(
      `SELECT ae.chunk_id, ae.quote, ae.level, ae.approved, a.experience_id FROM attribute_evidence ae JOIN attribute a ON a.id = ae.attribute_id
       WHERE ae.ability = ? AND ae.level IS NOT NULL`,
    ).all(ability) as { chunk_id: number; quote: string; level: number; approved: number; experience_id: number }[];
    const needsOk = ability === "learning_from_experience";
    const counted = rows.filter((x) => !needsOk || x.approved === 1);
    const pending = needsOk ? rows.length - counted.length : 0;
    const best = new Map<string, number>();
    const settings = new Set<number>();
    for (const x of counted) {
      const k = `${x.chunk_id}|${x.quote}`;
      best.set(k, Math.max(best.get(k) ?? 0, x.level));
      settings.add(x.experience_id);
    }
    const ranked = [...best.values()].sort((a, b) => b - a);
    const ok = ranked.length >= MIN_EPISODES && settings.size >= MIN_SETTINGS;
    return {
      ability, episodes: ranked.length, settings: settings.size, pending,
      level: ok ? ranked[1] : null,
      why: ok ? `second-highest of ${ranked.length} episodes in ${settings.size} settings`
        : `needs ${MIN_EPISODES} episodes in ${MIN_SETTINGS} settings; has ${ranked.length} in ${settings.size}${pending ? `; ${pending} wait for your OK` : ""}`,
    };
  });
}

// Check line for ratings: a rating row names an ability and a reason.
export function checkAbilities(db: Database): string[] {
  const bad = db.query(
    "SELECT attribute_id, chunk_id FROM attribute_evidence WHERE (ability IS NULL) <> (level IS NULL) OR (level IS NOT NULL AND level_reason IS NULL)",
  ).all() as { attribute_id: number; chunk_id: number }[];
  return bad.map((x) => `attribute ${x.attribute_id} chunk ${x.chunk_id}: a rating needs an ability, a level and a reason together`);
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
    else if (cmd === "candidates") for (const x of candidates(db)) console.log(`${x.name}\t${x.level ?? "-"}\t${x.work_rows} work rows\t${x.whole_person ? "whole-person: " + x.whole_person : "propose a Resume Skill"}`);
    else if (cmd === "implied") for (const x of implied(db)) console.log(`${x.name}\t${x.level ?? "-"}\t${x.kinds}`);
    else if (cmd === "trace") {
      const { readFileSync } = await import("node:fs");
      for (const t of trace(db, JSON.parse(readFileSync(words, "utf8")))) {
        console.log(`${t.item} [${t.kind}] ${t.profile ?? ""} -> ${t.tier}`);
        for (const e of t.evidence) console.log(`    ${e}`);
      }
    }
    else if (cmd === "traits") {
      for (const t of traits(db)) console.log(`${t.competency}\tyours: ${t.yours_episodes} episodes\tmy reading: ${t.reading_episodes} episodes\t${t.settings} settings`);
      for (const a of abilityLevels(db)) console.log(`${a.ability}\t${a.level === null ? "no level" : "level " + a.level}\t${a.why}`);
    }
    else if (cmd === "check") { const p = [...check(db), ...checkAbilities(db)]; console.log(p.length ? p.join("\n") : "check passed"); if (p.length) process.exit(1); }
    else throw new Error("usage: profile.ts reread \"<words>\" | gaps | single | check | candidates | implied | traits | trace <content.json>");
  }
}
