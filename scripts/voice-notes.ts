// Voice notes form (#1111): notes the job seeker dictated and pasted into .github/ISSUE_TEMPLATE/4-voice-notes.yml.
//
//   bun scripts/voice-notes.ts scan <issue>                  workflow: comment a warning when a note looks like a secret (text never edited)
//   bun scripts/voice-notes.ts save <issue> [--experience n] chat: save each note verbatim as an own_words chunk, mark it spoken, re-measure
//
// Pure parts are exported for the tests; the heading names are the form's labels.
import type { Database } from "bun:sqlite";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseForm, scanSecrets, warning } from "./intake-source";
import { JOB_SEEKER } from "./choices";
import { maxRelativeShift, loadSources, measureDb } from "./portfolio/voice-measure";

export const FORM_MARK = "### Note 1";
const NOTE_LABELS = ["Note 1", "Note 2", "Note 3", "Note 4", "Note 5"];

/** The pasted notes in order, verbatim; empty ones skipped. */
export function parseNotes(body: string): string[] {
  const f = parseForm(body);
  return NOTE_LABELS.map((l) => f[l] ?? "").filter((t) => t.length > 0);
}

export interface SaveResult { saved: number[]; duplicates: number[]; held: { note: number; kinds: string[] }[] }

/** Insert each note as an own_words chunk; a note that looks like a secret is held, never saved. Returns the new ids. */
export function saveNotes(db: Database, notes: string[], experienceId: number): SaveResult {
  const res: SaveResult = { saved: [], duplicates: [], held: [] };
  notes.forEach((text, i) => {
    const kinds = scanSecrets(text);
    if (kinds.length) return void res.held.push({ note: i + 1, kinds });
    // A re-run of `save` for the same issue must not count the same words twice.
    const dup = db.query("SELECT id FROM chunk WHERE experience_id = ? AND provenance = 'own_words' AND raw_text = ?").get(experienceId, text) as { id: number } | null;
    if (dup) return void res.duplicates.push(i + 1);
    const r = db.query("INSERT INTO chunk (experience_id, raw_text, provenance) VALUES (?, ?, 'own_words')").run(experienceId, text);
    res.saved.push(Number(r.lastInsertRowid));
  });
  return res;
}

export const WITHHELD = "[withheld: looks like a secret]";

/** The write session's reply text lands in row_history, so a secret-shaped note is swapped out of it (security review, #1111). */
export const replyFor = (n: string, notes: string[]): string =>
  `voice notes pasted into issue #${n}, saved verbatim:\n\n${notes.map((t) => (scanSecrets(t).length ? WITHHELD : t)).join("\n\n")}`;

/** Only the job seeker's own issue counts: opened by them, every saved edit theirs, history read in full. Fails closed. */
export function openedAndEditedOnlyByJobSeeker(issue: any): boolean {
  const edits = issue?.userContentEdits;
  if (issue?.author?.login !== JOB_SEEKER || !edits || edits.pageInfo?.hasNextPage) return false;
  return (edits.nodes ?? []).every((e: any) => e?.editor?.login === JOB_SEEKER);
}

/**
 * Add new chunk ids to `spoken` and `confirmed` in voice-sources.json text, keeping the other keys as they are.
 * `confirmed` too: a dictated note that starts with a digit ("3 of us shipped it") is not a card-numbered Read-back
 * reply, and without it voice-measure would hold the note out of the numbers (review, #1111).
 */
export function addSpoken(json: string, ids: number[]): string {
  const src = JSON.parse(json);
  for (const k of ["spoken", "confirmed"]) src[k] = [...new Set([...(src[k] ?? []), ...ids])].sort((a: number, b: number) => a - b);
  return JSON.stringify(src) + "\n";
}

const gh = (args: string[], input?: string) => {
  const r = Bun.spawnSync(["gh", ...args], { stdout: "pipe", stderr: "pipe", stdin: input === undefined ? undefined : new TextEncoder().encode(input) });
  if (r.exitCode !== 0) throw new Error(`gh ${args[0]} ${args[1]} failed: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
};

function scan(n: string) {
  const body: string = JSON.parse(gh(["issue", "view", n, "--json", "body"])).body ?? "";
  if (!body.includes(FORM_MARK)) return console.log("not a voice-notes issue: nothing to do");
  const kinds = scanSecrets(body);
  if (kinds.length) gh(["issue", "comment", n, "--body-file", "-"], warning(kinds));
  console.log(kinds.length ? `#${n}: secret warning posted (${kinds.join(", ")})` : `#${n}: no secret-shaped text`);
}

async function save(n: string, experienceId: number) {
  const { withWrite, dbPath } = await import("./portfolio/write");
  const { openDb } = await import("./data-dir");
  const q = "query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){issue(number:$n){body author{login} userContentEdits(first:100){pageInfo{hasNextPage} nodes{editor{login}}}}}}";
  const [owner, repo] = (process.env.GH_REPO ?? process.env.GITHUB_REPOSITORY ?? "codeapplied/navigator").split("/");
  const issue = JSON.parse(gh(["api", "graphql", "-f", `query=${q}`, "-f", `o=${owner}`, "-f", `r=${repo}`, "-F", `n=${n}`])).data?.repository?.issue;
  if (!openedAndEditedOnlyByJobSeeker(issue)) throw new Error(`#${n} was not opened and edited only by ${JOB_SEEKER} (or its history could not be read in full): nothing saved`);
  const body: string = issue.body ?? "";
  if (!body.includes(FORM_MARK)) throw new Error(`#${n} is not a voice-notes issue`);
  const notes = parseNotes(body);
  if (!notes.length) throw new Error(`#${n} holds no notes`);
  const srcPath = join(import.meta.dir, "../portfolio/voice-sources.json");
  const read = () => openDb(dbPath(), { readonly: true });
  const before = measureDb(read(), loadSources(srcPath)).spoken;
  const res = withWrite(replyFor(n, notes), (db) => saveNotes(db, notes, experienceId));
  writeFileSync(srcPath, addSpoken(readFileSync(srcPath, "utf8"), res.saved));
  const after = measureDb(read(), loadSources(srcPath)).spoken;
  const shift = before.words > 0 ? Math.round(maxRelativeShift(before, after) * 1000) / 10 : null;
  console.log(JSON.stringify({ saved: res.saved, duplicatesSkipped: res.duplicates, held: res.held, spokenWords: after.words, maxShiftPercent: shift, note: "stop after two batches in a row under 10%" }, null, 2));
}

if (import.meta.main) {
  const [cmd, n] = process.argv.slice(2);
  const exp = process.argv.indexOf("--experience");
  if (!["scan", "save"].includes(cmd) || !n || !/^\d+$/.test(n)) { console.error("usage: bun scripts/voice-notes.ts scan|save <issue> [--experience <n>]"); process.exit(1); }
  if (cmd === "scan") scan(n);
  else await save(n, exp > 0 ? Number(process.argv[exp + 1]) : 1);
}
