// Tests for the fit playbook's mechanical half (issue #32): logObservation()
// formats and appends every trigger; canPromote()/promoteToLearned() enforce
// the two hard gates (3+ Applications on one side with at least one
// post-hoc resolution, and explicit user confirmation) before anything
// reaches the Learned section. "Same side" classification and "which axis"
// are the agent's own judgement, given here as plain fixture data, per the
// spec's own testing note -- these tests check the gate, not the judgement.
import { test, expect, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { logObservation, learnedEntries, logCandidatePatternNoticed, canPromote, promoteToLearned, type CandidatePattern } from "./playbook";

const SEED = `# Fit playbook

## Observations

(none yet)

## Learned

(none yet)
`;

let dir: string;
let filePath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "fit-playbook-test-"));
  filePath = join(dir, "fit-playbook.md");
  writeFileSync(filePath, SEED);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

// ---------------- logObservation() ----------------

test("logObservation() appends a positive observation and clears the placeholder", () => {
  logObservation(filePath, {
    createdAt: "2026-09-22T10:00:00Z",
    applicationId: 5,
    company: "Acme Corp",
    role: "Senior PM",
    status: "screening",
    kind: "shortlisted",
    documentIds: [3, 5],
    note: "Led with the tender-tracking bullet.",
  });

  const content = readFileSync(filePath, "utf8");
  expect(content).toContain("Application #5 (Acme Corp — Senior PM) reached `screening` (positive) · sent_document #3, #5. Led with the tender-tracking bullet.");
  expect(content).not.toContain("(none yet)\n\n## Learned"); // the Observations placeholder is gone; Learned's stays
  expect(content).toContain("## Learned\n\n(none yet)");
});

test("logObservation() appends a closing observation without a document reference when none is given", () => {
  logObservation(filePath, {
    createdAt: "2026-09-23T09:00:00Z",
    applicationId: 6,
    company: "Beta Inc",
    role: "Analyst",
    status: "rejected",
    kind: "closing",
    note: "No response to the derived-figure bullet either way.",
  });

  const content = readFileSync(filePath, "utf8");
  expect(content).toContain("Application #6 (Beta Inc — Analyst) reached `rejected` (closing). No response");
  expect(content).not.toContain("sent_document #");
});

test("logObservation() throws for a closing observation with status withdrawn", () => {
  expect(() =>
    logObservation(filePath, {
      createdAt: "2026-09-23T09:00:00Z",
      applicationId: 7,
      company: "Gamma LLC",
      role: "Coordinator",
      status: "withdrawn",
      kind: "closing",
      note: "n/a",
    })
  ).toThrow(/withdrawn is excluded/);
  expect(readFileSync(filePath, "utf8")).toBe(SEED);
});

test("logObservation() throws for a shortlisted kind carrying a non-shortlist status", () => {
  expect(() =>
    logObservation(filePath, {
      createdAt: "2026-09-23T09:00:00Z",
      applicationId: 8,
      company: "Delta",
      role: "Ops",
      status: "rejected",
      kind: "shortlisted",
      note: "n/a",
    })
  ).toThrow(/screening\/interview/);
});

test("logCandidatePatternNoticed() appends a distinctly-tagged entry to Observations", () => {
  logCandidatePatternNoticed(filePath, {
    name: "leading with a quantified ownership bullet",
    axis: "first bullet's verb + number",
    loggedAt: "2026-09-24T08:00:00Z",
    note: "Both screenings so far led with a number in the first bullet.",
  });
  expect(readFileSync(filePath, "utf8")).toContain(
    "Candidate pattern noticed: **leading with a quantified ownership bullet** (axis: first bullet's verb + number)."
  );
});

// ---------------- canPromote(): the promotion gate ----------------

function pattern(overrides: Partial<CandidatePattern> = {}): CandidatePattern {
  return {
    name: "leading with a quantified ownership bullet",
    axis: "first bullet's verb + number",
    loggedAt: "2026-01-01T00:00:00Z",
    evidence: [],
    ...overrides,
  };
}

