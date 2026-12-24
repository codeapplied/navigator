// Tests for scripts/documents/review-page.ts: the Resume review page (#230).
import { test, expect } from "bun:test";
import { mkdtempSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fingerprint } from "../../resume/build";
import { claimsOf, deciderOf, loadOutcomes, outcomesPath, ownerOf, printedFile, renderReviewPage, shownLines, type FactView, type ReviewData } from "./review-page";
import { workingHash, type LineEvidence } from "../portfolio/line-evidence";

test("deciderOf reads who left an entry out from the reason the build wrote", () => {
  expect(deciderOf("Claim limit 48: the job seeker keeps Subject Representative off every Resume")).toBe("job seeker");
  expect(deciderOf("school-era score; W4 and E1 keep school records off the base")).toBe("rule");
  expect(deciderOf("S2/ADR 0002: creative-direction trait fits no GTM engineering trait")).toBe("rule");
  expect(deciderOf("one year of a programme left; school-era")).toBe("Claude");
});

test("claimsOf finds every {text, facts} claim in a Selection, in reading order", () => {
  const selection = {
    sections: [
      { type: "summary", claim: { text: "S", facts: [3] } },
      { type: "experience", entries: [{ org: "A", bullets: [{ text: "b1", facts: [1] }, { text: "b2", facts: [2, 5] }] }] },
      { type: "education", entries: [{ school: "X", degreeField: "MBA", facts: [7] }], extra: { text: "CAT", facts: [9] } },
    ],
  };
  expect(claimsOf(selection).map((c) => c.text)).toEqual(["S", "b1", "b2", "CAT"]);
});

const fact = (id: number, used: boolean, over: Partial<FactView> = {}): FactView => ({
  id, statement: `Fact ${id} <statement>`, ownership: "sole", happenedOn: null, used,
  numbers: [], sources: [{ quote: "said in chat", provenance: "own_words", toldAt: "2026-10-01T00:00:00Z", artifact: null }],
  limits: [], openQuestions: [], history: [], skills: [], traits: [], needs: [], ...over,
});

function data(): ReviewData {
  return {
    builtAt: "2026-10-14T14:00:00Z",
    draft: false,
    bases: { india: { id: 24, createdAt: "2026-10-12T12:55:24Z", path: "p" }, international: { id: 25, createdAt: "2026-10-12T12:55:24Z", path: "q" } },
    summary: { text: "Summary text", facts: [1] },
    entries: [
      {
        experienceId: 1, org: "Elocity", title: "MA", section: "Experience", onPage: true,
        bullets: [{ text: "Enriched 634 contacts", facts: [1] }],
        workstreams: [
          { id: 2, experienceId: 1, name: "Lead enrichment", summary: null, facts: [1], usedCount: 1, status: "in", bullets: [0], lastChoice: null },
          { id: 6, experienceId: 1, name: "Tender tracking system", summary: "tenders", facts: [2], usedCount: 0, status: "out", bullets: [],
            lastChoice: { workstreamId: 6, label: "Tender tracking system", status: "out", reason: "too technical", who: "job seeker", facts: [2] } },
        ],
        leftOutReason: null,
      },
      {
        experienceId: 7, org: "IIM Udaipur", title: null, section: "Leadership & Activities", onPage: false, bullets: [],
        workstreams: [{ id: 9, experienceId: 7, name: "Subject Representative", summary: null, facts: [3], usedCount: 0, status: "out", bullets: [], lastChoice: null }],
        leftOutReason: { reason: "the job seeker keeps it off", who: "job seeker" },
      },
    ],
    education: { india: [{ school: "IIM", degree: "MBA", dates: "2024" }], international: [{ school: "IIM", degree: "MBA; AACSB", dates: "2024" }] },
    educationExtra: { india: "CAT 96.8", international: "CAT 96.8" },
    skills: [{ label: "GTM", items: ["Clay"] }],
    skillsLeftOut: [{ name: "Outlook", reason: "weak filler (W2)", who: "rule" }],
    facts: { 1: fact(1, true, { needs: ["Build enrichment workflows in Clay"] }), 2: fact(2, false), 3: fact(3, false) },
    needs: [{ requirement: "Build enrichment workflows in Clay", verdict: "direct", answered: true }, { requirement: "Attribution modeling", verdict: "gap", answered: false }],
  };
}

test("the page has one tab per Resume part plus Overview and the job seeker's list", () => {
  const html = renderReviewPage(data());
  for (const tab of ["Overview", "Summary", "Experience", "Education", "Leadership", "Projects", "Skills", "Your list (0)"]) expect(html).toContain(`>${tab}</button>`);
});

