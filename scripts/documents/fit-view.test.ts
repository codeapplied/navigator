// Tests for scripts/documents/fit-view.ts: the one review page's Job tab (#1010).
import { test, expect } from "bun:test";
import { renderReviewPage, type FactView, type ReviewData } from "./review-page";

const fact = (id: number): FactView => ({
  id, statement: `Fact ${id}`, ownership: "sole", happenedOn: null, used: true, numbers: [], sources: [], limits: [], openQuestions: [], history: [], skills: [], traits: [], needs: [],
});
import { FIT_SCRIPT, printedLines, versionDiffs, type FitView } from "./fit-view";
import { answer, emptyState, react, type Suggestion } from "./suggestions";

function data(): ReviewData {
  return {
    builtAt: "2026-11-17T14:00:00Z",
    draft: true,
    bases: { india: { id: 24, createdAt: "2026-10-12T12:55:24Z", path: "p" }, international: { id: 25, createdAt: "2026-10-12T12:55:24Z", path: "q" } },
    summary: { text: "Revenue operations analyst <and> builder", facts: [1] },
    entries: [
      { experienceId: 1, org: "Elocity", title: "MA", section: "Experience", onPage: true, bullets: [{ text: "Audited 222 fields", facts: [1] }, { text: "Built a Clay waterfall", facts: [2] }], workstreams: [], leftOutReason: null },
      { experienceId: 2, org: "Hidden Co", title: null, section: "Experience", onPage: false, bullets: [{ text: "Not printed", facts: [3] }], workstreams: [], leftOutReason: { reason: "kept off", who: "job seeker" } },
    ],
    education: { india: [{ school: "IIM", degree: "MBA", dates: "2024" }], international: [{ school: "IIM", degree: "MBA; AACSB", dates: "2024" }] },
    educationExtra: { india: "CAT 96.8 | AIR 175", international: "CAT 96.8 | All India Rank 175" },
    skills: [{ label: "CRM", items: ["Pipedrive", "HubSpot"] }],
    skillsLeftOut: [],
    facts: { 1: fact(1), 2: fact(2), 3: fact(3) },
    needs: [],
  };
}
const sugg = (over: Partial<Suggestion> = {}): Suggestion => ({
  id: "s1", requirement: "Build target lists", line: "Built a Clay waterfall", why: "No ICP named.", means: "Leads judged before outreach.",
  move: "Reframe", pro: "Lead with the rule.", rec: "change", needs: ["enrichment"], ...over,
});
function fit(over: Partial<FitView> = {}): FitView & { postingText: string } {
  return {
    application: { id: 30, company: "Kameleoon", jobTitle: "Junior GTM Engineer" },
    fitCheck: [
      { requirement: "Build target lists", verdict: "translated", facts: [2], onBase: true },
      { requirement: "Plan a GTM strategy", verdict: "adjacent", facts: [1], onBase: true },
      { requirement: "Run SEA campaigns", verdict: "gap", facts: [], onBase: false },
      { requirement: "Use HeyReach", verdict: "adjacent", facts: [], onBase: false },
    ],
    suggestions: [sugg(), sugg({ id: "s2", requirement: "Plan a GTM strategy", line: "Revenue operations analyst <and> builder", rec: "leave", said: '"keep it role agnostic" (2026-10-29)' })],
    state: emptyState(),
    postingCounts: { s1: "enrichment 8 of 27" },
    skipReason: "",
    postingText: "The posting <text>",
    ...over,
  };
}
const pages = {
  india: { pages: ["data:image/png;base64,AAA"], file: { name: "Resume-I.pdf", data: "data:application/pdf;base64,PDF", sha256: "aa11", json: { name: "Resume-I.json", sha256: "cc33" } } },
  international: { pages: ["data:image/png;base64,BBB"], file: { name: "Resume-G.pdf", data: "data:application/pdf;base64,PDF", sha256: "bb22", json: { name: "Resume-G.json", sha256: "dd44" } } },
};