test("canPromote() is ineligible with fewer than 3 Applications on either side", () => {
  const p = pattern({
    evidence: [
      { applicationId: 1, side: "for", status: "interview", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 2, side: "for", status: "interview", resolvedAt: "2026-03-01T00:00:00Z" },
    ],
  });
  const result = canPromote(p);
  expect(result.eligible).toBe(false);
  expect(result.qualifyingSide).toBeNull();
  expect(result.reasons.join(" ")).toMatch(/fewer than 3/);
});

test("canPromote() is ineligible when 3+ land on a side but none resolved after the pattern was logged", () => {
  const p = pattern({
    loggedAt: "2026-06-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "for", status: "interview", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 2, side: "for", status: "interview", resolvedAt: "2026-03-01T00:00:00Z" },
      { applicationId: 3, side: "for", status: "offer", resolvedAt: "2026-04-01T00:00:00Z" },
    ],
  });
  const result = canPromote(p);
  expect(result.eligible).toBe(false);
  expect(result.reasons.join(" ")).toMatch(/none resolved after the pattern was first logged/);
});

test("canPromote() is ineligible when a side's 3+ Applications are all no_response", () => {
  const p = pattern({
    loggedAt: "2026-01-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "against", status: "no_response", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 2, side: "against", status: "no_response", resolvedAt: "2026-03-01T00:00:00Z" },
      { applicationId: 3, side: "against", status: "no_response", resolvedAt: "2026-04-01T00:00:00Z" },
    ],
  });
  const result = canPromote(p);
  expect(result.eligible).toBe(false);
  expect(result.reasons.join(" ")).toMatch(/all are no_response/);
});

test("canPromote() is eligible with 3+ on one side, not all no_response, and one resolving after loggedAt", () => {
  const p = pattern({
    loggedAt: "2026-01-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "against", status: "no_response", resolvedAt: "2025-12-01T00:00:00Z" },
      { applicationId: 2, side: "against", status: "no_response", resolvedAt: "2025-12-15T00:00:00Z" },
      { applicationId: 3, side: "against", status: "rejected", resolvedAt: "2026-02-01T00:00:00Z" },
    ],
  });
  const result = canPromote(p);
  expect(result.eligible).toBe(true);
  expect(result.qualifyingSide).toBe("against");
});

test("canPromote() only counts a side's own evidence -- 2 for + 2 against isn't 4 of anything", () => {
  const p = pattern({
    loggedAt: "2026-01-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "for", status: "interview", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 2, side: "for", status: "offer", resolvedAt: "2026-03-01T00:00:00Z" },
      { applicationId: 3, side: "against", status: "rejected", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 4, side: "against", status: "rejected", resolvedAt: "2026-03-01T00:00:00Z" },
    ],
  });
  expect(canPromote(p).eligible).toBe(false);
});

test("canPromote() refuses to pick a side when both 'for' and 'against' independently clear the gate", () => {
  const p = pattern({
    loggedAt: "2026-01-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "for", status: "interview", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 2, side: "for", status: "offer", resolvedAt: "2026-03-01T00:00:00Z" },
      { applicationId: 3, side: "for", status: "interview", resolvedAt: "2026-04-01T00:00:00Z" },
      { applicationId: 4, side: "against", status: "rejected", resolvedAt: "2026-02-15T00:00:00Z" },
      { applicationId: 5, side: "against", status: "rejected", resolvedAt: "2026-03-15T00:00:00Z" },
      { applicationId: 6, side: "against", status: "rejected", resolvedAt: "2026-04-15T00:00:00Z" },
    ],
  });
  const result = canPromote(p);
  expect(result.eligible).toBe(false);
  expect(result.qualifyingSide).toBeNull();
  expect(result.reasons.join(" ")).toMatch(/contradictory evidence/);
});

// ---------------- data invariant: no retroactive pattern-noticing ----------------

