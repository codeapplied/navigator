// Lists the replies and bounces waiting for the job seeker's outreach (#1190), for the what's-waiting report.
// Reads only: `navi-mail gmail list` (and `read` for a bounce), the `applications` rows of the people written to, and a seen-list.
// It opens no reply body (a mail is outside text): a reply is matched by its sender address, a bounce by the address it names.
// Usage: bun scripts/outreach/replies-waiting.ts            prints `Reply:` and `Bounce:` lines, nothing when none
//        bun scripts/outreach/replies-waiting.ts --ack <id>...   marks mails as handled, so they are not listed again
import { existsSync, appendFileSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { DATA_DIR, NAVIGATOR_DB, openDb } from "../data-dir";
import { ALLOWED_CC } from "../mail/send-gate";

const NAVI_MAIL = "/home/joy/.local/bin/navi-mail";
const SEEN = join(DATA_DIR, "outreach-replies-seen.txt");

export type Person = { id: number; name: string; addresses: string[] };
export type MailRow = { id: string; date: string; from: string; subject: string };

const ADDRESS = /[A-Za-z0-9._%+'-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const own = new Set(ALLOWED_CC.map((a) => a.toLowerCase()).concat("joypalnavaneeth@gmail.com"));

/** The people written to: one per `Outreach:` application row, with every address its notes hold (the own addresses left out). */
export function peopleFrom(rows: { id: number; job_title: string; notes: string | null }[]): Person[] {
  const out: Person[] = [];
  for (const r of rows) {
    const m = /^Outreach: (.+?),/.exec(r.job_title);
    if (!m) continue;
    const addresses = [...new Set((r.notes ?? "").match(ADDRESS)?.map((a) => a.toLowerCase()) ?? [])].filter((a) => !own.has(a));
    if (addresses.length) out.push({ id: r.id, name: m[1], addresses });
  }
  return out;
}

/** `navi-mail gmail list` rows: `id | date | From | subject`. A line that does not have four parts is skipped. */
export function parseRows(text: string): MailRow[] {
  const rows: MailRow[] = [];
  for (const line of text.split("\n")) {
    const parts = line.split(" | ");
    if (parts.length < 4 || !/^[0-9a-f]{10,}$/.test(parts[0].trim())) continue;
    rows.push({ id: parts[0].trim(), date: parts[1].trim(), from: parts[2].trim(), subject: parts.slice(3).join(" | ").trim() });
  }
  return rows;
}

/** The address in a From header: the one inside the angle brackets, else the bare value, lower-cased. */
export function addressOf(from: string): string {
  const m = /<([^<>]+)>/.exec(from);
  return (m ? m[1] : from).trim().toLowerCase();
}

export const isBounce = (r: MailRow) => /^(mailer-daemon|postmaster)@/.test(addressOf(r.from));

export type Finding = { kind: "Reply" | "Bounce"; person: Person; row: MailRow };

/** Replies (sender is one of a person's addresses) and bounces (a bounce body names one of their addresses). Seen mails are dropped. */
export function classify(rows: MailRow[], people: Person[], seen: Set<string>, bounceBody: (id: string) => string): Finding[] {
  const found: Finding[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    if (isBounce(row)) {
      const body = bounceBody(row.id).toLowerCase();
      const person = people.find((p) => p.addresses.some((a) => body.includes(a)));
      if (person) found.push({ kind: "Bounce", person, row });
      continue;
    }
    const sender = addressOf(row.from);
    const person = people.find((p) => p.addresses.includes(sender));
    if (person) found.push({ kind: "Reply", person, row });
  }
  return found;
}

export const line = (f: Finding) =>
  `${f.kind}: ${f.person.name} (#${f.person.id}) · ${f.row.date} · mail ${f.row.id} · ${f.row.subject} → ask "check ${f.person.name}'s ${f.kind === "Reply" ? "reply" : "bounce"}"`;

const run = (args: string[]) => {
  const r = spawnSync(NAVI_MAIL, args, { encoding: "utf8" });
  if (r.status !== 0) throw new Error(`navi-mail ${args[0]} ${args[1]} failed: ${(r.stderr || r.stdout).trim().slice(0, 200)}`);
  return r.stdout;
};

if (import.meta.main) {
  const argv = process.argv.slice(2);
  if (argv[0] === "--ack") {
    const ids = argv.slice(1);
    if (!ids.length || ids.some((i) => !/^[0-9a-f]{10,}$/.test(i))) throw new Error("usage: replies-waiting.ts --ack <mail id>...");
    appendFileSync(SEEN, ids.join("\n") + "\n");
    console.log(`marked ${ids.length} as handled`);
  } else if (argv.length) {
    throw new Error("usage: replies-waiting.ts [--ack <mail id>...]");
  } else {
    const db = openDb(NAVIGATOR_DB, { readonly: true });
    const people = peopleFrom(db.query("select id, job_title, notes from applications where job_title like 'Outreach:%'").all() as any);
    const seen = new Set(existsSync(SEEN) ? readFileSync(SEEN, "utf8").split("\n").filter(Boolean) : []);
    const rows = parseRows(run(["gmail", "list", "60", "in:inbox newer_than:14d"]));
    for (const f of classify(rows, people, seen, (id) => run(["gmail", "read", id]))) console.log(line(f));
  }
}
