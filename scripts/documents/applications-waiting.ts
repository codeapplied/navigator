// Applications waiting on the job seeker's next move: a prospect left 3+ days
// (apply or skip), and an applied one silent 7+ days (follow up) or 28+ days
// (log no_response). Days are whole UTC calendar days. A Standing Application
// (company in parentheses) is never flagged.
//
// Run: bun scripts/documents/applications-waiting.ts
import { Database } from "bun:sqlite";
import { NAVIGATOR_DB } from "./log";
import { openDb } from "../data-dir";

export type WaitReason = "stale_prospect" | "follow_up" | "no_response";
export interface Waiting { id: number; company: string; job_title: string; reason: WaitReason; days: number }

const STALE_PROSPECT_DAYS = 3;
const FOLLOW_UP_DAYS = 7;
const NO_RESPONSE_DAYS = 28;

function calendarDays(from: string, now: Date): number {
  const day = (d: Date) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.round((day(now) - day(new Date(from))) / 86_400_000);
}

export function applicationsWaiting(db: Database, now: Date): Waiting[] {
  const rows = db.query(
    "SELECT id, company, job_title, status, created_at, applied_at FROM applications WHERE kind = 'job' AND status IN ('prospect', 'applied')",
  ).all() as { id: number; company: string; job_title: string; status: string; created_at: string; applied_at: string | null }[];
  const out: Waiting[] = [];
  for (const r of rows) {
    if (/^\(.*\)$/.test(r.company)) continue;
    if (r.status === "prospect") {
      const days = calendarDays(r.created_at, now);
      if (days >= STALE_PROSPECT_DAYS) out.push({ id: r.id, company: r.company, job_title: r.job_title, reason: "stale_prospect", days });
    } else {
      const days = calendarDays(r.applied_at ?? r.created_at, now);
      if (days >= NO_RESPONSE_DAYS) out.push({ id: r.id, company: r.company, job_title: r.job_title, reason: "no_response", days });
      else if (days >= FOLLOW_UP_DAYS) out.push({ id: r.id, company: r.company, job_title: r.job_title, reason: "follow_up", days });
    }
  }
  return out.sort((a, b) => b.days - a.days);
}

if (import.meta.main) {
  const db = openDb(NAVIGATOR_DB, { readonly: true });
  const waiting = applicationsWaiting(db, new Date());
  db.close();
  if (!waiting.length) console.log("no applications waiting");
  for (const w of waiting) console.log(`${w.reason.padEnd(15)}${String(w.days).padStart(3)}d  #${w.id} ${w.company} -- ${w.job_title}`);
}
