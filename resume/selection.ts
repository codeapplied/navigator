// The Selection file: the builder's only input besides portfolio.db (issue #28).
// Shape per prototypes/resume-render/PROTOTYPE-assessment-shape.html and the
// resume-builder spec (issue #26). The agent writes one of these per build;
// check() (./check.ts) is the pure function that decides whether it may render.

export interface Bullet {
  text: string;
  facts: number[]; // fact ids this bullet's claims are cited to
}

export interface ExperienceSelection {
  id: number; // experience_id
  bullets: Bullet[];
  // Education only (issue #55 grill): renders as a de-emphasized one-line
  // trailer (\EduOtherRow) instead of a full EduRow -- for an incomplete or
  // withdrawn program. Purely a rendering choice the agent makes when
  // assembling a Selection; it carries no Fact-content meaning and so isn't
  // read by check()'s Fit rules.
  deemphasized?: boolean;
}

// tie is the agent's own read, never trusted for classification -- the
// Self-assessment report (issue #29) reclassifies every entry from the
// attribute's own stored kind/evidence/limit_offer instead.
export interface AssessmentEntry {
  attribute_id: number;
  requirement: string;
  tie: "derived" | "judgement";
  reason: string | null;
  held_back: boolean;
}

export interface Selection {
  name: string; // build/output name, e.g. used for the render seam's filename slug
  target: string;
  instructions: string;
  experiences: ExperienceSelection[];
  gaps?: string[];
  flags?: string[];
  assessment?: AssessmentEntry[];
}
