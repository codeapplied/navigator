// Decisions that changed or vanished between an issue's body versions, from GitHub's edit history (#855, Done when
// box 3). A decision is a row of the body's **Decisions** table, or a bullet under it. Between two versions in a row,
// a decision is:
//   kept       the same words are in the newer version
//   reworded   gone word for word, but a row with the same number, or half its words, is there
//   reversed   gone, and the newer version says so ("Reverses", "superseded", "replaced", "dropped")
//   vanished   gone, with no row of its number and no word of why
//
//   bun scripts/takeover/vanished.ts <n>...        prints one line per change, then the counts
//
// Tests: bun test scripts/takeover/vanished.test.ts

import { fetchIssue, type IssueRecord } from "./issue-at.ts";

export interface Decision { key: string; text: string }

// The rows (or bullets) under the **Decisions** heading, up to the next bold heading.
export function decisionsOf(body: string): Decision[] {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const at = lines.findIndex((l) => /^\s*\*\*Decisions\*\*/.test(l) || /^#+\s*Decisions\b/.test(l));
  if (at < 0) return [];
  const out: Decision[] = [];
  for (const l of lines.slice(at + 1)) {
    if (/^\s*\*\*[^*]+\*\*\s*$/.test(l) || /^#+\s/.test(l)) break;
    const row = l.match(/^\|\s*([^|]*?)\s*\|\s*(.+?)\s*\|/);
    if (row && !/^[-:\s]+$/.test(row[1]) && !/^#$|^decision$/i.test(row[1])) out.push({ key: row[1], text: row[2] });
    const bullet = l.match(/^\s*[-*]\s+(?:\[[ xX]\]\s+)?(?:\*\*)?(\d+|D\d+)?[.):]?\s*(.+)/);
    if (!row && bullet) out.push({ key: bullet[1] ?? "", text: bullet[2] });
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const words = (s: string) => new Set(norm(s).split(" ").filter((w) => w.length > 3));
// Half the old row's longer words are in a newer row: the same decision, reworded.
export const similar = (a: string, b: string) => {
  const wa = words(a), wb = words(b);
  if (!wa.size) return false;
  return [...wa].filter((w) => wb.has(w)).length / wa.size >= 0.5;
};
const SAYS_WHY = /\breverse[sd]?\b|\bsupersede[sd]?\b|\breplace[sd]?\b|\bdropped\b|\bwithdrawn\b|\bundone\b/i;

export type Fate = "reworded" | "reversed" | "vanished";
export interface Change { issue: number; at: string; fate: Fate; key: string; text: string }

export function changesIn(r: IssueRecord): Change[] {
  const versions = [...r.userContentEdits.nodes].filter((e) => typeof e.diff === "string")
    .sort((a, b) => Date.parse(a.editedAt) - Date.parse(b.editedAt));
  const out: Change[] = [];
  for (let i = 1; i < versions.length; i++) {
    const old = decisionsOf(versions[i - 1].diff!), now = decisionsOf(versions[i].diff!);
    const nowText = new Set(now.map((d) => norm(d.text)));
    const nowKeys = new Set(now.map((d) => d.key).filter(Boolean));
    for (const d of old) {
      if (nowText.has(norm(d.text))) continue;
      const fate: Fate = (d.key && nowKeys.has(d.key)) || now.some((x) => similar(d.text, x.text)) ? "reworded" : SAYS_WHY.test(versions[i].diff!) ? "reversed" : "vanished";
      out.push({ issue: r.number, at: versions[i].editedAt, fate, key: d.key, text: d.text.slice(0, 140) });
    }
  }
  return out;
}

if (import.meta.main) {
  const all: Change[] = [];
  for (const n of process.argv.slice(2).map(Number)) all.push(...changesIn(fetchIssue(n)));
  for (const c of all) console.log(`#${c.issue}  ${c.at}  ${c.fate.padEnd(8)}  ${c.key ? c.key + ": " : ""}${c.text}`);
  const by = (f: Fate) => all.filter((c) => c.fate === f).length;
  console.log(`reworded ${by("reworded")}, reversed ${by("reversed")}, vanished ${by("vanished")}`);
}
