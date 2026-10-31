// Tests for scripts/documents/market-batch.ts: a market batch page (#714) and
// saving the job seeker's answers.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { APPLICATIONS_SQL, APPLICATIONS_TOUCH_SQL, JOB_NEEDS_SQL, MARKET_REVIEW_SQL, MARKET_SQL } from "./schema";
import { buildPage, cardProblems, earlierDecisions, planSave, saveBatch, type AnswersFile, type Card, type CardsFile } from "./market-batch";
import { makeCheck } from "./market-check";

const NOW = "2026-10-31T12:00:00Z";

function navigator(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  db.exec(APPLICATIONS_TOUCH_SQL);
  for (const sql of JOB_NEEDS_SQL) db.exec(sql);
  for (const sql of MARKET_SQL) db.exec(sql);
  db.exec(MARKET_REVIEW_SQL);
  db.exec("INSERT INTO market_code (code, meaning, added_at) VALUES ('crm-admin', 'runs the CRM', '2026-10-31T00:00:00Z'), ('years', 'years asked', '2026-10-31T00:00:00Z')");
  for (const [id, company, url] of [[1, "Hone", "https://jobs.ashbyhq.com/hone/1"], [2, "Atlan", "https://jobs.ashbyhq.com/atlan/2"], [3, "Cvent", "https://www.linkedin.com/jobs/view/3/"]] as const)
    db.query("INSERT INTO market_posting (id, url, feed, company, job_title, family, market, location, posting_text, pulled_at) VALUES (?, ?, ?, ?, 'GTM <Engineer>', 'GTM', 'india', 'Remote', 't', ?)").run(id, url, url.includes("ashby") ? "ashby" : "other", company, NOW);
  db.exec("INSERT INTO market_need (id, posting_id, kind, wording, code) VALUES (10, 1, 'must', 'Pipedrive admin', 'crm-admin'), (11, 1, 'must', '2+ years', 'years'), (12, 3, 'must', 'Salesforce admin', 'crm-admin')");
  db.exec("INSERT INTO applications (id, job_url, company, job_title, status) VALUES (10, 'https://jobs.ashbyhq.com/atlan/2', 'Atlan', 'ABDR', 'prospect')");
  return db;
}

const card = (id: number, call: Card["call"]): Card => ({ id, facts: ["India"], plain: "Build <sales> systems", strengths: ["CRM"], stretch: ["Salesforce"], knockout: "none", call, reason: `reason ${id}`, yearsNote: "~5 months", years: 1 });
const cards: CardsFile = { batch: 2, cards: [card(1, "APPLY"), card(2, "MAYBE"), card(3, "SKIP")] };
const answers = (over: Partial<AnswersFile["jobs"][number]>[] = []): AnswersFile => ({
  batch: 2,
  jobs: [
    { id: 1, seekerCall: "APPLY", why: ["work"], rank: 1, note: "", resumeCheck: [{ need: 10, mine: "resume", you: "right", line: "Pipedrive admin" }] },
    { id: 2, seekerCall: "APPLY", why: [], rank: 2, resumeCheck: [] },
    { id: 3, seekerCall: "SKIP", why: ["level"], rank: 3, note: "too junior", resumeCheck: [] },
  ].map((j, i) => ({ ...j, ...over[i] })) as AnswersFile["jobs"],
});
const ck = { baseId: 31, facts: new Map<number, string>(), check: makeCheck({ resumeText: "Audited all 222 Pipedrive CRM fields", cited: new Set(), facts: new Map() }), whyOut: () => [] };

test("the page hides Claude's call until the job seeker answers, asks for a rank, and escapes posting text", () => {
  const html = buildPage(navigator(), cards, ck);
  expect(html).toContain('<div class="mine mt-2 text-sm" hidden><b>My call:</b>');
  expect(html).toContain('id="rank"');
  expect(html).not.toContain('class="range');
  expect(html).toContain("GTM &lt;Engineer&gt;");
  expect(html).toContain("Build &lt;sales&gt; systems");
  expect(html).toContain("This annoys me");
  for (const call of ["APPLY", "STRETCH", "MAYBE", "SKIP"]) expect(html).toContain(`value="${call}" aria-label="${call}"`);
});

test("a card for a posting outside the sample, or twice, is refused", () => {
  const db = navigator();
  expect(cardProblems(db, { batch: 2, cards: [card(1, "APPLY"), card(1, "SKIP"), card(9, "MAYBE")] })).toEqual(["posting 1 is in the batch twice", "posting 9 is not in the market sample"]);
  expect(() => buildPage(db, { batch: 2, cards: [card(9, "MAYBE")] }, ck)).toThrow(/not in the market sample/);
});

