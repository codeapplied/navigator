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
import { maxRelativeShift, loadSources, measureDb } from "./portfolio/voice-measure";

export const FORM_MARK = "### Note 1";
const NOTE_LABELS = ["Note 1", "Note 2", "Note 3", "Note 4", "Note 5"];

/** The pasted notes in order, verbatim; empty ones skipped. */
export function parseNotes(body: string): string[] {
  const f = parseForm(body);
  return NOTE_LABELS.map((l) => f[l] ?? "").filter((t) => t.length > 0);
}

export interface SaveResult { saved: number[]; held: { note: number; kinds: string[] }[] }

/** Insert each note as an own_words chunk; a note that looks like a secret is held, never saved. Returns the new ids. */
export function saveNotes(db: Database, notes: string[], experienceId: number): SaveResult {
  const res: SaveResult = { saved: [], held: [] };
  notes.forEach((text, i) => {
    const kinds = scanSecrets(text);
    if (kinds.length) return void res.held.push({ note: i + 1, kinds });
    const r = db.query("INSERT INTO chunk (experience_id, raw_text, provenance) VALUES (?, ?, 'own_words')").run(experienceId, text);
    res.saved.push(Number(r.lastInsertRowid));
  });
  return res;
}

/** Add new chunk ids to `spoken` in voice-sources.json text, keeping the other keys as they are. */
export function addSpoken(json: string, ids: number[]): string {
  const src = JSON.parse(json);
  src.spoken = [...new Set([...(src.spoken ?? []), ...ids])].sort((a, b) => a - b);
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
  const body: string = JSON.parse(gh(["issue", "view", n, "--json", "body"])).body ?? "";
  if (!body.includes(FORM_MARK)) throw new Error(`#${n} is not a voice-notes issue`);
  const notes = parseNotes(body);
  if (!notes.length) throw new Error(`#${n} holds no notes`);
  const srcPath = join(import.meta.dir, "../portfolio/voice-sources.json");
  const read = () => openDb(dbPath(), { readonly: true });
  const before = measureDb(read(), loadSources(srcPath)).spoken;
  const res = withWrite(`voice notes pasted into issue #${n}, saved verbatim:\n\n${notes.join("\n\n")}`, (db) => saveNotes(db, notes, experienceId));
  writeFileSync(srcPath, addSpoken(readFileSync(srcPath, "utf8"), res.saved));
  const after = measureDb(read(), loadSources(srcPath)).spoken;
  const shift = before.words > 0 ? Math.round(maxRelativeShift(before, after) * 1000) / 10 : null;
  console.log(JSON.stringify({ saved: res.saved, held: res.held, spokenWords: after.words, maxShiftPercent: shift, note: "stop after two batches in a row under 10%" }, null, 2));
}

if (import.meta.main) {
  const [cmd, n] = process.argv.slice(2);
  const exp = process.argv.indexOf("--experience");
  if (!["scan", "save"].includes(cmd) || !n || !/^\d+$/.test(n)) { console.error("usage: bun scripts/voice-notes.ts scan|save <issue> [--experience <n>]"); process.exit(1); }
  if (cmd === "scan") scan(n);
  else await save(n, exp > 0 ? Number(process.argv[exp + 1]) : 1);
}