test("Workstreams show In or Out with counts, and an Out one shows its last decision and who made it", () => {
  const html = renderReviewPage(data());
  expect(html).toMatch(/Lead enrichment<\/b>\s*<span class="badge badge-sm badge-success">In<\/span>/);
  expect(html).toContain("0 of 1 Facts used");
  expect(html).toContain("Last review: <b>out</b> · too technical");
  expect(html).toMatch(/data-ws="2"/);
});

test("an entry left off the page shows its reason and who decided", () => {
  const html = renderReviewPage(data());
  expect(html).toContain("Left off the page");
  expect(html).toContain("Reason: the job seeker keeps it off");
});

test("every item carries the act panel with reach, and Facts carry their details", () => {
  const html = renderReviewPage(data());
  expect(html).toContain('data-item="ws-6"');
  expect(html).toContain('data-item="fact-2"');
  expect(html).toContain('data-item="bullet-1-0"');
  expect(html).toContain("every Resume (a rule)");
  expect(html).toContain("Where it came from");
});

test("needs nothing on the page answers are listed, and Education shows both markets", () => {
  const html = renderReviewPage(data());
  expect(html).toMatch(/Job needs nothing on the page answers \(1\)/);
  expect(html).toContain("Attribution modeling");
  expect(html).toContain("INDIA");
  expect(html).toContain("MBA; AACSB");
});

test("text from the data is escaped", () => {
  expect(renderReviewPage(data())).toContain("Fact 1 &lt;statement&gt;");
});

test("given the printed pages, a Resume tab opens first with both markets as printed, each downloadable (#157)", () => {
  const file = (name: string) => ({ name, data: "data:application/pdf;base64,PDF" });
  const html = renderReviewPage(data(), {
    india: { pages: ["data:image/png;base64,AAA"], file: file("gtm-engineering-india.pdf") },
    international: { pages: ["data:image/png;base64,BBB", "data:image/png;base64,CCC"], file: file("gtm-engineering-international.pdf") },
  });
  expect(html.indexOf(">Resume</button>")).toBeLessThan(html.indexOf(">Overview</button>"));
  expect(html).toContain('<section id="resume" class="panel space-y-4 active">');
  for (const src of ["AAA", "BBB", "CCC"]) expect(html).toContain(`data:image/png;base64,${src}`);
  expect(html).toContain('alt="INTERNATIONAL Resume, page 2"');
  for (const m of ["india", "international"]) expect(html).toContain(`href="data:application/pdf;base64,PDF" download="gtm-engineering-${m}.pdf">Download PDF</a>`);
});

test("each version shows its own build time in IST and its code, the PDF's fingerprint (#765)", () => {
  const file = (name: string, sha256: string, builtAt: string) => ({ name, data: "data:application/pdf;base64,PDF", sha256, builtAt, json: { name: "x.json", sha256: "j" } });
  const html = renderReviewPage(data(), {
    india: { pages: ["data:image/png;base64,AAA"], file: file("r-I-draft.pdf", "ec85def3" + "0".repeat(56), "2026-11-13T04:51:00.000Z") },
    international: { pages: ["data:image/png;base64,BBB"], file: file("r-G-draft.pdf", "a638255a" + "1".repeat(56), "2026-11-13T04:52:30.000Z") },
  });
  expect(html).toContain("Resume built 2026-11-13 10:21 IST · code ec85def3");
  expect(html).toContain("Resume built 2026-11-13 10:22 IST · code a638255a");
  expect(html.indexOf("code ec85def3")).toBeLessThan(html.indexOf('alt="INDIA Resume, page 1"'));
});

test("printed() reads the PDF's file time and its code matches build.ts fingerprint()", () => {
  const dir = mkdtempSync(join(tmpdir(), "review-printed-"));
  const pdf = join(dir, "r.pdf");
  writeFileSync(pdf, "%PDF-1.4 not a real page");
  writeFileSync(join(dir, "r.json"), "{}");
  const when = new Date("2026-11-13T04:51:00.000Z");
  utimesSync(pdf, when, when);
  const { builtAt, sha256 } = printedFile(pdf);
  expect(builtAt).toBe(when.toISOString());
  expect(sha256.slice(0, 8)).toBe(fingerprint(pdf));
  rmSync(dir, { recursive: true });
});

test("without printed pages there is no Resume tab, and Overview opens first", () => {
  const html = renderReviewPage(data());
  expect(html).not.toContain(">Resume</button>");
  expect(html).toContain('<section id="overview" class="panel space-y-4 active">');
});

