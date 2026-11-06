// Which Resume lines the review asks the job seeker about (#808, step 2 "Is
// this you?"), and the check that the review plan asks every one of them.
//
// A line is risky when it would hurt if wrong: it holds a number, an ownership
// word (led, owned, built, ran, managed, headed, founded) or a team size. The
// picker is code, not judgement, so every review asks the same kind of line.
//
// The review plan is the file Claude writes beside the Drafts before the
// review opens (review-plan.json): the role it aimed for (step 1's yardstick,
// written down first), one first-person sentence per risky line, and at most
// one planted line, a made-up line that is not on the Resume, mixed in to
// score the job seeker's catch rate (airport threat image projection).
import { claimsOf, numbersIn, type CitedClaim } from "../../resume/verify";
import type { ResumeContent } from "../../resume/build";

const RISKY_WORDS = /\b(led|owned|owns|built|builds|ran|runs|managed|manages|headed|founded|co-founded)\b|\bteam of\b|\b\w+-person\b|\b\d+ (?:other )?(?:people|interns?|reps?|engineers?)\b/i;

export function isRisky(text: string): boolean {
  return numbersIn(text).length > 0 || RISKY_WORDS.test(text);
}

// Every risky claim on the Resume, in reading order.
export function riskyClaims(content: ResumeContent): CitedClaim[] {
  return claimsOf(content).filter((c) => isRisky(c.text));
}

export interface PlanLine {
  id: string; // stable per review, e.g. "l1"; the planted line has one too
  where: string; // verify's where, e.g. "experience: Elocity Technologies, bullet 1"
  line: string; // the Resume's text, exactly
  sentence: string; // the same claim as the job seeker would say it out loud
}
export interface ReviewPlan {
  aim: { role: string; remember: string; writtenAt: string }; // written before the page opens
  lines: PlanLine[];
  // A line that is not on the Resume. `truth` says what is wrong with it, told after step 2.
  planted?: PlanLine & { truth: string; facts?: number[] }; // facts: the real Facts it distorts, so its source quote shows the truth
  // verify findings Claude accepted, each with why; any other finding keeps Send shut.
  accepted?: { check: string; where: string; why: string }[];
}

const sameNumbers = (a: string, b: string) =>
  JSON.stringify(numbersIn(a).map((n) => n.value).sort((x, y) => x - y)) === JSON.stringify(numbersIn(b).map((n) => n.value).sort((x, y) => x - y));

// The coverage check: what is wrong with the plan for these Drafts, or nothing.
// Every risky line of every Draft is asked; every asked line is on a Draft,
// word for word; a sentence carries the same numbers as its line, so a "not
// quite" is about the Resume and not about the rewording; the planted line is
// on neither Draft.
export function coverage(drafts: ResumeContent[], plan: ReviewPlan): string[] {
  const problems: string[] = [];
  if (!plan.aim?.role?.trim() || !plan.aim?.remember?.trim() || !plan.aim?.writtenAt) problems.push("the aim (role, what to remember, when written) is missing");
  const all = drafts.flatMap(claimsOf);
  const asked = new Set(plan.lines.map((l) => l.line));
  for (const c of drafts.flatMap(riskyClaims)) if (!asked.has(c.text)) problems.push(`not asked: ${c.where}: "${c.text}"`);
  const ids = new Set<string>();
  for (const l of [...plan.lines, ...(plan.planted ? [plan.planted] : [])]) {
    if (ids.has(l.id)) problems.push(`two lines share the id ${l.id}`);
    ids.add(l.id);
  }
  for (const l of plan.lines) {
    if (!all.some((c) => c.text === l.line)) problems.push(`${l.id} is not on either Draft: "${l.line}"`);
    if (!sameNumbers(l.sentence, l.line)) problems.push(`${l.id}'s sentence has other numbers than its line`);
  }
  if (plan.planted && all.some((c) => c.text === plan.planted!.line)) problems.push("the planted line is on a Draft");
  return problems;
}
