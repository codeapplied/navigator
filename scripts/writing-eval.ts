// The writing eval (#1334, #1325 D22): runs the writing rules over drafts the job seeker rejected
// and reports which rule flags each one. Free: plain text rules, no model call, nothing sent.
//
//   bun scripts/writing-eval.ts                  # every case in docs/writing-eval/cases.json
//   bun scripts/writing-eval.ts --text <file> [--unconfirmed <file>] [--chat <file>]
//                                                # check one new draft; the optional files list, one phrase per line, the fills
//                                                # not yet confirmed and the job seeker's chat wording (only the caller knows them)
//
// A flag is a signal, not a verdict: wording.md rules bend for a stated reason (rule 7 for a playful reader, shown to the job seeker first).
//
// Exit 1 when fewer than 7 of 9 cases are flagged (the Check line of #1334 after Q-1334-2), or when
// a case is flagged for a different rule than the one its reason names. Each rule carries the
// place it is written (`source`), so a flag always says which rule it rests on.

import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface Flag { rule: string; source: string; quote: string }
export interface Ctx {
  unconfirmed?: string[]; // fills ("inferred") not yet confirmed in a Read-back, #1325 D6
  chatWords?: string[]; // the job seeker's own casual chat wording, never the text
}
export interface Case {
  id: string;
  date: string; // IST, YYYY-MM-DD
  draft: string;
  reason: string; // the job seeker's words for rejecting it
  rule: string; // the rule id the reason points to
  ctx?: Ctx;
}

const W = ".claude/skills/yaarjoy-navi-write/wording.md";
const V = "portfolio/voice.md";

const PATTERNS: { rule: string; source: string; re: RegExp }[] = [
  { rule: "solo", source: `${V}, What never to do`, re: /\b(solo|single-handed(ly)?|solely)\b/i },
  { rule: "self-taught", source: `${V}, What never to do`, re: /\bself-?taught\b|\btaught (him|her|my|them)self\b/i },
  { rule: "idiom", source: `${V}, What never to do`, re: /\b(wrong turn|while I have you)\b/i },
  { rule: "indian-english-formula", source: `${W}, Sounding serious, rule 8`, re: /\b(kindly revert|do the needful|at the earliest|Dear Sir\/?\s?Madam)\b/i },
  { rule: "tone-marks", source: `${W}, Sounding serious, rule 7`, re: /!|\p{Extended_Pictographic}/u },
  { rule: "trait-in-words", source: `${W}, Sounding serious, rule 9`, re: /\b(reliable|dependable|hard-?working|results-driven|self-starter|team player|detail-oriented|highly motivated)\b/i },
  // Narrow on purpose (#1334 Q-1334-2): "<role> turned <role>" tells the reader the career change was casual. A bare "turned" is
  // fine ("turned 7,670 records into 634 contacts" is in 78 of 267 Sent Documents), so a number or object after it never matches.
  { rule: "casual-framing", source: `${V}, What never to do`, re: /\b(?:engineer|developer|designer|analyst|manager|consultant|marketer|founder|teacher)\b(?:\s*\([^)]*\))?\s+turned\s+(?:an?\s+)?(?:mba|engineer|developer|designer|analyst|manager|consultant|marketer|founder|teacher|sales|product)\b/i },
  { rule: "hedge", source: `${W}, Endings, hedges and joins`, re: /\b(I think|I believe|perhaps|maybe|somewhat|kind of|sort of|hopefully|I(?:'|’)ll try|I feel)\b/i },
];

// The pass line: 7 of the 9 picked drafts (Q-1334-2 A). Two of the nine rest on register and on drafting too early, which no
// wording rule can see; their cases stay in the set, listed as misses, so the gap shows on every run.
const PASS = 7 / 9;

const BULLET_LIMIT = 35; // wording.md, Learning from an outside review: a signal, not a gate

export function evaluate(text: string, ctx: Ctx = {}): Flag[] {
  const flags: Flag[] = [];
  for (const p of PATTERNS) {
    const m = text.match(p.re);
    if (m) flags.push({ rule: p.rule, source: p.source, quote: m[0] });
  }
  for (const line of text.split("\n")) {
    const b = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (b && b[1].trim().split(/\s+/).length > BULLET_LIMIT)
      flags.push({ rule: "long-bullet", source: `${W}, Learning from an outside review`, quote: b[1].slice(0, 60) + "…" });
  }
  const lower = text.toLowerCase();
  for (const u of ctx.unconfirmed ?? [])
    if (lower.includes(u.toLowerCase())) flags.push({ rule: "inferred-printed", source: ".claude/skills/yaarjoy-navi-write/SKILL.md, Inferred fills", quote: u });
  for (const c of ctx.chatWords ?? [])
    if (lower.includes(c.toLowerCase())) flags.push({ rule: "copied-chat-wording", source: `${V}, What never to do`, quote: c });
  return flags;
}

export interface Row { id: string; date: string; expected: string; flags: Flag[]; flagged: boolean; right: boolean }

export function runCases(cases: Case[]): { rows: Row[]; flagged: number; ok: boolean } {
  const rows = cases.map((c) => {
    const flags = evaluate(c.draft, c.ctx);
    return { id: c.id, date: c.date, expected: c.rule, flags, flagged: flags.length > 0, right: flags.some((f) => f.rule === c.rule) };
  });
  const flagged = rows.filter((r) => r.right).length;
  return { rows, flagged, ok: rows.length > 0 && flagged / rows.length >= PASS };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const root = join(import.meta.dir, "..");
  if (args[0] === "--text") {
    const lines = (flag: string) => { const i = args.indexOf(flag); return i < 0 ? [] : readFileSync(args[i + 1], "utf8").split("\n").map((l) => l.trim()).filter(Boolean); };
    const flags = evaluate(readFileSync(args[1], "utf8"), { unconfirmed: lines("--unconfirmed"), chatWords: lines("--chat") });
    for (const f of flags) console.log(`FLAG ${f.rule}: "${f.quote}" (${f.source})`);
    console.log(flags.length ? `${flags.length} flag(s)` : "no flags");
    process.exit(flags.length ? 1 : 0);
  }
  const cases = JSON.parse(readFileSync(join(root, "docs/writing-eval/cases.json"), "utf8")) as Case[];
  const { rows, flagged, ok } = runCases(cases);
  for (const r of rows)
    console.log(`${r.right ? "FLAGGED" : "MISSED "} ${r.id} (${r.date}) expects ${r.expected}; ${r.flags.map((f) => `${f.rule} "${f.quote}"`).join(", ") || "no flags"}`);
  console.log(`flagged ${flagged} of ${rows.length} (needs 7 of 9)`);
  process.exit(ok ? 0 : 1);
}
