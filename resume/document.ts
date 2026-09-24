// Every Document other than a Resume (spec decisions 1, 2, 4, 8). A Resume
// is build.ts's ResumeContent; the other seven kinds are a DocumentContent.

export const DOCUMENT_KINDS = [
  "resume",
  "cover_letter",
  "form_answer",
  "outreach_message",
  "linkedin_copy",
  "case_study",
  "story_card",
  "gap_report",
] as const;
export type AnyKind = (typeof DOCUMENT_KINDS)[number];
export type DocumentKind = Exclude<AnyKind, "resume">;

// ADR 0004: a Document is Private only when no one but the job seeker reads it.
const PRIVATE_KINDS: ReadonlySet<string> = new Set(["story_card", "gap_report"]);

export function isSent(kind: string): boolean {
  if (!(DOCUMENT_KINDS as readonly string[]).includes(kind)) throw new Error(`unknown Document kind: ${kind}`);
  return !PRIVATE_KINDS.has(kind);
}
