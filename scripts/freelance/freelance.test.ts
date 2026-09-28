// Tests for scripts/freelance/freelance.ts: Gigs, Proposals and the platform
// profile record in freelance.db.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import {
  migrate,
  addPlatformProfile,
  updateAccountState,
  captureVersion,
  latestVersion,
  recordStats,
  recordGig,
  openProposal,
  moveProposal,
} from "./freelance";

const T0 = "2026-09-28T06:00:00Z";
const T1 = "2026-09-28T07:00:00Z";
const T2 = "2026-09-29T07:00:00Z";
const UPWORK = "https://www.upwork.com/freelancers/~01834650685822d5e1";

function fresh(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  migrate(db);
  return db;
}

function withProfile() {
  const db = fresh();
  const profileId = addPlatformProfile(db, { platform: "upwork", url: UPWORK, now: T0 });
  const v0 = captureVersion(db, { platformProfileId: profileId, reason: "baseline", snapshot: { title: "CRM Automation" }, now: T0 });
  return { db, profileId, v0 };
}

function gigFor(db: Database, url = "https://www.upwork.com/jobs/~01abc") {
  return recordGig(db, { platform: "upwork", url, title: "Clean our Pipedrive", clientName: "Acme", budgetType: "fixed", budgetMin: 200, currency: "USD", now: T0 });
}

test("migrate creates every table once; a second run changes nothing", () => {
  const db = new Database(":memory:");
  expect(migrate(db)).toEqual(["created platform_profile", "created profile_version", "created stats_snapshot", "created gig", "created proposal"]);
  expect(migrate(db)).toEqual([]);
});

test("a captured version has no sent_document; a written one needs it; versions are never edited or removed", () => {
  const { db, profileId, v0 } = withProfile();
  expect(() => captureVersion(db, { platformProfileId: profileId, reason: "rebuild", snapshot: {}, source: "written", now: T1 })).toThrow(/sent_document/);
  const v1 = captureVersion(db, { platformProfileId: profileId, reason: "rebuild", snapshot: { title: "GTM Engineer" }, source: "written", sentDocumentId: 12, now: T1 });
  expect(latestVersion(db, profileId)).toBe(v1);
  expect(v1).toBeGreaterThan(v0);
  expect(() => db.exec(`UPDATE profile_version SET reason = 'x' WHERE id = ${v0}`)).toThrow(/never edited/);
  expect(() => db.exec(`DELETE FROM profile_version WHERE id = ${v0}`)).toThrow(/never removed/);
});

test("updateAccountState sets only the fields given and stamps when they were read", () => {
  const { db, profileId } = withProfile();
  updateAccountState(db, profileId, { visibility: "public", connectsBalance: 0, idVerification: "unverified", now: T1 });
  updateAccountState(db, profileId, { connectsBalance: 10, now: T2 });
  const row = db.query("SELECT visibility, connects_balance, id_verification, state_read_at FROM platform_profile WHERE id = ?").get(profileId);
  expect(row).toEqual({ visibility: "public", connects_balance: 10, id_verification: "unverified", state_read_at: T2 });
});

test("a Gig's URL is recorded once", () => {
  const { db } = withProfile();
  gigFor(db);
  expect(() => gigFor(db)).toThrow(/already recorded/);
});

test("a Proposal moves prospect → sent → viewed → interview → won, stamping the live version and the first-Proposal date", () => {
  const { db, profileId, v0 } = withProfile();
  const id = openProposal(db, { gigId: gigFor(db), platformProfileId: profileId, now: T0 });
  moveProposal(db, id, "sent", { now: T1, bidAmount: 200, bidType: "fixed", connectsSpent: 12 });
  moveProposal(db, id, "viewed", { now: T1 });
  moveProposal(db, id, "interview", { now: T2 });
  moveProposal(db, id, "won", { now: T2 });
  const p = db.query("SELECT status, profile_version_id, sent_at, outcome_at, connects_spent FROM proposal WHERE id = ?").get(id);
  expect(p).toEqual({ status: "won", profile_version_id: v0, sent_at: T1, outcome_at: T2, connects_spent: 12 });
  expect(db.query("SELECT first_proposal_at FROM platform_profile WHERE id = ?").get(profileId)).toEqual({ first_proposal_at: T1 });
});

test("the first-Proposal date is kept when a later Proposal is sent", () => {
  const { db, profileId } = withProfile();
  const a = openProposal(db, { gigId: gigFor(db, "https://www.upwork.com/jobs/~a"), platformProfileId: profileId, now: T0 });
  const b = openProposal(db, { gigId: gigFor(db, "https://www.upwork.com/jobs/~b"), platformProfileId: profileId, now: T0 });
  moveProposal(db, a, "sent", { now: T1, connectsSpent: 8 });
  moveProposal(db, b, "sent", { now: T2, connectsSpent: 8 });
  expect(db.query("SELECT first_proposal_at FROM platform_profile WHERE id = ?").get(profileId)).toEqual({ first_proposal_at: T1 });
});

test("a skip needs a reason; an out-of-order or final-state move is refused", () => {
  const { db, profileId } = withProfile();
  const id = openProposal(db, { gigId: gigFor(db), platformProfileId: profileId, now: T0 });
  expect(() => moveProposal(db, id, "skipped", { now: T1 })).toThrow(/reason/);
  expect(() => moveProposal(db, id, "won", { now: T1 })).toThrow(/prospect → won/);
  moveProposal(db, id, "skipped", { now: T1, skipReason: "needs Salesforce admin rights" });
  expect(() => moveProposal(db, id, "sent", { now: T2, connectsSpent: 8 })).toThrow(/skipped → sent/);
});

test("a platform Proposal can't be sent before its profile has a version", () => {
  const db = fresh();
  const profileId = addPlatformProfile(db, { platform: "upwork", url: UPWORK, now: T0 });
  const id = openProposal(db, { gigId: gigFor(db), platformProfileId: profileId, now: T0 });
  expect(() => moveProposal(db, id, "sent", { now: T1, connectsSpent: 8 })).toThrow(/no version/);
});

test("a direct Gig's Proposal needs no platform profile", () => {
  const db = fresh();
  const gigId = recordGig(db, { platform: "direct", url: "direct:acme-2026-10-01", title: "Enrich 500 leads", clientName: "Acme", now: T0 });
  const id = openProposal(db, { gigId, now: T0 });
  moveProposal(db, id, "sent", { now: T1 });
  expect(db.query("SELECT status, profile_version_id FROM proposal WHERE id = ?").get(id)).toEqual({ status: "sent", profile_version_id: null });
});

test("timestamps must be UTC ISO", () => {
  const { db, profileId } = withProfile();
  expect(() => openProposal(db, { gigId: gigFor(db), platformProfileId: profileId, now: "2026-09-28 07:00" })).toThrow(/UTC ISO/);
});

test("recordStats keeps the raw read beside the numbers", () => {
  const { db, profileId } = withProfile();
  const id = recordStats(db, { platformProfileId: profileId, period: "last_7_days", profileViews: 3, proposalsSent: 0, connectsBalance: 0, raw: { page: "My stats" }, now: T1 });
  expect(db.query("SELECT profile_views, proposals_sent, connects_balance, raw FROM stats_snapshot WHERE id = ?").get(id)).toEqual({ profile_views: 3, proposals_sent: 0, connects_balance: 0, raw: '{"page":"My stats"}' });
});