test("given the Draft's changes, a Changes tab shows each one before and after, with keep or revert (#157)", () => {
  const changes = [
    { group: "Acme", kind: "changed" as const, before: { pos: 2, text: "the outreach led to demos" }, after: { pos: 4, text: "replies led to demos" } },
    { group: "Acme", kind: "removed" as const, before: { pos: 5, text: "Built a brand store" } },
  ];
  const html = renderReviewPage(data(), undefined, { india: changes, international: changes });
  expect(html).toContain(">Changes (2)</button>");
  expect(html).toContain("INDIA AND INTERNATIONAL (the same changes)");
  expect(html).toContain("<del>the</del> <del>outreach</del> led to demos");
  expect(html).toContain("<ins>replies</ins> led to demos");
  expect(html).toContain("#2 → #4");
  expect(html).toContain('value="Revert"');
  expect(html).toContain("Built a brand store");
});

test("given Change outcomes, each card shows its outcome and Claude's reply, Reverted fold at the bottom, the header says what was sent (#700)", () => {
  const changes = [
    { group: "Acme", kind: "changed" as const, before: { pos: 2, text: "the outreach led to demos" }, after: { pos: 2, text: "replies led to demos" } },
    { group: "Acme", kind: "added" as const, after: { pos: 4, text: "Ran weekly pipeline reviews" } },
  ];
  const outcomes = {
    sentAt: "2026-10-30T06:00:00Z",
    sentCount: 3,
    outcomes: [
      { market: "both" as const, group: "Acme", pos: 2, outcome: "Rewritten" as const, reply: "shortened to two lines" },
      { market: "india" as const, group: "Acme", pos: 4, outcome: "Kept" as const, reply: "kept as drafted" },
      { market: "both" as const, group: "Acme", pos: 5, outcome: "Reverted" as const, reply: "put back the old bullet", text: "Built a brand store" },
    ],
  };
  const html = renderReviewPage(data(), undefined, { india: changes, international: changes }, outcomes);
  expect(html).toContain("✎ Rewritten");
  expect(html).toContain("<b>Claude:</b> shortened to two lines");
  expect(html).toContain("✓ Kept");
  const intl = renderReviewPage(data(), undefined, { india: changes, international: changes }, { ...outcomes, outcomes: [{ market: "international" as const, group: "Acme", pos: 4, outcome: "Answered" as const, reply: "only the international copy" }] });
  expect(intl).toContain("💬 Answered");
  expect(html).toContain("Last list sent");
  expect(html).toContain("3 items");
  expect(html).toContain("Reverted (1)");
  expect(html).toContain("Built a brand store");
  expect(html.indexOf("Reverted (1)")).toBeGreaterThan(html.lastIndexOf("✓ Kept"));
});

test("a Draft's outcomes file sits beside it, and a missing file means no outcomes (#700)", () => {
  expect(outcomesPath("/d/issue-1/gtm-engineering-india.json")).toBe("/d/issue-1/gtm-engineering.outcomes.json");
  expect(outcomesPath("/d/issue-1/Navaneeth-Joypal-Resume-I-draft.json")).toBe("/d/issue-1/Navaneeth-Joypal-Resume.outcomes.json");
  expect(loadOutcomes("/nonexistent/x.outcomes.json")).toBeUndefined();
});

test("when the markets' changes differ, each market gets its own list", () => {
  const one = { group: "Education", kind: "added" as const, after: { pos: 3, text: "CAT 2023" } };
  const html = renderReviewPage(data(), undefined, { india: [one], international: [] });
  expect(html).toContain(">INDIA</div>");
  expect(html).toContain(">INTERNATIONAL</div><div class=\"opacity-70\">No changes.</div>");
});

