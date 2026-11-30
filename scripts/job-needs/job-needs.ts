// The job-needs tally (#234, #717): the Base Resume's Requirement list. It
// counts the market-sample postings of the job seeker's target families
// (TARGET_FAMILIES, confirmed on the target-role map review, 2026-11-02) plus
// every Share (posting_share, posting_need, market_posting, market_need in
// navigator.db, scripts/documents/schema.ts). Each posting counts once: a
// Share kept in the market sample counts by its market_need codes, any other
// Share by its posting_need groups. Every need is a market_code code, so both
// kinds count together. Job terms (market_need kind term: pay, place, shift,
// visa, travel) are what a job offers, not needs, and are left out. A need is on the list when at least 20% of the
// postings state it, and never fewer than 2; the rest are rare, and the Resume
// isn't built against them. The job seeker's own history adds nothing.
//
// Run:
//   bun scripts/job-needs/job-needs.ts add < share.json   saves one share (backs up first)
//   bun scripts/job-needs/job-needs.ts list               prints the list as a markdown table
//   bun scripts/job-needs/job-needs.ts regroup <from> <to> files every wording under <from> as <to>
//   bun scripts/job-needs/job-needs.ts move <wording> <to>  files one wording (on every posting) under <to>
//   bun scripts/job-needs/job-needs.ts drop <need>         the Base Resume stops aiming at <need> (#1040): listed as Not aimed at, Shares and counts untouched
//
// share.json: {"kind": "url" | "screenshot" | "mention", "source": "...",
//   "company"?, "jobTitle"?, "applicationId"?, "postingText"?,
//   "needs": [{"wording": "<the posting's words>", "need": "<a market_code code>"}]}
import { Database } from "bun:sqlite";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, openDb } from "../data-dir";

export const TARGET_FAMILIES = ["GTM engineering / RevOps", "Founder's Office / BizOps"];
export const READY_AT = 10;
export const SHARE_OF_POSTINGS = 0.2;
export const MIN_COUNT = 2;

export type ShareKind = "url" | "screenshot" | "mention";

export type ShareInput = {
  kind: ShareKind;
  source: string;
  company?: string;
  jobTitle?: string;
  applicationId?: number;
  postingText?: string;
  needs: { wording: string; need: string }[];
};

// A counted posting: a Share (kind url/screenshot/mention) or a target-family market posting (kind market).
export type Posting = { key: string; kind: ShareKind | "market"; source: string | null; company: string | null };

export type NeedCount = {
  need: string;
  count: number;      // postings stating it
  mentions: number;   // of those, mentions with no posting behind them
  wordings: string[];
  postings: Posting[];
};

export type Tally = { postings: number; shares: number; cutoff: number; ready: boolean; onList: NeedCount[]; rare: NeedCount[]; dropped: NeedCount[] };

export function cutoff(postings: number): number {
  return Math.max(MIN_COUNT, Math.ceil(SHARE_OF_POSTINGS * postings));
}

