// The fit playbook (issue #32, closing the loop from wayfinder issue #19):
// turns a Sent Document's outcome into feedback for future ones, without ever
// computing a rate or a percentage. docs/fit-playbook.md is the actual
// record -- Observations (every trigger, logged raw, always) and Learned
// (only ever written on the user's explicit confirmation). This module is
// the mechanical half: formatting and appending an Observation, and
// enforcing the two hard gates a candidate pattern must clear before
// anything is written to Learned. Which Application evidences which side of
// a claim is the agent's own judgement call, made before any of these
// functions run -- nothing here counts that for it.
import { readFileSync, writeFileSync } from "node:fs";

const SHORTLIST_STATUSES = new Set(["screening", "interview"]);
// withdrawn is deliberately absent -- issue #26: "withdrawn is excluded".
const CLOSING_STATUSES = new Set(["rejected", "offer", "no_response"]);

export interface ObservationInput {
  createdAt: string; // UTC ISO, from the system clock at write time
  applicationId: number;
  company: string;
  role: string;
  status: string; // applications.status at the moment of this trigger
  kind: "shortlisted" | "closing";
  documentIds?: number[]; // the sent_document rows that went with this Application
  note: string; // the agent's own read of what happened -- free text
}

// Inserts one line into docs/fit-playbook.md's "## Observations" section,
// just before the next "## " heading (or end of file). Replaces a lone
// "(none yet)" placeholder line on first use.
function appendToSection(filePath: string, heading: string, line: string): void {
  const content = readFileSync(filePath, "utf8");
  const headingLine = `## ${heading}`;
  const headingIdx = content.indexOf(headingLine);
  if (headingIdx === -1) throw new Error(`fit-playbook: no "${headingLine}" section in ${filePath}`);

  const afterHeading = headingIdx + headingLine.length;
  const nextHeadingIdx = content.indexOf("\n## ", afterHeading);
  const sectionEnd = nextHeadingIdx === -1 ? content.length : nextHeadingIdx;

  const section = content.slice(afterHeading, sectionEnd).replace(/\n\(none yet\)\n/, "\n");
  const updatedSection = section.replace(/\s*$/, "") + `\n${line}\n`;
  writeFileSync(filePath, content.slice(0, afterHeading) + updatedSection + content.slice(sectionEnd));
}

// Logs one raw trigger. Throws rather than silently logging something the
// spec says shouldn't happen: a 'shortlisted' kind with a status other than
// screening/interview, a 'closing' kind with a status other than
// rejected/offer/no_response (withdrawn included -- it's excluded, not
// silently downgraded to a closing observation).
export function logObservation(filePath: string, o: ObservationInput): void {
  if (o.kind === "shortlisted" && !SHORTLIST_STATUSES.has(o.status)) {
    throw new Error(`fit-playbook.logObservation: kind "shortlisted" expects status screening/interview, got "${o.status}"`);
  }
  if (o.kind === "closing" && !CLOSING_STATUSES.has(o.status)) {
    throw new Error(
      `fit-playbook.logObservation: kind "closing" expects status rejected/offer/no_response (withdrawn is excluded), got "${o.status}"`
    );
  }

  const docRef = o.documentIds?.length ? ` · sent_document ${o.documentIds.map((id) => `#${id}`).join(", ")}` : "";
  const kindLabel = o.kind === "shortlisted" ? "positive" : "closing";
  const line = `- **${o.createdAt}** — Application #${o.applicationId} (${o.company} — ${o.role}) reached \`${o.status}\` (${kindLabel})${docRef}. ${o.note}`;
  appendToSection(filePath, "Observations", line);
}

export interface CandidatePatternNoticedInput {
  name: string;
  axis: string; // the one comparison this claim is about
  loggedAt: string; // UTC ISO, when first noticed -- never backdated
  note: string;
}

// Logs a candidate pattern's first-noticed moment as an Observation -- the
// timestamp canPromote() later checks every piece of evidence against.
export function logCandidatePatternNoticed(filePath: string, p: CandidatePatternNoticedInput): void {
  const line = `- **${p.loggedAt}** — Candidate pattern noticed: **${p.name}** (axis: ${p.axis}). ${p.note}`;
  appendToSection(filePath, "Observations", line);
}