test("printed lines are the summary, each entry's heading and bullets on the page, and the skills lines, word for word", () => {
  expect(printedLines(data())).toEqual(["Revenue operations analyst <and> builder", "Elocity", "Audited 222 fields", "Built a Clay waterfall", "CRM: Pipedrive, HubSpot"]);
});

test("with a Fit check the page opens on the Job's tab, and every other tab stays (#1010, D1)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html).toContain("<title>Review for Kameleoon</title>");
  expect(html.indexOf('data-tab="fit"')).toBeLessThan(html.indexOf('data-tab="resume"'));
  for (const t of ["resume", "overview", "summary", "experience", "skills", "posting", "list"]) expect(html).toContain(`data-tab="${t}"`);
  expect(html).toContain("The posting &lt;text&gt;");
  expect(renderReviewPage(data(), pages)).not.toContain('data-tab="fit"');
});

test("each Suggestion's number shows on its line and on its note, in reading order (D11)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  // s2 is on the summary, the first line down the page, so it is number 1.
  expect(html).toMatch(/class="line[^"]*" data-ss="s2"><span class="num[^>]*>1<\/span>Revenue operations analyst &lt;and&gt; builder/);
  expect(html).toMatch(/class="line[^"]*" data-ss="s1">• <span class="num[^>]*>2<\/span>Built a Clay waterfall/);
  expect(html).toMatch(/class="card[^"]*note[^"]*" data-s="s2" data-n="1"/);
  expect(html).toMatch(/class="card[^"]*note[^"]*" data-s="s1" data-n="2"/);
});

test("a note shows the Job's line, why, meaning, posting counts, what was said, the move and Claude's pick (D9, D11)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  for (const t of ["Job says: <q>Build target lists</q>", "Why it falls short:</b> No ICP named.", "What it means:</b> Leads judged", "enrichment 8 of 27", "You said:</b> &quot;keep it role agnostic&quot;", "Reframe</span> <b>A professional would:</b> Lead with the rule.", "Claude: change it", "Claude: leave it"]) expect(html).toContain(t);
  for (const b of ["Show me versions", "The line is fine", "Here's what I did", "Not true, don't claim it"]) expect(html).toContain(b);
});

test("the page has no menus at all (D10), and the line left off the page is not drawn on the Resume", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html).not.toContain("<select");
  const tab = html.slice(html.indexOf('<section id="fit"'), html.indexOf("</section>", html.indexOf('<section id="fit"')));
  expect(tab).not.toContain("Not printed");
});

test("each version shows with its source; a picked one shows under the original, which stays until confirmed (D3, D12)", () => {
  const v = sugg({ variants: [
    { text: "Built an ICP-led list", source: "fact", facts: [248, 353] },
    { text: "Prequalified leads before outreach", source: "inferred", facts: [], basis: "the filter you tested reads as qualification" },
  ] });
  let state = answer(emptyState(), v, "versions", "t1");
  let html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).toContain("2 versions of a better line");
  expect(html).toContain("Version 1 · ✅ from your Facts");
  expect(html).toContain("Version 2 · 💭 my reading between the lines");
  expect(html).toContain("Rests on: the filter you tested reads as qualification");
  expect(html).toContain('data-answer="pick" data-variant="1"');
  state = answer(state, v, "pick", "t2", { variant: 0 });
  html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).toContain("Built a Clay waterfall");
  expect(html).toContain("your pick, not yet confirmed: Built an ICP-led list");
  expect(html).toContain('data-answer="confirm"');
  state = answer(state, v, "pick", "t3", { variant: 1 });
  html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).not.toContain('data-answer="confirm" data-variant="1"');
  expect(html).toContain("waits for your Read-back before it can be confirmed");
  state = answer(state, v, "undo", "t4");
  html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).not.toContain("your pick, not yet confirmed");
  expect(html).toContain("undone: line stays as it is");
});

