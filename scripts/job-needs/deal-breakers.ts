// Deal-breaker gate on a Job posting, right after the still-open check and before the Fit check (#689).
// The rules and their strictness live in docs/agents/deal-breakers.md; this file runs them.
//
// Run:
//   bun scripts/job-needs/deal-breakers.ts <india|international> < posting.txt
// Prints one JSON line: {"verdict": "skip" | "flag" | "pass", "hits": [{"rule", "verdict", "line", "note"}]}
// skip: show the quoted line, skip only on the job seeker's ok. flag: one line in the Fit check.

export type Hit = { rule: "years" | "visa" | "pay"; verdict: "skip" | "flag"; line: string; note: string };
export type Result = { verdict: "skip" | "flag" | "pass"; hits: Hit[] };

const YEARS = /(\d+(?:\.\d+)?)\s*(?:(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(\+)?\s*(?:years?|yrs?)\b/gi;
const COMPANY_LINE = /\b(we have|we've|our|founded|since)\b/i;
const VISA =/(no|not|unable to|cannot|can't|without)\s+(visa\s+)?sponsor|sponsorship|right to work|authori[sz]ed to work|work authori[sz]ation|work permit/i;
const PAY = /(\d+(?:\.\d+)?)\s*(?:(?:-|–|to)\s*(\d+(?:\.\d+)?))?\s*(?:lpa|lakhs?|lacs?)\b/gi;

const PAY_FLOOR = { india: 12, international: 10 } as const;

function lines(text: string): string[] {
  return text.split(/\n|(?<=[.;])\s+/).map((l) => l.trim()).filter(Boolean);
}

function yearsHit(text: string): Hit | null {
  let best: { low: number; line: string } | null = null;
  for (const line of lines(text)) {
    if (COMPANY_LINE.test(line)) continue;
    for (const m of line.matchAll(YEARS)) {
      const after = line.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 40);
      if (!/experience|exp\b/i.test(after)) continue;
      const low = Number(m[1]);
      if (!best || low > best.low) best = { low, line };
    }
  }
  if (!best) return null;
  if (best.low >= 2) return { rule: "years", verdict: "skip", line: best.line, note: `asks ${best.low}+ years` };
  if (best.low >= 1) return { rule: "years", verdict: "flag", line: best.line, note: "range starts at 1 year" };
  return null;
}

function visaHit(text: string, market: string): Hit | null {
  if (market !== "international") return null;
  const line = lines(text).find((l) => VISA.test(l));
  const note = "ask about sponsorship at screening";
  return line
    ? { rule: "visa", verdict: "flag", line, note }
    : { rule: "visa", verdict: "flag", line: "(no visa or sponsorship line in the posting)", note };
}

function payHit(text: string, market: "india" | "international"): Hit | null {
  for (const line of lines(text)) {
    for (const m of line.matchAll(PAY)) {
      const top = Number(m[2] ?? m[1]);
      if (top < PAY_FLOOR[market]) {
        return { rule: "pay", verdict: "flag", line, note: `stated top ${top} LPA is under ${PAY_FLOOR[market]} LPA` };
      }
    }
  }
  return null;
}

export function check(text: string, market: "india" | "international"): Result {
  const hits = [yearsHit(text), visaHit(text, market), payHit(text, market)].filter((h): h is Hit => h !== null);
  const verdict = hits.some((h) => h.verdict === "skip") ? "skip" : hits.length ? "flag" : "pass";
  return { verdict, hits };
}

if (import.meta.main) {
  const market = process.argv[2];
  if (market !== "india" && market !== "international") {
    console.error("usage: bun scripts/job-needs/deal-breakers.ts <india|international> < posting.txt");
    process.exit(2);
  }
  console.log(JSON.stringify(check(await Bun.stdin.text(), market)));
}
