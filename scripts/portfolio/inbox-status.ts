// Which files in inbox/ still need ingesting: a file is "new" when no
// Artifact row has its path as location, and "changed" when that row's
// sha256 differs from the file's current hash (or was never recorded).
// Provenance sidecars, SQLite's -shm/-wal side-files, the retired
// experience.db and Memory prompts are not sources. A file listed in
// inbox/.parked (parked.ts) is "parked" with the issue it waits on.
//
// Run: bun scripts/portfolio/inbox-status.ts
import { Database } from "bun:sqlite";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { REPO_ROOT, dbPath } from "./write";
import { openDb } from "../data-dir";
import { parkedPath, readParked } from "./parked";

const NOT_SOURCES = [/\.provenance\.json$/, /\.pdf\.txt$/, /^experience\.db$/, /\.db-(shm|wal|journal)$/, /^\.parked$/];

// A memory-prompts/ folder, at any depth, holds the analyses shown to the job
// seeker as Memory prompts (CONTEXT.md, ADR 0008): never the source of a Fact.
const MEMORY_PROMPTS_DIR = "memory-prompts";

// A Work export (see CONTEXT.md) is the folder holding work-export.md. It is
// ingested as one Artifact, its work-export.db, through its own phased read,
// so its copy (export/), working folders (phase<N>/) and run files are not
// sources. Other files beside it (a deck, a report) still are.
const WORK_EXPORT_MARKER = "work-export.md";
const WORK_EXPORT_NOT_SOURCES = [/^export$/, /^phase\d+$/, /^work-export\.(md|db)$/, /\.log$/, /^dryrun-report\.txt$/];

// Text files hash with CRLF read as LF: git (core.autocrlf) stores them as LF
// and checks them out as CRLF, and a hash must survive either copy.
const TEXT_EXTENSIONS = /\.(md|txt|json|csv|tsv|tex|html?|xml|ya?ml)$/i;

export function sha256File(path: string): string {
  const bytes = readFileSync(path);
  const content = TEXT_EXTENSIONS.test(path) ? Buffer.from(bytes.toString("utf8").replace(/\r\n/g, "\n"), "utf8") : bytes;
  return createHash("sha256").update(content).digest("hex");
}

export function inboxFiles(inboxDir: string, repoRoot: string): { path: string; abs: string }[] {
  const out: { path: string; abs: string }[] = [];
  const walk = (dir: string) => {
    const entries = readdirSync(dir, { withFileTypes: true });
    const workExport = entries.some((e) => e.isFile() && e.name === WORK_EXPORT_MARKER);
    for (const entry of entries) {
      if (workExport && WORK_EXPORT_NOT_SOURCES.some((re) => re.test(entry.name))) continue;
      if (entry.isDirectory() && entry.name === MEMORY_PROMPTS_DIR) continue;
      const abs = join(dir, entry.name);
      if (entry.isDirectory()) walk(abs);
      else if (!NOT_SOURCES.some((re) => re.test(entry.name))) out.push({ path: relative(repoRoot, abs).replaceAll("\\", "/"), abs });
    }
  };
  walk(inboxDir);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

export type InboxEntry = { path: string; sha256: string; state: "new" | "changed" | "parked"; issue?: number };

export function inboxStatus(db: Database, inboxDir: string, repoRoot: string): InboxEntry[] {
  const out: InboxEntry[] = [];
  const parked = readParked(inboxDir);
  for (const f of inboxFiles(inboxDir, repoRoot)) {
    const sha256 = sha256File(f.abs);
    // A path can have several rows (re-ingested, or named by more than one source): current if any holds this hash.
    const hashes = (db.query("SELECT sha256 FROM artifact WHERE location = ?").all(f.path) as { sha256: string | null }[]).map((r) => r.sha256);
    if (hashes.includes(sha256)) continue;
    const issue = parkedPath(parked, f.path);
    if (issue !== undefined) out.push({ path: f.path, sha256, state: "parked", issue });
    else out.push({ path: f.path, sha256, state: hashes.length ? "changed" : "new" });
  }
  return out;
}

if (import.meta.main) {
  const db = openDb(dbPath(), { readonly: true });
  const status = inboxStatus(db, join(REPO_ROOT, "inbox"), REPO_ROOT);
  db.close();
  if (!status.length) console.log("nothing new in inbox/");
  for (const e of status) console.log(`${e.state.padEnd(8)}${e.path}${e.issue ? `  #${e.issue}` : ""}`);
}
