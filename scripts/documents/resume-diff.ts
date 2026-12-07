// Before and after of a Resume (#157): every line the Draft changed, moved,
// added or removed against the current Base Resume, so the job seeker sees
// each edit and confirms it on the review page instead of trusting a summary.
//
// A line is a Summary, a Bullet, an Entry's title bar, an Education line or a
// Skills line. Lines pair by their place (a Skills label, a title bar), else
// by the Facts they cite, so a reworded Bullet still meets its old self.
import type { ResumeContent } from "../../resume/build";
import { esc } from "./page-parts";

interface Line { key?: string; text: string; facts: number[] }
interface Group { name: string; lines: Line[] }
export interface Change {
  group: string;
  kind: "changed" | "moved" | "added" | "removed";
  before?: { pos: number; text: string };
  after?: { pos: number; text: string };
}

function groupsOf(r: ResumeContent): Group[] {
  const groups: Group[] = [];
  for (const s of r.sections) {
    if (s.type === "summary") groups.push({ name: "Summary", lines: [{ key: "summary", ...s.claim }, ...(s.profileLine ? [{ key: "profile line", text: s.profileLine.text, facts: [] }] : [])] });
    else if (s.type === "experience" || s.type === "projects" || s.type === "leadership")
      for (const e of s.entries) groups.push({ name: e.org, lines: [{ key: "title bar", text: `${e.title} | ${e.dates}${e.about ? ` | ${e.about.text}` : ""}`, facts: [] }, ...e.bullets] });
    else if (s.type === "education")
      groups.push({ name: "Education", lines: [
        ...s.entries.map((e) => ({ key: e.school, text: `${e.school} | ${e.degreeField} | ${e.dates}`, facts: e.facts })),
        ...(["other", "sideNote", "scores"] as const).flatMap((k) => (s[k] ? [{ key: k, ...s[k]! }] : [])),
      ] });
    else if (s.type === "skills") groups.push({ name: "Skills", lines: s.groups.map((g) => ({ key: g.label, text: `${g.label}: ${g.items.join(", ")}`, facts: [] })) });
    else if (s.type === "certifications") groups.push({ name: "Certifications", lines: s.entries.map((c) => ({ key: c.name, text: `${c.name} | ${c.issuer} | ${c.dates}`, facts: c.facts })) });
  }
  return groups;
}

const overlap = (a: number[], b: number[]) => {
  const shared = a.filter((f) => b.includes(f)).length;
  return shared ? shared / new Set([...a, ...b]).size : 0;
};

// Pairs each after-line with the before-line it replaced: same key first, then
// the same text, then the most shared Facts.
function pair(before: Line[], after: Line[]): Map<number, number> {
  const pairs = new Map<number, number>(); // after index -> before index
  const taken = new Set<number>();
  const link = (score: (b: Line, a: Line) => number) => {
    const cands: [number, number, number][] = [];
    after.forEach((a, ai) => { if (!pairs.has(ai)) before.forEach((b, bi) => { if (!taken.has(bi)) { const s = score(b, a); if (s > 0) cands.push([s, ai, bi]); } }); });
    for (const [, ai, bi] of cands.sort((x, y) => y[0] - x[0])) if (!pairs.has(ai) && !taken.has(bi)) { pairs.set(ai, bi); taken.add(bi); }
  };
  link((b, a) => (b.key && b.key === a.key ? 1 : 0));
  link((b, a) => (b.text === a.text ? 1 : 0));
  link((b, a) => (b.key || a.key ? 0 : overlap(b.facts, a.facts)));
  return pairs;
}

export function resumeChanges(before: ResumeContent, after: ResumeContent): Change[] {
  const changes: Change[] = [];
  const old = new Map(groupsOf(before).map((g) => [g.name, g]));
  for (const g of groupsOf(after)) {
    const prev = old.get(g.name);
    old.delete(g.name);
    const was = prev?.lines ?? [];
    const pairs = pair(was, g.lines);
    // Bullet numbers, the title bar not counted, as the Resume reads.
    const pos = (lines: Line[], i: number) => (lines[0]?.key === "title bar" ? i : i + 1);
    // Moved means its order among the lines on both sides changed; a line
    // that only shifted up because one above it was cut has not moved.
    const kept = [...pairs.keys()].sort((x, y) => x - y);
    const keptBefore = [...pairs.values()].sort((x, y) => x - y);
    const reordered = (ai: number) => kept.indexOf(ai) !== keptBefore.indexOf(pairs.get(ai)!);
    g.lines.forEach((a, ai) => {
      const bi = pairs.get(ai);
      const now = { pos: pos(g.lines, ai), text: a.text };
      if (bi == null) return changes.push({ group: g.name, kind: "added", after: now });
      const then = { pos: pos(was, bi), text: was[bi].text };
      if (then.text !== now.text) changes.push({ group: g.name, kind: "changed", before: then, after: now });
      else if (reordered(ai)) changes.push({ group: g.name, kind: "moved", before: then, after: now });
    });
    const used = new Set(pairs.values());
    was.forEach((b, bi) => { if (!used.has(bi)) changes.push({ group: g.name, kind: "removed", before: { pos: pos(was, bi), text: b.text } }); });
  }
  for (const g of old.values()) g.lines.forEach((b, bi) => changes.push({ group: g.name, kind: "removed", before: { pos: g.lines[0]?.key === "title bar" ? bi : bi + 1, text: b.text } }));
  return changes;
}

// The two texts with the words only one side has marked: <del> on the before
// side, <ins> on the after side (a longest-common-subsequence of words).
export function wordDiff(a: string, b: string): { before: string; after: string } {
  const x = a.split(/(\s+)/), y = b.split(/(\s+)/);
  const L = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let before = "", after = "", i = 0, j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) { before += esc(x[i]); after += esc(y[j]); i++; j++; }
    else if (j < y.length && (i >= x.length || L[i][j + 1] >= L[i + 1][j])) { after += /^\s+$/.test(y[j]) ? y[j] : `<ins>${esc(y[j])}</ins>`; j++; }
    else { before += /^\s+$/.test(x[i]) ? x[i] : `<del>${esc(x[i])}</del>`; i++; }
  }
  return { before, after };
}