test("data invariant: a pattern is never eligible on evidence that all resolved before it was logged, even at N=3", () => {
  // The exact retroactive-noticing shape the promotion gate exists to catch:
  // 3 Applications already resolved, and only then does the agent "notice"
  // the pattern and log it -- every resolvedAt precedes loggedAt.
  const p = pattern({
    loggedAt: "2026-05-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "for", status: "offer", resolvedAt: "2026-01-01T00:00:00Z" },
      { applicationId: 2, side: "for", status: "interview", resolvedAt: "2026-02-01T00:00:00Z" },
      { applicationId: 3, side: "for", status: "offer", resolvedAt: "2026-03-01T00:00:00Z" },
    ],
  });
  expect(p.evidence.every((e) => e.resolvedAt! < p.loggedAt)).toBe(true); // sanity-check the fixture itself
  expect(canPromote(p).eligible).toBe(false);
});

// ---------------- promoteToLearned() ----------------

const ELIGIBLE_PATTERN: CandidatePattern = {
  name: "leading with a quantified ownership bullet",
  axis: "first bullet's verb + number",
  loggedAt: "2026-01-01T00:00:00Z",
  evidence: [
    { applicationId: 1, side: "for", status: "interview", resolvedAt: "2026-02-01T00:00:00Z" },
    { applicationId: 2, side: "for", status: "offer", resolvedAt: "2026-03-01T00:00:00Z" },
    { applicationId: 3, side: "for", status: "interview", resolvedAt: "2026-04-01T00:00:00Z" },
  ],
};

test("promoteToLearned() refuses (and writes nothing) when the pattern isn't eligible, even with confirmation", () => {
  const ineligible: CandidatePattern = { ...ELIGIBLE_PATTERN, evidence: ELIGIBLE_PATTERN.evidence.slice(0, 2) };
  expect(() => promoteToLearned(filePath, ineligible, { promotedAt: "2026-05-01T00:00:00Z", userConfirmed: true })).toThrow(/not eligible/);
  expect(readFileSync(filePath, "utf8")).toBe(SEED);
});

test("promoteToLearned() refuses (and writes nothing) when eligible but not confirmed", () => {
  expect(() => promoteToLearned(filePath, ELIGIBLE_PATTERN, { promotedAt: "2026-05-01T00:00:00Z", userConfirmed: false })).toThrow(
    /explicit confirmation/
  );
  expect(readFileSync(filePath, "utf8")).toBe(SEED);
});

test("promoteToLearned() writes to Learned only when both eligible and confirmed", () => {
  promoteToLearned(filePath, ELIGIBLE_PATTERN, { promotedAt: "2026-05-01T00:00:00Z", userConfirmed: true });
  const content = readFileSync(filePath, "utf8");
  expect(content).toContain("**leading with a quantified ownership bullet** (axis: first bullet's verb + number), first noticed 2026-01-01T00:00:00Z");
  expect(content).toContain("landing `for` (#1, #2, #3)");
  expect(content).toContain("Confirmed by the user.");
  // Observations is untouched by a promotion -- it's a Learned-only write.
  expect(content).toContain("## Observations\n\n(none yet)");
});

test("learnedEntries() reads the Learned section's entries, and none while it is empty", () => {
  expect(learnedEntries(filePath)).toEqual([]);
  const pattern: CandidatePattern = {
    name: "Pipedrive-first framing",
    axis: "framings: Sales / revenue operations",
    loggedAt: "2026-09-01T00:00:00Z",
    evidence: [
      { applicationId: 1, side: "for", status: "screening", resolvedAt: "2026-09-02T00:00:00Z" },
      { applicationId: 2, side: "for", status: "interview", resolvedAt: "2026-09-03T00:00:00Z" },
      { applicationId: 3, side: "for", status: "offer", resolvedAt: "2026-09-04T00:00:00Z" },
    ],
  };
  promoteToLearned(filePath, pattern, { promotedAt: "2026-09-05T00:00:00Z", userConfirmed: true });
  const entries = learnedEntries(filePath);
  expect(entries).toHaveLength(1);
  expect(entries[0]).toStartWith("- **2026-09-05T00:00:00Z** — **Pipedrive-first framing**");
});
