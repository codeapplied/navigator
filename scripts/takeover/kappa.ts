// Cohen's kappa between two labellers (#855, Done when box 2): how far they agree beyond what chance would give.
// Each file holds one JSON object per line, {"id": ..., "label": ...}; only ids both labelled are compared.
//
//   bun scripts/takeover/kappa.ts <labels A> <labels B>     prints the counts per label, agreement and kappa
//
// Tests: bun test scripts/takeover/kappa.test.ts

import { readFileSync } from "node:fs";

export function kappa(a: string[], b: string[]): { agree: number; kappa: number } {
  if (a.length !== b.length || !a.length) throw new Error("two lists of the same, non-zero length");
  const n = a.length;
  const agree = a.filter((x, i) => x === b[i]).length / n;
  const labels = [...new Set([...a, ...b])];
  const share = (xs: string[], l: string) => xs.filter((x) => x === l).length / n;
  const chance = labels.reduce((s, l) => s + share(a, l) * share(b, l), 0);
  return { agree, kappa: chance === 1 ? 1 : (agree - chance) / (1 - chance) };
}

export const readLabels = (file: string): Map<string, string> =>
  new Map(readFileSync(file, "utf8").trim().split("\n").filter(Boolean).map((l) => { const j = JSON.parse(l); return [j.id, j.label]; }));

if (import.meta.main) {
  const [fa, fb] = process.argv.slice(2);
  const A = readLabels(fa), B = readLabels(fb);
  const ids = [...A.keys()].filter((id) => B.has(id)).sort();
  const a = ids.map((id) => A.get(id)!), b = ids.map((id) => B.get(id)!);
  const { agree, kappa: k } = kappa(a, b);
  console.log(`items both labelled: ${ids.length} (A only ${A.size - ids.length}, B only ${B.size - ids.length})`);
  for (const l of [...new Set([...a, ...b])].sort()) console.log(`  ${l}: A ${a.filter((x) => x === l).length}, B ${b.filter((x) => x === l).length}`);
  console.log(`agreement ${(agree * 100).toFixed(1)}%, Cohen's kappa ${k.toFixed(2)}`);
}
