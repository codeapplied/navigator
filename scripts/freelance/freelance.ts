// Reads and writes freelance/freelance.db (freelance spec, decisions 4-11):
// the platform profile record, Gigs, and the Proposals made on them. Every
// write takes `now`, a UTC ISO time read from the clock at write time
// (nowIso()), so tests can pin it.
//
// Run: bun scripts/freelance/freelance.ts   (creates or migrates the db, backing it up first)
import { Database } from "bun:sqlite";
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { SCHEMA_SQL, TABLES, type ProposalStatus } from "./schema";

const ROOT = join(import.meta.dir, "..", "..");
export const FREELANCE_DB = join(ROOT, "freelance", "freelance.db");
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

export const nowIso = () => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

function iso(at: string, what = "now"): string {
  if (!ISO.test(at)) throw new Error(`${what} must be UTC ISO (YYYY-MM-DDTHH:MM:SSZ): ${at}`);
  return at;
}

export function openFreelance(path = FREELANCE_DB): Database {
  const db = new Database(path);
  db.exec("PRAGMA foreign_keys = ON");
  return db;
}

// Creates each table that is missing, with the triggers that belong to it.
// Idempotent: a current db returns [].
export function migrate(db: Database): string[] {
  const done: string[] = [];
  db.transaction(() => {
    for (const table of TABLES) {
      if (db.query("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table)) continue;
      for (const sql of SCHEMA_SQL.filter((s) => s.includes(`TABLE ${table} (`) || s.includes(` ON ${table}\n`))) db.exec(sql);
      done.push(`created ${table}`);
    }
  })();
  return done;
}

// ---- The platform profile record ----

export function addPlatformProfile(db: Database, p: { platform: string; url: string; accountCreatedOn?: string | null; now: string }): number {
  return (
    db
      .query("INSERT INTO platform_profile (platform, url, account_created_on, created_at) VALUES (?, ?, ?, ?) RETURNING id")
      .get(p.platform, p.url, p.accountCreatedOn ?? null, iso(p.now)) as { id: number }
  ).id;
}

export interface AccountState {
  accountCreatedOn?: string | null;
  visibility?: string;
  approvalStatus?: string;
  idVerification?: string;
  badges?: { name: string; since?: string }[];
  completenessPct?: number;
  connectsBalance?: number;
  observedLimits?: Record<string, { limit: number; checkedOn: string }>;
  now: string;
}

const STATE_COLUMNS: Record<Exclude<keyof AccountState, "now">, string> = {
  accountCreatedOn: "account_created_on",
  visibility: "visibility",
  approvalStatus: "approval_status",
  idVerification: "id_verification",
  badges: "badges",
  completenessPct: "completeness_pct",
  connectsBalance: "connects_balance",
  observedLimits: "observed_limits",
};

// Sets the account-state fields given, as just read from the account.
export function updateAccountState(db: Database, platformProfileId: number, s: AccountState): void {
  const sets: string[] = ["state_read_at = ?"];
  const values: (string | number | null)[] = [iso(s.now)];
  for (const [key, column] of Object.entries(STATE_COLUMNS)) {
    const v = s[key as keyof typeof STATE_COLUMNS];
    if (v === undefined) continue;
    sets.push(`${column} = ?`);
    values.push(typeof v === "object" && v !== null ? JSON.stringify(v) : (v as string | number | null));
  }
  const r = db.query(`UPDATE platform_profile SET ${sets.join(", ")} WHERE id = ?`).run(...values, platformProfileId);
  if (!r.changes) throw new Error(`no platform profile #${platformProfileId}`);
}

// A published change: every section as it now stands. 'captured' reads the
// live account; 'written' comes from a Platform profile logged in
// navigator.db, whose sent_document id it records.
export function captureVersion(
  db: Database,
  v: { platformProfileId: number; reason: string; snapshot: unknown; source?: "captured" | "written"; sentDocumentId?: number; now: string },
): number {
  const source = v.source ?? "captured";
  if ((source === "written") !== (v.sentDocumentId != null)) {
    throw new Error("a written version names its Platform profile's sent_document id; a captured one has none");
  }
  if (!v.reason.trim()) throw new Error("a version needs the reason for the change");
  return (
    db
      .query("INSERT INTO profile_version (platform_profile_id, published_at, source, sent_document_id, reason, snapshot) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
      .get(v.platformProfileId, iso(v.now), source, v.sentDocumentId ?? null, v.reason, JSON.stringify(v.snapshot)) as { id: number }
  ).id;
}

export function latestVersion(db: Database, platformProfileId: number): number | null {
  const r = db.query("SELECT id FROM profile_version WHERE platform_profile_id = ? ORDER BY published_at DESC, id DESC LIMIT 1").get(platformProfileId) as { id: number } | null;
  return r?.id ?? null;
}

export interface Stats {
  platformProfileId: number;
  period: string;
  profileViews?: number;
  invites?: number;
  proposalsSent?: number;
  proposalsViewed?: number;
  interviews?: number;
  hires?: number;
  connectsBalance?: number;
  connectsSpent?: number;
  earnings12m?: number;
  jss?: number;
  raw?: unknown;
  now: string;
}

export function recordStats(db: Database, s: Stats): number {
  return (
    db
      .query(
        `INSERT INTO stats_snapshot (platform_profile_id, taken_at, period, profile_views, invites, proposals_sent, proposals_viewed,
           interviews, hires, connects_balance, connects_spent, earnings_12m, jss, raw)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      )
      .get(
        s.platformProfileId, iso(s.now), s.period, s.profileViews ?? null, s.invites ?? null, s.proposalsSent ?? null,
        s.proposalsViewed ?? null, s.interviews ?? null, s.hires ?? null, s.connectsBalance ?? null, s.connectsSpent ?? null,
        s.earnings12m ?? null, s.jss ?? null, JSON.stringify(s.raw ?? {}),
      ) as { id: number }
  ).id;
}

// ---- Gigs and Proposals ----

export interface GigInput {
  platform: string; // 'upwork', or 'direct' for a request with no platform
  url: string;
  title: string;
  clientName?: string | null;
  budgetType?: "fixed" | "hourly" | null;
  budgetMin?: number | null;
  budgetMax?: number | null;
  currency?: string | null;
  postedAt?: string | null;
  invite?: boolean;
  postingText?: string | null;
  now: string;
}

export function recordGig(db: Database, g: GigInput): number {
  if (db.query("SELECT 1 FROM gig WHERE url = ?").get(g.url)) throw new Error(`Gig ${g.url} is already recorded`);
  return (
    db
      .query(
        `INSERT INTO gig (platform, url, title, client_name, budget_type, budget_min, budget_max, currency, posted_at, invite, posting_text, captured_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id`,
      )
      .get(
        g.platform, g.url, g.title, g.clientName ?? null, g.budgetType ?? null, g.budgetMin ?? null, g.budgetMax ?? null,
        g.currency ?? null, g.postedAt ?? null, g.invite ? 1 : 0, g.postingText ?? null, iso(g.now),
      ) as { id: number }
  ).id;
}

export function openProposal(db: Database, p: { gigId: number; platformProfileId?: number | null; now: string }): number {
  const now = iso(p.now);
  return (
    db
      .query("INSERT INTO proposal (gig_id, platform_profile_id, created_at, updated_at) VALUES (?, ?, ?, ?) RETURNING id")
      .get(p.gigId, p.platformProfileId ?? null, now, now) as { id: number }
  ).id;
}

// The moves a Proposal can make. won, lost, no_response and skipped are final.
const NEXT: Record<ProposalStatus, ProposalStatus[]> = {
  prospect: ["sent", "skipped"],
  sent: ["viewed", "interview", "won", "lost", "no_response"],
  viewed: ["interview", "won", "lost", "no_response"],
  interview: ["won", "lost", "no_response"],
  skipped: [],
  won: [],
  lost: [],
  no_response: [],
};
const OUTCOMES: ProposalStatus[] = ["won", "lost", "no_response"];

export interface Move {
  now: string;
  skipReason?: string; // skipped
  bidAmount?: number; // sent
  bidType?: "fixed" | "hourly"; // sent
  connectsSpent?: number; // sent
  notes?: string;
}

// Moves a Proposal on. Sending stamps the profile version live at that
// moment and, for the profile's first Proposal, its first_proposal_at.
export function moveProposal(db: Database, id: number, to: ProposalStatus, m: Move): void {
  const now = iso(m.now);
  const p = db.query("SELECT status, platform_profile_id FROM proposal WHERE id = ?").get(id) as { status: ProposalStatus; platform_profile_id: number | null } | null;
  if (!p) throw new Error(`no Proposal #${id}`);
  if (!NEXT[p.status].includes(to)) throw new Error(`Proposal #${id} can't move ${p.status} → ${to}`);
  db.transaction(() => {
    if (to === "skipped") {
      if (!m.skipReason?.trim()) throw new Error("a skipped Proposal needs the reason");
      db.query("UPDATE proposal SET status = 'skipped', skip_reason = ?, updated_at = ? WHERE id = ?").run(m.skipReason, now, id);
    } else if (to === "sent") {
      let version: number | null = null;
      if (p.platform_profile_id != null) {
        version = latestVersion(db, p.platform_profile_id);
        if (version == null) throw new Error(`platform profile #${p.platform_profile_id} has no version: capture version 0 before sending`);
        db.query("UPDATE platform_profile SET first_proposal_at = ? WHERE id = ? AND first_proposal_at IS NULL").run(now, p.platform_profile_id);
      }
      db.query(
        `UPDATE proposal SET status = 'sent', sent_at = ?, profile_version_id = ?, bid_amount = ?, bid_type = ?, connects_spent = ?, updated_at = ? WHERE id = ?`,
      ).run(now, version, m.bidAmount ?? null, m.bidType ?? null, m.connectsSpent ?? null, now, id);
    } else {
      db.query("UPDATE proposal SET status = ?, outcome_at = ?, updated_at = ? WHERE id = ?").run(to, OUTCOMES.includes(to) ? now : null, now, id);
    }
    if (m.notes) db.query("UPDATE proposal SET notes = trim(coalesce(notes, '') || char(10) || ?) WHERE id = ?").run(m.notes, id);
  })();
}

if (import.meta.main) {
  mkdirSync(join(ROOT, "freelance"), { recursive: true });
  if (existsSync(FREELANCE_DB)) {
    const backups = join(ROOT, "data", "backups");
    mkdirSync(backups, { recursive: true });
    copyFileSync(FREELANCE_DB, join(backups, `freelance-${nowIso().replace(/:/g, "-")}.db`));
  }
  const db = openFreelance();
  const done = migrate(db);
  db.close();
  console.log(done.length ? done.join("\n") : "already current");
}