test("every line with Facts says which Job lines it answers, or none, and any line takes a note (D14)", () => {
  const fitCheck = fit().fitCheck.map((e) => (e.requirement === "Plan a GTM strategy" ? { ...e, facts: [] } : e));
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ fitCheck }));
  // "Built a Clay waterfall" cites Fact 2, which the Fit check entry "Build target lists" cites.
  expect(html).toMatch(/Built a Clay waterfall<span class="badge[^"]*" title="Build target lists">answers 1 Job line<\/span>/);
  expect(html).toMatch(/Audited 222 fields<span class="badge[^"]*">answers none of this Job's lines<\/span>/);
  expect(html).toContain('data-line="Audited 222 fields"');
  for (const a of ["Reword", "Move up", "Move down", "Cut", "Comment"]) expect(html).toContain(`value="${a}"`);
  expect(html).toContain("{ kind: 'line', line: box.dataset.line, action, note }");
  expect(html).toContain("A cut still waits for your confirm.");
});

test("each Gap has an I did this box that sends a gap-did prompt and writes no Fact (D6)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html).toContain('data-req="Run SEA campaigns"');
  expect(html).toContain("I did this");
  expect(html).toContain("{ kind: 'gap', requirement: g.dataset.req, note }");
  expect(html).toContain("becomes a Fact only after you confirm it in a Read-back");
  expect(html).toContain("Not on the Resume (1)");
});

test("a Gap with versions offers them lettered under I did this, and a pick fills the note to edit (job seeker, 2026-12-23)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({
    fitCheck: [{ requirement: "Run SEA campaigns", verdict: "gap", facts: [], onBase: false, versions: ["Ran Google Search ads <for> a pilot", "Set up a Meta campaign"] }],
  }));
  expect(html).toContain("A. Ran Google Search ads &lt;for&gt; a pilot");
  expect(html).toContain("B. Set up a Meta campaign");
  expect(html).toContain("None of these");
  // Several can be ticked (job seeker, 2026-12-23: "i want multiple choices"); the note joins them.
  expect(html).toContain('type="checkbox" class="checkbox checkbox-xs gv"');
  expect(html).toContain(".map(x => x.value).join('\\n')");
  const plain = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(plain).not.toContain('checkbox-xs gv"');
});

test("India's Education differences show beside the international lines (D7)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html).toContain("MBA; AACSB");
  expect(html).toContain("India version: MBA");
  expect(html).toContain("India version: CAT 96.8 | AIR 175");
});

test("Apply / Skip and Approve keep their prompts, and the one Approve button moves to the Job's tab (box 5)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html.match(/id="approve"/g)).toHaveLength(1);
  expect(html.indexOf('id="approve"')).toBeLessThan(html.indexOf('<section id="resume"'));
  expect(html).toContain("tag: 'approve', text: 'Approve both versions', data: { pdfs: APPROVE_PDFS, lines: APPROVE_LINES, pressedAt: new Date().toISOString() }");
  expect(html).toContain('"name":"Resume-I.pdf","sha256":"aa11"');
  expect(html).toContain("{ tag: 'decision', text: label, queueKey: 'fit-decision', data: { decision, applicationId: 30, reason } }");
  expect(html).toContain('id="apply"');
  expect(html).toContain('id="skip"');
});

test("every press goes into Your picks, and one Send sends them all as a review-batch prompt (D19)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html).toContain("tag: 'review-batch', text: 'My picks: ' + items.length, element: send, data: { applicationId: APP, items } }");
  expect(html).toContain("Send my picks");
  expect(html).toContain("Nothing is sent until you press Send");
  expect(html).not.toContain("tag: 'suggestion'");
  expect(html).toContain("const COMPANY = \"Kameleoon\", APP = 30;");
});

test("a need left off in 3 Fit checks warns on the Job's tab, and a yes to a Suggestion starts the rebuild (ADR 0006, D5)", () => {
  const warnings = [{ requirement: "Event marketing", earlier: [{ sendId: 1, company: "Acme", jobTitle: "AE", requirement: "Event marketing" }] }];
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ warnings }));
  expect(html).toContain("Left off in 3 Fit checks");
  expect(html).toContain("also Acme (AE)");
  expect(html).toContain("A yes to a Suggestion starts the rebuild");
  expect(renderReviewPage(data(), pages, undefined, undefined, fit())).not.toContain("Left off in 3 Fit checks");
});