export function addShare(db: Database, input: ShareInput, now: string): number {
  if (!input.needs.length) throw new Error("a share needs at least one need: read the posting first");
  if (input.kind === "url" && !/^https?:\/\//.test(input.source)) throw new Error(`a url share needs a link, got "${input.source}"`);
  const known = db.query("SELECT 1 FROM market_code WHERE code = ?");
  const unknown = input.needs.map((n) => n.need.trim()).filter((c) => !known.get(c));
  if (unknown.length) throw new Error(`not a market_code code: ${[...new Set(unknown)].join(", ")}. Use one from market_code; a need no code fits goes to the job seeker first`);
  return db.transaction(() => {
    const { id } = db
      .query(`INSERT INTO posting_share (application_id, kind, source, company, job_title, posting_text, shared_at)
              VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`)
      .get(input.applicationId ?? null, input.kind, input.source, input.company ?? null, input.jobTitle ?? null,
        input.postingText ?? null, now) as { id: number };
    const add = db.query("INSERT INTO posting_need (share_id, wording, need) VALUES (?, ?, ?)");
    for (const n of input.needs) add.run(id, n.wording.trim(), n.need.trim());
    return id;
  })();
}

function assertCode(db: Database, to: string): void {
  if (!db.query("SELECT 1 FROM market_code WHERE code = ?").get(to)) throw new Error(`not a market_code code: ${to}`);
}

export function regroup(db: Database, from: string, to: string): number {
  assertCode(db, to);
  return db.transaction(() =>
    db.query("UPDATE posting_need SET need = ? WHERE need = ?").run(to, from).changes +
    db.query("UPDATE market_need SET code = ? WHERE code = ?").run(to, from).changes)();
}

export function moveWording(db: Database, wording: string, to: string): number {
  assertCode(db, to);
  return db.transaction(() =>
    db.query("UPDATE posting_need SET need = ? WHERE wording = ?").run(to, wording).changes +
    db.query("UPDATE market_need SET code = ? WHERE wording = ?").run(to, wording).changes)();
}

// A need the Base Resume stops aiming at (#1040). Only the list changes: no Share, wording or count is touched.
export function dropNeed(db: Database, need: string, now: string): boolean {
  assertCode(db, need);
  return db.query("INSERT OR IGNORE INTO need_dropped (need, dropped_at) VALUES (?, ?)").run(need, now).changes > 0;
}

type Row = { need: string; wording: string } & Posting;

export function tally(db: Database, families: string[] = TARGET_FAMILIES): Tally {
  const fam = JSON.stringify(families);
  // Market postings of the target families, and every Share kept in the sample.
  const market = db
    .query(`SELECT 'm' || p.id AS key, CASE WHEN s.id IS NULL THEN 'market' ELSE s.kind END AS kind,
                   COALESCE(p.url, s.source) AS source, p.company
            FROM market_posting p LEFT JOIN posting_share s ON s.id = p.share_id
            WHERE p.family IN (SELECT value FROM json_each(?)) OR p.share_id IS NOT NULL ORDER BY p.id`)
    .all(fam) as Posting[];
  const marketRows = db
    .query(`SELECT n.code AS need, n.wording, 'm' || p.id AS key FROM market_need n JOIN market_posting p ON p.id = n.posting_id
            WHERE n.kind <> 'term' AND (p.family IN (SELECT value FROM json_each(?)) OR p.share_id IS NOT NULL) ORDER BY p.id, n.id`)
    .all(fam) as { need: string; wording: string; key: string }[];
  // Shares not in the sample count by their own needs.
  const shares = db
    .query(`SELECT 's' || s.id AS key, s.kind, s.source, s.company FROM posting_share s
            WHERE NOT EXISTS (SELECT 1 FROM market_posting p WHERE p.share_id = s.id) ORDER BY s.id`)
    .all() as Posting[];
  const shareRows = db
    .query(`SELECT n.need, n.wording, 's' || n.share_id AS key FROM posting_need n
            WHERE NOT EXISTS (SELECT 1 FROM market_posting p WHERE p.share_id = n.share_id) ORDER BY n.share_id, n.id`)
    .all() as { need: string; wording: string; key: string }[];
  const all = [...market, ...shares];
  const byKey = new Map(all.map((p) => [p.key, p]));
  const byNeed = new Map<string, NeedCount>();
  for (const r of [...marketRows, ...shareRows]) {
    const p = byKey.get(r.key)!;
    const c = byNeed.get(r.need) ?? { need: r.need, count: 0, mentions: 0, wordings: [], postings: [] };
    if (!c.postings.includes(p)) {
      c.postings.push(p);
      c.count++;
      if (p.kind === "mention") c.mentions++;
    }
    if (!c.wordings.includes(r.wording)) c.wordings.push(r.wording);
    byNeed.set(r.need, c);
  }
  const droppedCodes = new Set((db.query("SELECT need FROM need_dropped").all() as { need: string }[]).map((r) => r.need));
  const dropped = [...droppedCodes].sort().map((need) => byNeed.get(need) ?? { need, count: 0, mentions: 0, wordings: [], postings: [] });
  const sorted = [...byNeed.values()].filter((c) => !droppedCodes.has(c.need)).sort((a, b) => b.count - a.count || a.need.localeCompare(b.need));
  const cut = cutoff(all.length);
  const shareCount = all.filter((p) => p.kind !== "market").length;
  return {
    postings: all.length,
    shares: shareCount,
    cutoff: cut,
    ready: all.length >= READY_AT,
    onList: sorted.filter((c) => c.count >= cut),
    rare: sorted.filter((c) => c.count < cut),
    dropped,
  };
}

function sourceLink(p: Posting): string {
  const label = p.company ?? `share ${p.key.slice(1)}`;
  if (p.kind === "url" || (p.kind === "market" && p.source)) return `[${label}](${p.source})` + (p.kind === "url" ? " (share)" : "");
  return `${label} (${p.kind})`;
}

function row(c: NeedCount, total: number): string {
  const count = `${c.count} of ${total}` + (c.mentions ? `, ${c.mentions} by mention` : "");
  return `| ${c.need} | ${count} | ${c.wordings.map((w) => `"${w}"`).join("; ")} | ${c.postings.map(sourceLink).join(", ")} |`;
}

export function formatTally(t: Tally): string {
  const head = "| Need | Asked by | Postings' words | Postings |\n|---|---|---|---|";
  const lines = [
    `${t.postings} postings (${t.postings - t.shares} from the target families, ${t.shares} share${t.shares === 1 ? "" : "s"}); on the list at ${t.cutoff} or more. ${t.ready ? "Ready for review." : `Shown for review at ${READY_AT}.`}`,
    "",
    "## On the list",
    "",
    head,
    ...t.onList.map((c) => row(c, t.postings)),
    "",
    "## Rare",
    "",
    head,
    ...t.rare.map((c) => row(c, t.postings)),
    ...(t.dropped.length ? ["", "## Not aimed at", "", head, ...t.dropped.map((c) => row(c, t.postings))] : []),
  ];
  return lines.join("\n");
}

if (import.meta.main) {
  const [cmd, ...args] = process.argv.slice(2);
  if (cmd === "list") {
    const db = openDb(NAVIGATOR_DB, { readonly: true });
    console.log(formatTally(tally(db)));
  } else if (cmd === "add") {
    const input = JSON.parse(await Bun.stdin.text()) as ShareInput;
    backupDb(NAVIGATOR_DB, "navigator");
    const db = openDb(NAVIGATOR_DB);
    const id = addShare(db, input, new Date().toISOString().replace(/\.\d+Z$/, "Z"));
    const t = tally(db);
    console.log(`share ${id} saved with ${input.needs.length} needs; ${t.shares} shares, ${t.postings} postings counted`);
  } else if (cmd === "regroup" && args.length === 2) {
    backupDb(NAVIGATOR_DB, "navigator");
    const db = openDb(NAVIGATOR_DB);
    console.log(`${regroup(db, args[0], args[1])} wordings moved from "${args[0]}" to "${args[1]}"`);
  } else if (cmd === "move" && args.length === 2) {
    backupDb(NAVIGATOR_DB, "navigator");
    const db = openDb(NAVIGATOR_DB);
    console.log(`${moveWording(db, args[0], args[1])} wordings "${args[0]}" moved to "${args[1]}"`);
  } else if (cmd === "drop" && args.length === 1) {
    backupDb(NAVIGATOR_DB, "navigator");
    const db = openDb(NAVIGATOR_DB);
    console.log(dropNeed(db, args[0], new Date().toISOString().replace(/\.\d+Z$/, "Z")) ? `"${args[0]}" dropped: not aimed at` : `"${args[0]}" was already dropped`);
  } else {
    console.error("Usage: bun scripts/job-needs/job-needs.ts add < share.json | list | regroup <from> <to> | move <wording> <to> | drop <need>");
    process.exit(2);
  }
}
