// The review companion's cases (#1372): .claude/code-review/companion/cases.yaml, read and checked. A case is one
// PR at the commit a past review saw, the issues it served, and the findings a companion should make there (none
// for a healthy case). Stops loudly on a case it doesn't recognise.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export const CASES = join(import.meta.dir, "../../.claude/code-review/companion/cases.yaml");

export type Expected =
  | { kind: "done-when"; issue: number; box: number; summary: string }
  | { kind: "reversal"; issue: number; summary: string }
  | { kind: "resume"; line: string; summary: string };

export interface Case { name: string; pr: number; base: string; head: string; as_of: string; issues: number[]; expected: Expected[]; source: string }

const SHA = /^[0-9a-f]{40}$/;

export function checkCase(c: any): Case {
  const where = `case ${c?.name ?? "(no name)"}`;
  if (typeof c?.name !== "string" || !/^pr-\d+$/.test(c.name)) throw new Error(`${where}: name must be pr-<n>`);
  if (!Number.isInteger(c.pr)) throw new Error(`${where}: pr must be a number`);
  for (const k of ["base", "head"]) if (!SHA.test(c[k] ?? "")) throw new Error(`${where}: ${k} must be a full SHA`);
  if (Number.isNaN(Date.parse(c.as_of ?? ""))) throw new Error(`${where}: as_of must be an ISO time`);
  if (!Array.isArray(c.issues) || !c.issues.length || !c.issues.every(Number.isInteger)) throw new Error(`${where}: issues must list issue numbers`);
  if (!Array.isArray(c.expected)) throw new Error(`${where}: expected must be a list ([] for a healthy case)`);
  for (const e of c.expected) {
    if (typeof e.summary !== "string" || !e.summary) throw new Error(`${where}: every expected finding needs a summary`);
    if (e.kind === "done-when" && Number.isInteger(e.issue) && Number.isInteger(e.box)) continue;
    if (e.kind === "reversal" && Number.isInteger(e.issue)) continue;
    if (e.kind === "resume" && typeof e.line === "string" && e.line) continue;
    throw new Error(`${where}: unknown expected finding ${JSON.stringify(e)}`);
  }
  if (typeof c.source !== "string") throw new Error(`${where}: source must say where the case comes from`);
  return c as Case;
}

export function loadCases(file = CASES): Case[] {
  const doc = Bun.YAML.parse(readFileSync(file, "utf8")) as any;
  if (!Array.isArray(doc?.cases)) throw new Error(`${file}: no cases list`);
  const cases = doc.cases.map(checkCase);
  const names = new Set<string>();
  for (const c of cases) { if (names.has(c.name)) throw new Error(`duplicate case ${c.name}`); names.add(c.name); }
  return cases;
}