export interface EvidenceApplication {
  applicationId: number;
  side: "for" | "against";
  status: string; // the Application's status this evidence was drawn from
  resolvedAt: string | null; // when it landed on this side; null if still open (e.g. a bare shortlist)
}

export interface CandidatePattern {
  name: string;
  axis: string;
  loggedAt: string;
  evidence: EvidenceApplication[];
}

export interface PromotionEligibility {
  eligible: boolean;
  qualifyingSide: "for" | "against" | null;
  reasons: string[];
}

// The two mechanical gates issue #26 sets on top of the agent's own
// judgement: at least 3 Applications on the same side, not all of them
// no_response (issue #26: "no_response ... never alone counts toward a
// pattern"), and at least one resolving strictly after the pattern's own
// loggedAt -- guarding against a pattern noticed only after already seeing
// the outcomes that "confirm" it (the post-hoc comparison problem issue #19's
// research backs this against). Never computes a rate; only counts and
// compares timestamps.
export function canPromote(pattern: CandidatePattern): PromotionEligibility {
  const reasons: string[] = [];
  const qualifyingSides: ("for" | "against")[] = [];

  for (const side of ["for", "against"] as const) {
    const entries = pattern.evidence.filter((e) => e.side === side);
    if (entries.length < 3) continue;

    if (entries.every((e) => e.status === "no_response")) {
      reasons.push(`${side}: ${entries.length} Application(s), but all are no_response -- a weaker negative that never alone counts`);
      continue;
    }

    if (!entries.some((e) => e.resolvedAt !== null && e.resolvedAt > pattern.loggedAt)) {
      reasons.push(`${side}: ${entries.length} Application(s), but none resolved after the pattern was first logged (${pattern.loggedAt})`);
      continue;
    }

    qualifyingSides.push(side);
  }

  // Both sides independently clearing the gate means genuinely contradictory
  // evidence -- refuse to silently pick one rather than let whichever side
  // was checked last win by iteration order.
  if (qualifyingSides.length > 1) {
    return { eligible: false, qualifyingSide: null, reasons: [`both ${qualifyingSides.join(" and ")} independently meet the gate -- contradictory evidence, not promotable`] };
  }
  if (!qualifyingSides.length && !reasons.length) reasons.push("fewer than 3 Applications on either side");
  return { eligible: qualifyingSides.length === 1, qualifyingSide: qualifyingSides[0] ?? null, reasons };
}

export interface PromoteOptions {
  promotedAt: string;
  userConfirmed: boolean;
}

// Writes to Learned only when both canPromote() and the user's explicit
// confirmation hold -- issue #26: "the user confirms before anything is
// written." Refuses (throws) otherwise; never writes speculatively.
export function promoteToLearned(filePath: string, pattern: CandidatePattern, opts: PromoteOptions): void {
  const eligibility = canPromote(pattern);
  if (!eligibility.eligible) {
    throw new Error(`fit-playbook.promoteToLearned: not eligible -- ${eligibility.reasons.join("; ")}`);
  }
  if (!opts.userConfirmed) {
    throw new Error("fit-playbook.promoteToLearned: refusing to write to Learned without the user's explicit confirmation");
  }

  const sideEvidence = pattern.evidence.filter((e) => e.side === eligibility.qualifyingSide);
  const ids = sideEvidence.map((e) => `#${e.applicationId}`).join(", ");
  const line = `- **${opts.promotedAt}** — **${pattern.name}** (axis: ${pattern.axis}), first noticed ${pattern.loggedAt}. Evidence: ${sideEvidence.length} Application(s) landing \`${eligibility.qualifyingSide}\` (${ids}), at least one resolving after the pattern was logged. Confirmed by the user.`;
  appendToSection(filePath, "Learned", line);
}

// The confirmed patterns /yaarjoy-navi-write reads before choosing a Framing (spec
// decision 18). Observations and candidate patterns are not returned: only
// Learned steers anything.
export function learnedEntries(filePath: string): string[] {
  const content = readFileSync(filePath, "utf8");
  const start = content.indexOf("## Learned");
  if (start === -1) throw new Error(`fit-playbook: no "## Learned" section in ${filePath}`);
  const next = content.indexOf("\n## ", start + 1);
  return content
    .slice(start, next === -1 ? content.length : next)
    .split("\n")
    .filter((l) => l.startsWith("- "));
}
