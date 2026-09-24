// Report-only check of a finished Resume against the confirmed Facts it
// cites (spec decision 17). It never blocks: it lists what to look at, and
// the agent fixes the Resume or accepts the finding. The rules are
// resume-curation.md's Reference section. Reads builder_* views only.
import type { Database } from "bun:sqlite";
import type { Claim } from "./build";

export type Check =
  | "uncited"
  | "unconfirmed-fact"
  | "unmatched-number"
  | "missing-hedge"
  | "missing-recalled"
  | "claim-limit-pattern"
  | "claim-limit-prose"
  | "link-not-linkable"
  | "skill-not-linked"
  | "page-count";

export interface Finding {
  check: Check;
  where: string;
  message: string;
}

export interface CitedClaim extends Claim {
  where: string; // e.g. "experience: Elocity Technologies, bullet 2"
  link?: string;
}

export interface TextNumber {
  value: number;
  raw: string;
  index: number;
  end: number;
}

// A number standing on its own: not inside a word (B2B, 3D, 12th), with
// thousands commas, decimals, and a lakh/crore/k multiplier.
const NUM = /(?<![\w.,])(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?(?:\s*(lakh|crore)\b|(k)\b)?(?!\.?\w)/gi;

export function numbersIn(text: string): TextNumber[] {
  return [...text.matchAll(NUM)].map((m) => {
    let value = Number((m[1] + (m[2] ?? "")).replaceAll(",", ""));
    const mult = (m[3] ?? m[4] ?? "").toLowerCase();
    if (mult === "lakh") value *= 1e5;
    else if (mult === "crore") value *= 1e7;
    else if (mult === "k") value *= 1e3;
    return { value, raw: m[0], index: m.index!, end: m.index! + m[0].length };
  });
}

const same = (a: number, b: number) => Math.abs(a - b) < 1e-6;

const HEDGE_BEFORE: Record<string, RegExp> = {
  approx: /(?:\babout|\broughly|\baround|\bnearly|\bapproximately|\bapprox\.?|~)\s*[₹$]?\s*$/i,
  at_least: /(?:\bat least|\bmore than|\bover)\s*[₹$]?\s*$/i,
  at_most: /(?:\bup to|\bat most|\bunder|\bless than)\s*[₹$]?\s*$/i,
};
const HEDGE_NEEDED: Record<string, string> = {
  approx: "about / roughly / around / nearly / ~ before it",
  at_least: '"+" after it or "at least" before it',
  at_most: '"up to" or "at most" before it',
};

function hedged(text: string, n: TextNumber, precision: string): boolean {
  if (!(precision in HEDGE_BEFORE)) return true; // exact
  const before = text.slice(Math.max(0, n.index - 20), n.index);
  if (precision === "at_least" && text.slice(n.end).startsWith("+")) return true;
  return HEDGE_BEFORE[precision].test(before);
}

// A percentage its Facts support as a Derived figure: the floor of one of
// their numbers over another, never rounded up.
function derivedShare(text: string, n: TextNumber, values: number[]): boolean {
  if (!text.slice(n.end).startsWith("%")) return false;
  return values.some((a) => values.some((b) => b > 0 && a < b && Math.floor((a / b) * 100) === n.value));
}

type FactNumber = { fact_id: number; value: number | null; precision: string; basis: string | null };

export function verifyClaims(db: Database, claims: CitedClaim[]): Finding[] {
  const findings: Finding[] = [];
  for (const c of claims) {
    const add = (check: Check, message: string) => findings.push({ check, where: c.where, message });
    if (!c.facts.length) {
      add("uncited", `"${c.text}" cites no Fact`);
      continue;
    }
    const ph = c.facts.map(() => "?").join(",");
    const facts = db.query(`SELECT id, statement FROM builder_fact WHERE id IN (${ph})`).all(...c.facts) as { id: number; statement: string }[];
    for (const id of c.facts) if (!facts.some((f) => f.id === id)) add("unconfirmed-fact", `Fact ${id} is not a confirmed Fact`);

    const numbers = db.query(`SELECT fact_id, value, precision, basis FROM builder_fact_number WHERE fact_id IN (${ph})`).all(...c.facts) as FactNumber[];
    const values = numbers.flatMap((x) => (x.value == null ? [] : [x.value]));
    const stated = facts.flatMap((f) => numbersIn(f.statement).map((n) => n.value));
    for (const n of numbersIn(c.text)) {
      const matches = numbers.filter((x) => x.value != null && same(x.value, n.value));
      if (!matches.length) {
        if (!stated.some((v) => same(v, n.value)) && !derivedShare(c.text, n, values)) {
          add("unmatched-number", `"${n.raw}" matches no number in Facts ${c.facts.join(", ")}; if it is a Derived figure, check its inputs support it`);
        }
        continue;
      }
      if (!matches.some((x) => hedged(c.text, n, x.precision))) {
        add("missing-hedge", `"${n.raw}" is ${matches[0].precision} in Fact ${matches[0].fact_id}: needs ${HEDGE_NEEDED[matches[0].precision]}`);
      }
      if (matches.every((x) => x.basis === "recalled") && !/\brecalled\b|\bfrom memory\b/i.test(c.text)) {
        add("missing-recalled", `"${n.raw}" is recalled in Fact ${matches[0].fact_id}: say so (recalled / from memory)`);
      }
    }
  }
  return findings;
}
