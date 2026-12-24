import { test, expect, beforeEach, afterEach } from "bun:test";
import { Database } from "bun:sqlite";
import { APPLICATIONS_SQL } from "./schema";
import { applicationsWaiting } from "./applications-waiting";

let db: Database;
const NOW = new Date("2026-09-27T09:00:00Z");

function add(company: string, status: string, created_at: string, applied_at: string | null = null) {
  db.query(
    "INSERT INTO applications (company, job_title, job_url, status, created_at, applied_at) VALUES (?, 'Role', 'https://x', ?, ?, ?)",
  ).run(company, status, created_at, applied_at);
}

beforeEach(() => {
  db = new Database(":memory:");
  db.exec(APPLICATIONS_SQL);
});

afterEach(() => db.close());

test("a prospect 3 calendar days old is stale, 2 days old is not", () => {
  add("Signzy", "prospect", "2026-09-24T23:59:00Z");
  add("Fresh", "prospect", "2026-09-25T00:00:00Z");
  expect(applicationsWaiting(db, NOW).map((w) => [w.company, w.reason, w.days])).toEqual([["Signzy", "stale_prospect", 3]]);
});

test("a Standing Application is never flagged", () => {
  add("(standalone)", "prospect", "2026-01-01T00:00:00Z");
  add("(LinkedIn)", "prospect", "2026-01-01T00:00:00Z");
  expect(applicationsWaiting(db, NOW)).toEqual([]);
});

test("applied: follow-up from day 7, no_response from day 28, nothing before day 7", () => {
  add("Six", "applied", "2026-09-21T00:00:00Z", "2026-09-21T00:00:00Z");
  add("EcoCeres", "applied", "2026-09-20T13:12:08Z", "2026-09-20T12:59:02Z");
  add("Old", "applied", "2026-08-30T00:00:00Z", "2026-08-30T00:00:00Z");
  expect(applicationsWaiting(db, NOW).map((w) => [w.company, w.reason, w.days])).toEqual([
    ["Old", "no_response", 28],
    ["EcoCeres", "follow_up", 7],
  ]);
});

test("applied with no applied_at counts from created_at", () => {
  add("NoDate", "applied", "2026-09-10T00:00:00Z", null);
  expect(applicationsWaiting(db, NOW).map((w) => w.reason)).toEqual(["follow_up"]);
});

test("statuses past applied are not waiting", () => {
  for (const s of ["screening", "interview", "offer", "rejected", "withdrawn", "no_response", "skipped"]) add(s, s, "2026-01-01T00:00:00Z", "2026-01-01T00:00:00Z");
  expect(applicationsWaiting(db, NOW)).toEqual([]);
});

test("a person row (kind person) is never counted as an application", () => {
  add("Acme", "prospect", "2026-01-01T00:00:00Z");
  db.exec("UPDATE applications SET kind = 'person'");
  expect(applicationsWaiting(db, NOW)).toEqual([]);
});
