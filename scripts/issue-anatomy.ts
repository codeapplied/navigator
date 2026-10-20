// The issue map's Parts table (#498): docs/issue-anatomy.md lists every file
// taking part in an issue's life, by hand, between <!-- parts:start/end -->.
// This checks the table against disk, the way vm-anatomy.ts checks the VM map.
//
// Default output feeds what's-waiting: one `Map:` line when a watched place on
// disk holds a file the table lacks, or the table names a path gone from disk;
// nothing when they match. Watched: the issue skills, scripts/vm gh-* and
// issue-*, the GitHub workflows and issue forms. A part outside them joins by hand.
// --write drops rows whose paths are all gone and adds a starter row per new
// file in its group (its header line, the issue that made it); hand-written rows
// stay as they are. The numbers live in the board's Insights charts, not here.
//
// Run: bun scripts/issue-anatomy.ts [--write]

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { codeHeader, firstSentence, issueRefs, mdDescription } from "./vm-anatomy";

export interface Roots { home: string; repo: string }
export const MAP_NAME = "docs/issue-anatomy.md";
const START = "<!-- parts:start -->", END = "<!-- parts:end -->";
// Matches a watched pattern but isn't part of the issue system.
const IGNORE = ["scripts/vm/gh-public"];

const read = (p: string) => { try { return readFileSync(p, "utf8"); } catch { return ""; } };
const list = (d: string) => { try { return readdirSync(d).sort(); } catch { return []; } };
const isTest = (n: string) => /\.test\.|\.Tests\.|fixtures/.test(n);

// Every watched file on disk, as a repo path.
export function scanWatched(r: Roots): string[] {
  const out: string[] = [];
  for (const n of list(join(r.repo, ".claude/skills"))) if (n.startsWith("yaarjoy-navi-issue-")) out.push(`.claude/skills/${n}`);
  for (const n of list(join(r.repo, "scripts/vm"))) if (/^(gh|issue)-/.test(n) && !isTest(n)) out.push(`scripts/vm/${n}`);
  for (const d of [".github/workflows", ".github/ISSUE_TEMPLATE"]) for (const n of list(join(r.repo, d))) out.push(`${d}/${n}`);
  return out.filter((p) => !IGNORE.includes(p)).sort();
}

// The paths one table row names in its first cell: backticked tokens holding
// a slash, or a file name: a top-level file (`AGENTS.md`) when first, else in
// the folder of the path before it (`choices-timer.yml`).
export function rowPaths(row: string): string[] {
  const cell = row.split("|")[1] ?? "";
  const out: string[] = [];
  for (const [, t] of cell.matchAll(/`([^`]+)`/g)) {
    if (t.includes("/")) out.push(t);
    else if (/\.\w+$/.test(t)) out.push(out.length ? join(dirname(out[out.length - 1]), t) : t);
  }
  return out;
}

const section = (doc: string) => {
  const a = doc.indexOf(START), b = doc.indexOf(END);
  return a < 0 || b < a ? null : { a: a + START.length, b };
};

export function partPaths(doc: string): string[] {
  const s = section(doc);
  if (!s) return [];
  return doc.slice(s.a, s.b).split("\n").filter((l) => l.startsWith("|")).flatMap(rowPaths);
}

const abs = (r: Roots, p: string) => p.startsWith("~/") ? join(r.home, p.slice(2)) : join(r.repo, p);
const globRe = (p: string) => new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$");

function pathExists(r: Roots, p: string): boolean {
  if (!p.includes("*")) return existsSync(abs(r, p));
  const re = globRe(basename(p));
  return list(abs(r, dirname(p))).some((n) => re.test(n));
}

// A table path covers a disk file when equal, a folder holding it, or a glob matching it.
const covers = (p: string, f: string) => p === f || f.startsWith(p.replace(/\/$/, "") + "/") || (p.includes("*") && globRe(p).test(f));

export function drift(r: Roots, doc: string) {
  const paths = partPaths(doc);
  return {
    added: scanWatched(r).filter((f) => !paths.some((p) => covers(p, f))),
    gone: paths.filter((p) => !pathExists(r, p)),
  };
}

export function driftLine(r: Roots, doc: string): string | null {
  const { added, gone } = drift(r, doc);
  if (!added.length && !gone.length) return null;
  const part = (label: string, xs: string[]) => xs.length ? `${xs.length} ${label} (${xs.slice(0, 3).join(", ")}${xs.length > 3 ? ", …" : ""})` : "";
  return `Map: ${MAP_NAME} parts out of date, ${[part("new on disk", added), part("gone from disk", gone)].filter(Boolean).join("; ")} → Claude runs bun scripts/issue-anatomy.ts --write and words the new rows, on the job seeker's yes`;
}

// The group a new file's row goes under.
const groupOf = (f: string) => f.startsWith(".claude/skills/") ? "Skills" : f.startsWith(".github/") ? "GitHub" : "Scripts";

function starterRow(r: Roots, f: string, madeBy: (f: string) => string[]): string {
  const p = abs(r, f);
  const isDir = (() => { try { return statSync(p).isDirectory(); } catch { return false; } })();
  const text = read(isDir ? join(p, "SKILL.md") : p);
  const desc = f.endsWith(".md") || isDir ? mdDescription(text) : codeHeader(text);
  const what = firstSentence(desc);
  const refs = issueRefs(desc).length ? issueRefs(desc) : madeBy(f);
  return `| \`${f}\` | ${what || "—"} | ${refs.join(", ") || "—"} |`;
}

// The issue numbers in the message of the commit that added a file.
export function gitMadeBy(repo: string) {
  return (f: string): string[] => {
    const res = Bun.spawnSync(["git", "-C", repo, "log", "--diff-filter=A", "--format=%s", "--", f]);
    const msgs = res.stdout.toString().trim().split("\n");
    return issueRefs(msgs[msgs.length - 1] ?? "");
  };
}

export function rewriteParts(r: Roots, doc: string, madeBy: (f: string) => string[]): string {
  const s = section(doc);
  if (!s) return doc;
  const { added } = drift(r, doc);
  let rows = doc.slice(s.a, s.b).split("\n").filter((l) => l.trim() !== "");
  rows = rows.filter((l) => {
    const ps = rowPaths(l);
    return ps.length === 0 || ps.some((p) => pathExists(r, p));
  });
  for (const f of added) {
    const head = rows.findIndex((l) => l.startsWith(`| **${groupOf(f)}** |`));
    let at = rows.length;
    if (head >= 0) { at = rows.findIndex((l, i) => i > head && l.startsWith("| **")); if (at < 0) at = rows.length; }
    rows.splice(at, 0, starterRow(r, f, madeBy));
  }
  return doc.slice(0, s.a) + "\n" + rows.join("\n") + "\n" + doc.slice(s.b);
}

if (import.meta.main) {
  const r: Roots = { home: "/home/joy", repo: join(import.meta.dir, "..") };
  const path = join(r.repo, MAP_NAME);
  const doc = read(path);
  if (process.argv.includes("--write")) {
    const { added, gone } = drift(r, doc);
    writeFileSync(path, rewriteParts(r, doc, gitMadeBy(r.repo)));
    console.log(`${MAP_NAME}: ${added.length} rows added, ${gone.length} gone paths dropped`);
  } else {
    const line = driftLine(r, doc);
    if (line) console.log(line);
  }
}
