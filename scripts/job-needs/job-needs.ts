// The job-needs tally (#234): the Base Resume's Requirement list, computed
// only from postings the job seeker shares (posting_share, posting_need in
// navigator.db, scripts/documents/schema.ts). A need is on the list when at
// least 20% of shares state it, and never fewer than 2; the rest are rare,
// and the Resume isn't built against them. The list is shown to the job
// seeker once READY_AT shares are in.
//
// Run:
//   bun scripts/job-needs/job-needs.ts add < share.json   saves one share (backs up first)
//   bun scripts/job-needs/job-needs.ts list               prints the list as a markdown table
//   bun scripts/job-needs/job-needs.ts regroup <from> <to> files every wording under <from> as <to>
//   bun scripts/job-needs/job-needs.ts move <wording> <to>  files one wording (on every Share) under <to>
//
// share.json: {"kind": "url" | "screenshot" | "mention", "source": "...",
//   "company"?, "jobTitle"?, "applicationId"?, "postingText"?,
//   "needs": [{"wording": "<the posting's words>", "need": "<group>"}]}
import { Database } from "bun:sqlite";
import { backupDb } from "../backups";
import { NAVIGATOR_DB, openDb } from "../data-dir";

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

export type NeedCount = {
  need: string;
  count: number;      // shares stating it
  mentions: number;   // of those, mentions with no posting behind them
  wordings: string[];
  shares: { id: number; kind: ShareKind; source: string; company: string | null }[];
};

export type Tally = { shares: number; cutoff: number; ready: boolean; onList: NeedCount[]; rare: NeedCount[] };

export function cutoff(shares: number): number {
  return Math.max(MIN_COUNT, Math.ceil(SHARE_OF_POSTINGS * shares));
}

export function addShare(db: Database, input: ShareInput, now: string): number {
  if (!input.needs.length) throw new Error("a share needs at least one need: read the posting first");
  if (input.kind === "url" && !/^https?:\/\//.test(input.source)) throw new Error(`a url share needs a link, got "${input.source}"`);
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

export function regroup(db: Database, from: string, to: string): number {
  return db.query("UPDATE posting_need SET need = ? WHERE need = ?").run(to, from).changes;
}

export function moveWording(db: Database, wording: string, to: string): number {
  return db.query("UPDATE posting_need SET need = ? WHERE wording = ?").run(to, wording).changes;
}

export function tally(db: Database): Tally {
  const shares = (db.query("SELECT COUNT(*) AS n FROM posting_share").get() as { n: number }).n;
  const rows = db
    .query(`SELECT n.need, n.wording, s.id, s.kind, s.source, s.company
            FROM posting_need n JOIN posting_share s ON s.id = n.share_id ORDER BY s.id, n.id`)
    .all() as { need: string; wording: string; id: number; kind: ShareKind; source: string; company: string | null }[];
  const byNeed = new Map<string, NeedCount>();
  for (const r of rows) {
    const c = byNeed.get(r.need) ?? { need: r.need, count: 0, mentions: 0, wordings: [], shares: [] };
    if (!c.shares.some((s) => s.id === r.id)) {
      c.shares.push({ id: r.id, kind: r.kind, source: r.source, company: r.company });
      c.count++;
      if (r.kind === "mention") c.mentions++;
    }
    if (!c.wordings.includes(r.wording)) c.wordings.push(r.wording);
    byNeed.set(r.need, c);
  }
  const all = [...byNeed.values()].sort((a, b) => b.count - a.count || a.need.localeCompare(b.need));
  const cut = cutoff(shares);
  return {
    shares,
    cutoff: cut,
    ready: shares >= READY_AT,
    onList: all.filter((c) => c.count >= cut),
    rare: all.filter((c) => c.count < cut),
  };
}

function sourceLink(s: NeedCount["shares"][number]): string {
  const label = s.company ?? `share ${s.id}`;
  return s.kind === "url" ? `[${label}](${s.source})` : `${label} (${s.kind})`;
}

function row(c: NeedCount, total: number): string {
  const count = `${c.count} of ${total}` + (c.mentions ? `, ${c.mentions} by mention` : "");
  return `| ${c.need} | ${count} | ${c.wordings.map((w) => `"${w}"`).join("; ")} | ${c.shares.map(sourceLink).join(", ")} |`;
}

export function formatTally(t: Tally): string {
  const head = "| Need | Asked by | Postings' words | Postings |\n|---|---|---|---|";
  const lines = [
    `${t.shares} shares; on the list at ${t.cutoff} or more. ${t.ready ? "Ready for review." : `Shown for review at ${READY_AT}.`}`,
    "",
    "## On the list",
    "",
    head,
    ...t.onList.map((c) => row(c, t.shares)),
    "",
    "## Rare",
    "",
    head,
    ...t.rare.map((c) => row(c, t.shares)),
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
    console.log(`share ${id} saved with ${input.needs.length} needs; ${tally(db).shares} shares in all`);
  } else if (cmd === "regroup" && args.length === 2) {
    backupDb(NAVIGATOR_DB, "navigator");
    const db = openDb(NAVIGATOR_DB);
    console.log(`${regroup(db, args[0], args[1])} wordings moved from "${args[0]}" to "${args[1]}"`);
  } else if (cmd === "move" && args.length === 2) {
    backupDb(NAVIGATOR_DB, "navigator");
    const db = openDb(NAVIGATOR_DB);
    console.log(`${moveWording(db, args[0], args[1])} wordings "${args[0]}" moved to "${args[1]}"`);
  } else {
    console.error("Usage: bun scripts/job-needs/job-needs.ts add < share.json | list | regroup <from> <to> | move <wording> <to>");
    process.exit(2);
  }
}
