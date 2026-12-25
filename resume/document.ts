// Every Document other than a Resume (spec decisions 1, 2, 4, 8). A Resume
// is build.ts's ResumeContent; every other kind is a DocumentContent.

export const DOCUMENT_KINDS = [
  "resume",
  "cover_letter",
  "form_answer",
  "outreach_message",
  "linkedin_copy",
  "case_study",
  "proposal_letter",
  "platform_profile",
  "booking_page",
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

// One paragraph or sentence group of a Document, with what it rests on. A
// factual claim cites Facts; a learning, a viewpoint, a goal, a
// Self-assessment item or the job seeker's own words back what isn't a Fact. Which of these a kind may carry
// is ADR 0004's table; resume/verify.ts's verifyDocument() reports a breach.
export interface Part {
  text: string;
  facts: number[]; // confirmed Facts its claims cite
  learned?: number[]; // builder_context ids with section 'learned'
  viewpoints?: number[]; // builder_viewpoint ids: the job seeker's confirmed views on their field
  goals?: number[]; // builder_goal ids: what they want to learn, build or become
  attributes?: number[]; // builder_attribute ids: Self-assessment, Private Documents only
  words?: string; // motivation: the job seeker's own words it restates, verbatim
  applicant?: string[]; // applicant details it restates, by column of navigator.db's profile table (APPLICANT_FIELDS)
  link?: string; // a builder_linkable_artifact location, written out in full
  field?: string; // platform_profile: the profile field this part fills ("Title", "Overview", "Employment: Elocity", ...)
}

// Applicant details a part may cite: facts about the job seeker that aren't
// career context (freelance spec, decision 16).
export const APPLICANT_FIELDS: readonly string[] = ["languages"];

export interface DocumentContent {
  kind: DocumentKind;
  // markdown kinds: the title. cover_letter / outreach_message: the salutation.
  // form_answer: the form's question, kept for the log and not rendered.
  heading?: string;
  parts: Part[];
  signoff?: string; // cover_letter / outreach_message: closing lines, "\n"-separated
}

const MARKDOWN_KINDS: ReadonlySet<string> = new Set(["case_study", "story_card", "gap_report"]);

// Plain text for a text box or message, markdown for a file. A link is
// written out in full after its part (spec decision 8); only a PDF shows [URL].
export function renderText(doc: DocumentContent): string {
  if (!doc.parts.length) throw new Error(`${doc.kind} has no parts`);
  const body = doc.parts.map((p) => (p.link ? `${p.text} ${p.link}` : p.text));
  if (doc.kind === "platform_profile") {
    if (doc.parts.some((p) => !p.field?.trim())) throw new Error("every part of a platform_profile names its field");
    return [`# ${doc.heading ?? doc.kind}`, ...doc.parts.map((p, i) => `## ${p.field}\n\n${body[i]}`)].join("\n\n") + "\n";
  }
  if (MARKDOWN_KINDS.has(doc.kind)) return [`# ${doc.heading ?? doc.kind}`, ...body].join("\n\n") + "\n";
  const blocks = doc.kind === "form_answer" ? body : [doc.heading, ...body, doc.signoff];
  return blocks.filter((b): b is string => !!b?.trim()).join("\n\n") + "\n";
}