test("two Suggestions on one line both show: both numbers on the line, two notes (#1010)", () => {
  const two = [sugg(), sugg({ id: "s2", requirement: "Plan a GTM strategy" })];
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: two }));
  expect(html).toMatch(/data-ss="s1 s2">• <span class="num[^>]*>1<\/span><span class="num[^>]*>2<\/span>Built a Clay waterfall/);
  expect(html).toMatch(/note[^"]*" data-s="s1" data-n="1"/);
  expect(html).toMatch(/note[^"]*" data-s="s2" data-n="2"/);
});

test("a Suggestion may point at an entry's heading, to add proof under it", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [sugg({ line: "Elocity", move: "Add proof" })] }));
  expect(html).toMatch(/data-ss="s1"><span class="num[^>]*>1<\/span>Elocity \| <span class="font-normal">MA<\/span>/);
});

test("a need left off the Resume shows with the Facts behind it (#237's Left off)", () => {
  const left = [{ requirement: "Use HeyReach", verdict: "adjacent", facts: [fact(3)] }];
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ left }));
  expect(html).toContain("Not on the Resume (1)");
  expect(html).toContain("1 Fact behind it");
  expect(html).toContain("Fact 3");
});

test("where the versions differ, the international wording shows under the line, and a Suggestion on it sits there (D7)", () => {
  expect(versionDiffs([{ text: "a" }, { text: "₹3 lakh" }], [{ text: "a" }, { text: "$3,600" }])).toEqual({ "₹3 lakh": "$3,600" });
  const international = { "Built a Clay waterfall": "Built a Clay waterfall (international)" };
  expect(printedLines(data(), international)).toContain("Built a Clay waterfall (international)");
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ international, suggestions: [sugg({ line: "Built a Clay waterfall (international)" })] }));
  expect(html).toContain("International version: Built a Clay waterfall (international)");
  expect(html).toMatch(/data-ss="s1">• <span class="num[^>]*>1<\/span>Built a Clay waterfall/);
});

test("the reach chip starts over at Claude picks after Add to my list", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit());
  expect(html).toContain("chip.dataset.reach = 'Claude picks'; chip.textContent = 'reach: Claude picks';");
});

test("a note the job seeker started shows their words instead of a Job line (D14)", () => {
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [sugg({ requirement: "", asked: 'Cut: remove "engineer"', line: "Elocity" })] }));
  expect(html).toContain("<b>You asked:</b> <q>Cut: remove &quot;engineer&quot;</q>");
  expect(html).not.toContain("Job says: <q></q>");
});

test("Claude's pick opens pre-picked with one press to confirm it (D16)", () => {
  const v = sugg({ best: 1, variants: [
    { text: "Plain version", source: "fact", facts: [2] },
    { text: "Best version", source: "fact", facts: [2] },
  ] });
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v] }));
  expect(html).toContain("Version 2 · ✅ from your Facts · <b>Claude's pick</b>");
  expect(html).toContain(`data-answer="confirm" data-variant="1">Use Claude's pick`);
  expect(html).toContain('data-answer="confirm" data-variant="0">Use this one');
});

test("a version resting on a draft Fact shows it with Confirm, Fix and Drop; own words confirm together at the top (D15, D18)", () => {
  const v = sugg({ variants: [{ text: "Sold HIEV with the chargers", source: "told", facts: [], basis: "your words", rests: [488, 489] }] });
  const pending = { 488: { statement: "Elocity sells HIEV software.", own: true }, 489: { statement: "Used Pipedrive Pulse.", own: false } };
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], pending }));
  expect(html).toContain('data-fact="488">I wrote down: <i>Elocity sells HIEV software.</i>');
  expect(html).toContain("reworded: check it");
  for (const a of ["confirm", "fix", "drop"]) expect(html).toContain(`data-check="${a}"`);
  expect(html).toContain('class="alert alert-info alert-soft text-sm owncheck" data-facts="488"');
  expect(html).toContain("Confirm all 1");
  expect(html).toContain("1 reworded one waits for a check beside its version.");
  expect(html).toContain("{ kind: 'check', facts: [Number(box.dataset.fact)], action }");
  // A told version is never confirmed straight from the page: it is picked, then waits for its Facts.
  expect(html).not.toContain('data-answer="confirm" data-variant="0"');
});