test("Approve confirms inside the page, with no pop-up: first press arms for 5 s, second sends (#703)", () => {
  const file = { name: "x.pdf", data: "data:application/pdf;base64,PDF" };
  const pages = { india: { pages: ["data:image/png;base64,AAA"], file }, international: { pages: ["data:image/png;base64,BBB"], file } };
  const html = renderReviewPage({ ...data(), draft: true }, pages);
  const start = html.indexOf("getElementById('approve')");
  const handler = html.slice(start, html.indexOf("\n});", start));
  expect(html).not.toMatch(/\b(confirm|alert|prompt)\(/);
  expect(handler).toContain("Click again to approve");
  expect(handler).toContain("5000");
  expect(handler.indexOf("Click again to approve")).toBeLessThan(handler.indexOf("queuePrompt"));
  expect(handler.indexOf("if (list.length)")).toBeLessThan(handler.indexOf("Click again to approve"));
  expect(handler).toContain("tag: 'approve'");
  expect(handler).toContain("Approval sent.");
});

test("a Draft review shows one Approve button that refuses on a non-empty list and sends an 'approve' prompt (#686)", () => {
  const file = { name: "x.pdf", data: "data:application/pdf;base64,PDF" };
  const pages = { india: { pages: ["data:image/png;base64,AAA"], file }, international: { pages: ["data:image/png;base64,BBB"], file } };
  const html = renderReviewPage({ ...data(), draft: true }, pages);
  expect(html.match(/id="approve"/g)).toHaveLength(1);
  expect(html).toContain("Approve both versions");
  expect(html).toContain("if (list.length)");
  expect(html).toContain("tag: 'approve'");
});

test("Send my list queues a copy, empties Your list and says 'Sent N items' (#699)", () => {
  const html = renderReviewPage(data());
  const start = html.indexOf("getElementById('send').addEventListener");
  const handler = html.slice(start, html.indexOf("\n});", start));
  expect(handler).toContain("const items = list.splice(0);");
  expect(handler).toContain("data: { items }");
  expect(handler.indexOf("render();")).toBeGreaterThan(handler.indexOf("queuePrompt"));
  expect(handler).toContain("'Sent ' + items.length + ' items");
  expect(handler).not.toContain("Queued");
});

test("the current-base review has no Approve button (#686)", () => {
  const file = { name: "x.pdf", data: "data:application/pdf;base64,PDF" };
  const pages = { india: { pages: ["data:image/png;base64,AAA"], file }, international: { pages: ["data:image/png;base64,BBB"], file } };
  expect(renderReviewPage(data(), pages)).not.toContain('id="approve"');
});

test("the page carries the This annoys me button", () => {
  expect(renderReviewPage(data())).toContain("annoys-btn");
});

test("a closed drop-down's content is hidden, so Lavish measures no spill from folded panels (#695)", () => {
  expect(renderReviewPage(data())).toContain("details:not([open])>:not(summary){display:none}");
});

test("the Approve press sends the sha256 of both PDFs on the page (#783)", () => {
  const pages = {
    india: { pages: ["data:image/png;base64,AAA"], file: { name: "Resume-I.pdf", data: "data:application/pdf;base64,PDF", sha256: "aa11", json: { name: "Resume-I.json", sha256: "cc33" } } },
    international: { pages: ["data:image/png;base64,BBB"], file: { name: "Resume-G.pdf", data: "data:application/pdf;base64,PDF", sha256: "bb22", json: { name: "Resume-G.json", sha256: "dd44" } } },
  };
  const html = renderReviewPage({ ...data(), draft: true }, pages);
  expect(html).toContain('"name":"Resume-I.pdf","sha256":"aa11"');
  expect(html).toContain('"name":"Resume-G.pdf","sha256":"bb22"');
  expect(html).toContain('"json":{"name":"Resume-I.json","sha256":"cc33"}');
  expect(html).toContain('"json":{"name":"Resume-G.json","sha256":"dd44"}');
  const start = html.indexOf("getElementById('approve')");
  const handler = html.slice(start, html.indexOf("\n});", start));
  expect(handler).toContain("data: { pdfs: APPROVE_PDFS, lines: APPROVE_LINES, pressedAt: new Date().toISOString()");
  expect(html).toContain("const APPROVE_LINES = [];");
  expect(handler).not.toContain("data: {}");
});

test("each line shows its working, tagged no result yet or estimated; a line with no record and no Fact gets a red mark (#813)", () => {
  const d = data();
  d.entries[0].bullets = [
    { text: "Cut days in stage", facts: [] },
    { text: "Built funnel reports", facts: [] },
    { text: "Wrote an unbacked line", facts: [] },
    { text: "Enriched 634 contacts", facts: [1] },
  ];
  const rec = { id: 1, experienceId: 1, source: "pipedrive.db <stage_id>", method: "median days", myPart: "built the report", beforeN: 12, afterN: 23, madeOn: "2026-11-06", confirmedAt: null };
  d.lines = {
    "Cut days in stage": { ...rec, wording: "Cut days in stage", result: "13 to 7 days", precision: "estimated" },
    "Built funnel reports": { ...rec, id: 2, wording: "Built funnel reports", result: null, precision: null, beforeN: null, afterN: null, confirmedAt: "2026-11-06T10:00:00Z" },
  };
  const html = renderReviewPage(d);
  expect(html).toContain("Working · estimated · not confirmed yet");
  expect(html).toContain("<b>Cases:</b> 12 before, 23 after");
  expect(html).toContain("pipedrive.db &lt;stage_id&gt;");
  expect(html).toMatch(/badge-warning">estimated<\/span>/);
  expect(html).toContain("Working · scope only · confirmed 2026-11-06 15:30 IST");
  expect(html).toMatch(/badge-neutral">no result yet<\/span>/);
  expect(html.match(/no record or Fact/g)?.length).toBe(1);
});

test("an entry whose lines rest only on Line evidence still finds its Experience (#813)", () => {
  const rec = { id: 1, wording: "Cut days in stage", experienceId: 4, source: "s", method: "m", result: null, precision: null, myPart: "p", beforeN: null, afterN: null, madeOn: "2026-11-06", confirmedAt: null } as LineEvidence;
  expect(ownerOf([{ text: "Cut  days in stage", facts: [] }], new Map(), new Map([["Cut days in stage", rec]]))).toBe(4);
  expect(ownerOf([{ text: "No record", facts: [] }], new Map(), new Map())).toBeUndefined();
});

test("the press carries only the records drawn under their own Experience; another Experience's record counts as none (#813)", () => {
  const d = data();
  d.entries[0].bullets = [{ text: "Mine", facts: [] }, { text: "Theirs", facts: [] }];
  const rec = { source: "s", method: "m", result: null, precision: null, myPart: "p", beforeN: null, afterN: null, madeOn: "2026-11-06", confirmedAt: null } as const;
  d.lines = { Mine: { ...rec, id: 1, wording: "Mine", experienceId: 1 }, Theirs: { ...rec, id: 2, wording: "Theirs", experienceId: 9 } };
  expect(shownLines(d)).toEqual([{ id: 1, sha256: workingHash(d.lines.Mine) }]);
  expect(renderReviewPage(d).match(/no record or Fact/g)?.length).toBe(1);
});

test("each line's working carries its drill and recompute badges (#814)", () => {
  const d = data();
  d.entries[0].bullets = [{ text: "Cut days", facts: [] }, { text: "Built reports", facts: [] }];
  const rec = { source: "s", method: "m", myPart: "p", beforeN: null, afterN: null, madeOn: "2026-11-07", confirmedAt: null, experienceId: 1 } as const;
  d.lines = { "Cut days": { ...rec, id: 1, wording: "Cut days", result: "13 to 7", precision: "exact" }, "Built reports": { ...rec, id: 2, wording: "Built reports", result: null, precision: null } };
  const drill = { id: 1, lineEvidenceId: 1, wording: "Cut days", transcript: [], grade: "hold" as const, gradeReason: "r", softerWording: null, decision: "hold" as const, drilledAt: "2026-11-07T00:00:00Z" };
  d.drills = { 1: { drill, recompute: { id: 1, lineEvidenceId: 1, workingSha: "x", measures: "m", value: "13 to 11", working: "w", matches: false, doneAt: "2026-11-07T00:00:00Z" }, numberMayPrint: false, ships: false } };
  const html = renderReviewPage(d);
  expect(html).toContain('badge-success">drilled: hold</span>');
  expect(html).toContain('badge-error">recompute differs: no number</span>');
  expect(html).toContain('badge-ghost">not drilled</span>');
  expect(html.match(/not recomputed/g)).toBeNull();
});

test("the page says Keep keeps one change and Approve replaces the Base Resume (#1274)", () => {
  const file = { name: "x.pdf", data: "data:application/pdf;base64,PDF" };
  const pages = { india: { pages: ["data:image/png;base64,AAA"], file }, international: { pages: ["data:image/png;base64,BBB"], file } };
  const one = { group: "Education", kind: "added" as const, after: { pos: 3, text: "CAT 2023" } };
  const html = renderReviewPage({ ...data(), draft: true }, pages, { india: [one], international: [one] });
  expect(html).toContain("Approve both versions: they become your Base Resume");
  expect(html).toContain("keeps that one change only");
  expect(html).toContain("Keep keeps this one change only");
  expect(html).toContain("approve &lt;code&gt; &lt;code&gt;");
  const start = html.indexOf("window.afterListSent");
  const hook = html.slice(start, html.indexOf("};", start));
  expect(hook).toContain("c.action === 'Keep'");
  expect(hook).toContain("approveSent");
  expect(hook).toContain("getElementById('sent').textContent +=");
  expect(hook).toContain("Your Resume is unchanged until you press Approve both versions");
});
