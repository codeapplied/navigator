// Tests for resume/document.ts: the non-Resume Documents, rendered as plain
// text or markdown with every link written out in full.
import { test, expect } from "bun:test";
import { isSent, renderText, type DocumentContent } from "./document";

const URL = "https://github.com/x/tender-tracking-system";

test("isSent: Story card and Gap report are Private, the rest Sent", () => {
  expect(["resume", "cover_letter", "form_answer", "outreach_message", "linkedin_copy", "case_study"].every(isSent)).toBe(true);
  expect(isSent("story_card") || isSent("gap_report")).toBe(false);
});

test("plain text writes an Artifact link as the full URL, never [URL]", () => {
  const out = renderText({ kind: "outreach_message", heading: "Hi Priya,", parts: [{ text: "I rebuilt a tender tracker in public:", facts: [10], link: URL }], signoff: "Best,\nJoy" });
  expect(out).toBe(`Hi Priya,\n\nI rebuilt a tender tracker in public: ${URL}\n\nBest,\nJoy\n`);
  expect(out).not.toContain("[URL]");
});

test("a Form answer renders its parts only: the form's question is kept for the log, not pasted", () => {
  const doc: DocumentContent = { kind: "form_answer", heading: "Why this role?", parts: [{ text: "First.", facts: [1] }, { text: "Second.", facts: [], words: "I like it" }] };
  expect(renderText(doc)).toBe("First.\n\nSecond.\n");
});

test("markdown kinds open with the heading as a title", () => {
  expect(renderText({ kind: "gap_report", heading: "Signzy: Gaps", parts: [{ text: "No Salesforce use.", facts: [6] }] })).toBe("# Signzy: Gaps\n\nNo Salesforce use.\n");
  expect(renderText({ kind: "case_study", parts: [{ text: "Built it.", facts: [1], link: URL }] })).toBe(`# case_study\n\nBuilt it. ${URL}\n`);
});

test("a Document with no parts is refused", () => {
  expect(() => renderText({ kind: "linkedin_copy", parts: [] })).toThrow(/linkedin_copy has no parts/);
});

test("the freelance kinds are Sent: a Proposal letter is plain text, a Platform profile markdown with one heading per field", () => {
  expect(isSent("proposal_letter") && isSent("platform_profile")).toBe(true);
  expect(renderText({ kind: "proposal_letter", parts: [{ text: "I clean Pipedrive data.", facts: [7] }] })).toBe("I clean Pipedrive data.\n");
  const profile: DocumentContent = {
    kind: "platform_profile",
    heading: "Upwork",
    parts: [
      { field: "Title", text: "GTM Engineer | Pipedrive, Clay & Python", facts: [], words: "i can coin GTM Engineer" },
      { field: "Languages", text: "English: Fluent", facts: [], applicant: ["languages"] },
    ],
  };
  expect(renderText(profile)).toBe("# Upwork\n\n## Title\n\nGTM Engineer | Pipedrive, Clay & Python\n\n## Languages\n\nEnglish: Fluent\n");
  expect(() => renderText({ kind: "platform_profile", parts: [{ text: "x", facts: [1] }] })).toThrow(/every part of a platform_profile names its field/);
});