test("save records each card and makes a prospect Application only for an APPLY pick, reusing one with the same link", () => {
  const db = navigator();
  const plan = saveBatch(db, cards, answers(), NOW);
  expect(plan.reviews.map((r) => r.application)).toEqual(["new", 10, null]);
  const rows = db.query("SELECT posting_id, claude_call, seeker_call, rank, call_shown_first, application_id, note, claude_read FROM market_review ORDER BY posting_id").all() as any[];
  expect(rows.map(({ claude_read, ...r }) => r)).toEqual([
    { posting_id: 1, claude_call: "APPLY", seeker_call: "APPLY", rank: 1, call_shown_first: 0, application_id: 11, note: null },
    { posting_id: 2, claude_call: "MAYBE", seeker_call: "APPLY", rank: 2, call_shown_first: 0, application_id: 10, note: null },
    { posting_id: 3, claude_call: "SKIP", seeker_call: "SKIP", rank: 3, call_shown_first: 0, application_id: null, note: "too junior" },
  ]);
  expect(JSON.parse(rows[0].claude_read)).toMatchObject({ reason: "reason 1", knockout: "none" });
  expect(db.query("SELECT job_url, company, status, ats, source, created_at FROM applications WHERE id = 11").get()).toEqual({ job_url: "https://jobs.ashbyhq.com/hone/1", company: "Hone", status: "prospect", ats: "Ashby", source: "market sample", created_at: NOW });
  expect(db.query("SELECT count(*) AS n FROM posting_share").get()).toEqual({ n: 0 });
  expect(() => saveBatch(db, cards, answers(), NOW)).toThrow(/already saved/);
});

test("save refuses tied or partial ranks, a missing answer, and a batch mismatch, writing nothing", () => {
  const db = navigator();
  expect(planSave(db, cards, answers([{}, { rank: 1 }])).problems).toEqual(["ranks must be 1 to 3, each once"]);
  expect(planSave(db, cards, { batch: 2, jobs: answers().jobs.slice(0, 2) }).problems).toContain("posting 3 has no answer");
  expect(planSave(db, cards, { ...answers(), batch: 3 }).problems).toContain("answers are for batch 3, cards for batch 2");
  expect(() => saveBatch(db, cards, answers([{}, { rank: 1 }]), NOW)).toThrow(/ranks/);
  expect(db.query("SELECT count(*) AS n FROM market_review").get()).toEqual({ n: 0 });
  expect(planSave(db, cards, answers([{ rank: null }, { rank: null }, { rank: null }])).problems).toEqual([]);
});

test("batch 1's shape (call shown first, a want, no rank) saves too, and its Resume answers seed later batches", () => {
  const db = navigator();
  saveBatch(db, { batch: 1, callShownFirst: true, cards: [card(1, "APPLY")] }, { batch: 1, jobs: [{ id: 1, seekerCall: "APPLY", why: [], rank: null, want: 2, resumeCheck: [{ need: 10, mine: "resume", you: "right", line: "Pipedrive admin" }] }] }, NOW);
  expect(db.query("SELECT call_shown_first, want, rank FROM market_review").get()).toEqual({ call_shown_first: 1, want: 2, rank: null });
  expect(earlierDecisions(db, 2)).toEqual({ "crm-admin|resume": { status: "resume", value: "right", job: "Hone" } });
  expect(earlierDecisions(db, 1)).toEqual({});
});

test("a batch or posting number that isn't a whole number is refused, and a '<' in earlier answers can't close the page's script", () => {
  const db = navigator();
  expect(cardProblems(db, { batch: "2;alert(1)" as unknown as number, cards: [card(1, "APPLY")] })).toEqual(['batch "2;alert(1)" is not a whole number from 1']);
  expect(cardProblems(db, { batch: 2, cards: [{ ...card(1, "APPLY"), id: "1" as unknown as number }] })).toEqual(['posting id "1" is not a whole number']);
  db.exec("UPDATE market_posting SET company = '</script><b>x' WHERE id = 1");
  saveBatch(db, { batch: 1, callShownFirst: true, cards: [card(1, "APPLY")] }, { batch: 1, jobs: [{ id: 1, seekerCall: "APPLY", why: [], rank: null, resumeCheck: [{ need: 10, mine: "resume", you: "right", line: "x" }] }] }, NOW);
  const html = buildPage(db, { batch: 2, cards: [card(3, "SKIP")] }, ck);
  expect(html).toContain("\\u003c/script>\\u003cb>x");
  expect(html).not.toContain("</script><b>x");
});
