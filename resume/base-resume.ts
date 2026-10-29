// Where each market's Base Resume lives. The file name is what a recruiter
// sees on download, so it carries the job seeker's name and a one-letter
// market suffix, not an internal label (the job seeker, 2026-10-29: name
// "Navaneeth Joypal", suffix I for India, G for international).

export type Market = "india" | "international";

export const BASE_RESUME_NAME = "Navaneeth-Joypal-Resume";

const SUFFIX: Record<Market, string> = { india: "I", international: "G" };

// Repo-relative path, as finalize() is called with it.
export function baseResumePath(market: Market): string {
  return `data/resumes/current/${BASE_RESUME_NAME}-${SUFFIX[market]}.pdf`;
}