test("each version shows what changed against the line, its length against now, keep / drop with reasons, and an edit box (D19)", () => {
  const long = "Built a Clay waterfall " + "that qualified many projects ".repeat(6);
  const v = sugg({ variants: [{ text: "Built an ICP-led Clay waterfall", source: "fact", facts: [2] }, { text: long, source: "fact", facts: [2] }] });
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v] }));
  expect(html).toContain("Built <ins>an</ins> <ins>ICP-led</ins> Clay waterfall");
  expect(html).toContain("about 1 line, same as now");
  expect(html).toContain("1 more than now: may push the page over");
  for (const t of ['data-react="keep"', 'data-react="drop"', 'data-react="edit"', 'data-reason="not true"', 'data-reason="sounds inflated"', "Add to my picks", "Add my edit to my picks"]) expect(html).toContain(t);
});

// A press on Keep, Drop or Edit is stored on its version box as data-chosen:
// stored as data-react, the box itself matched [data-react], so "Add my edit
// to my picks" and "Add to my picks" inside it re-ran the press and added nothing
// (job seeker, 2026-11-18: "this doesnt work, why?").
test("Add to my picks and Add my edit to my picks are not swallowed by the version box", () => {
  const js = FIT_SCRIPT(fit().application);
  expect(js).not.toContain("ver.dataset.react");
  expect(js).toContain("ver.dataset.chosen = react");
  expect(js).toContain("closest('button[data-react]')");
});

test("a version's last keep, drop or edit shows under it", () => {
  const v = sugg({ variants: [{ text: "Built an ICP-led list", source: "fact", facts: [2] }] });
  const state = react(emptyState(), v, "drop", "t", { variant: 0, reasons: ["too long"], note: "shorter" });
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).toContain("You said: 👎 drop · too long · shorter");
});

test("a confirmed note offers Switch to this one on its other versions", () => {
  const v = sugg({ variants: [{ text: "Old", source: "fact", facts: [2] }, { text: "New", source: "fact", facts: [2] }] });
  const state = answer(emptyState(), v, "confirm", "t", { variant: 0 });
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).toContain('data-answer="confirm" data-variant="1">Switch to this one');
  expect(html).not.toContain('data-variant="0">Switch to this one');
});

test("Approve waits while a confirmed version is not printed in the Draft yet (D5)", () => {
  const v = sugg({ variants: [{ text: "A new line", source: "fact", facts: [2] }] });
  const state = answer(emptyState(), v, "confirm", "t", { variant: 0 });
  const html = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state }));
  expect(html).not.toContain('id="approve"');
  expect(html).toContain("Approve waits:</b> 1 confirmed line is not in the Draft yet");
  const built = sugg({ variants: [{ text: "Built a Clay waterfall", source: "fact", facts: [2] }] });
  const ok = renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [built], state: answer(emptyState(), built, "confirm", "t", { variant: 0 }) }));
  expect(ok).toContain('id="approve"');
});

test("Approve's check counts an entry's about line and its title as printed", () => {
  const v = sugg({ line: "Elocity", variants: [{ text: "Under the name: EV-charging company, Canada", source: "fact", facts: [2] }, { text: "Elocity | Management Associate", source: "fact", facts: [2] }] });
  const st0 = answer(emptyState(), v, "confirm", "t", { variant: 0 });
  expect(renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state: st0, drafted: ["EV-charging company, Canada"] }))).toContain('id="approve"');
  const st1 = answer(emptyState(), v, "confirm", "t", { variant: 1 });
  expect(renderReviewPage(data(), pages, undefined, undefined, fit({ suggestions: [v], state: st1, drafted: ["Elocity | Management Associate"] }))).toContain('id="approve"');
});
