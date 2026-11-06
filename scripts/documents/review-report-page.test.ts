// Tests for scripts/documents/review-report-page.ts: the review report as a Lavish page (#808).
import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ANSWERS_FILE, FIXES_FILE, RUNS_DIR, approve, loadReport, pressOf, renderReport, reportView, saveAnswers, type Needs } from "./review-report-page";
import { mergeRuns, parseReport } from "./review-report";

const LINE = "Built BI dashboards and funnel reports for the reps";
const CONTENT = (line = LINE) => ({
  person: { name: "A", location: "B", email: "c@d.e", phone: "1", profiles: [] },
  sections: [
    { type: "summary", claim: { text: "Revenue operations builder.", facts: [1] } },
    { type: "experience", entries: [{ org: "Acme", title: "Analyst", dates: "2024", bullets: [{ text: line, facts: [2] }] }] },
  ],
});
const RUN = `Six-second read: a RevOps hire.

Flags
- O1 | "${LINE}" | no result

Passed: U1`;
const NEEDS: Needs = {
  onList: [{ need: "crm-admin", count: 12 }, { need: "funnel-analysis", count: 9 }],
  postings: 25,
  map: [
    { requirement: "crm-admin: run the CRM", verdict: "direct", facts: [2] },
    { requirement: "funnel-analysis: read the funnel", verdict: "direct", facts: [7] },
  ],
  mapFrom: "Base Resume #33, 2026-11-01",
};
const KEY = mergeRuns([parseReport(RUN)])[0].key;
const AT = "2026-11-06T10:00:00Z";

let folder: string;
function setup(opts: { runs?: number; line?: string; fix?: "change" | "keep" | "none" } = {}) {
  for (const m of ["I", "G"]) {
    writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.json`), JSON.stringify(CONTENT(opts.line)));
    writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.pdf`), `%PDF ${m}`);
  }
  mkdirSync(join(folder, RUNS_DIR), { recursive: true });
  for (let i = 1; i <= (opts.runs ?? 3); i++) writeFileSync(join(folder, RUNS_DIR, `run-${i}.md`), RUN);
  const fix = opts.fix ?? "change";
  if (fix !== "none") {
    const after = fix === "keep" ? LINE : "Built the dashboards that found 3 stuck stages";
    writeFileSync(join(folder, FIXES_FILE), JSON.stringify([{ key: KEY, before: LINE, after, why: "adds the result; Fact 2", facts: [2] }]));
  }
  return loadReport(folder, NEEDS);
}

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "review-report-"));
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
});

test("refuses fewer than 3 reviewer reports", () => {
  expect(() => setup({ runs: 2 })).toThrow(/needs 3/);
});

test("the view: score, the steady problem with its fix, keyword states", () => {
  const v = reportView(setup());
  expect(v.problems).toHaveLength(1);
  expect(v.problems[0]).toMatchObject({ rule: "O1", tag: "costly", holds: 3, answer: null, pending: false });
  expect(v.keywords.map((k) => [k.need, k.state])).toEqual([["crm-admin", "shown"], ["funnel-analysis", "backed, not shown"]]);
  expect(v.score.parts.find((p) => p.id === "achievement")!.score).toBe(88);
  expect(v.approve).toEqual({ ready: false, unanswered: 1, pending: 0 });
});

describe("answers from the page", () => {
  test("saved beside the Drafts, with the note", () => {
    const r = setup();
    expect(saveAnswers(r, { answers: [{ key: KEY, answer: "reject", note: "keep it  as is" }] }, AT)).toEqual([`reject · ${KEY} · keep it as is`]);
    expect(JSON.parse(readFileSync(join(folder, ANSWERS_FILE), "utf8"))[KEY]).toEqual({ answer: "reject", note: "keep it as is", at: AT });
    expect(reportView(loadReport(folder, NEEDS)).problems[0].answer?.answer).toBe("reject");
  });
  test("a key with no fix or an unknown answer is refused", () => {
    const r = setup();
    expect(() => saveAnswers(r, { answers: [{ key: "Z9:nothing", answer: "approve" }] }, AT)).toThrow(/no fix/);
    expect(() => saveAnswers(r, { answers: [{ key: KEY, answer: "maybe" }] }, AT)).toThrow(/not approve or reject/);
  });
});

describe("approving a fix never approves the Resume", () => {
  test("an approved fix waits to be written in, so approve refuses", () => {
    const r = setup();
    saveAnswers(r, { answers: [{ key: KEY, answer: "approve" }] }, AT);
    expect(reportView(r).approve).toEqual({ ready: false, unanswered: 0, pending: 1 });
    expect(() => approve(r, { pdfs: pressOf(r), pressedAt: AT })).toThrow(/1 approved fixes to write in/);
    expect(existsSync(join(folder, "approval.json"))).toBe(false);
  });
  test("once the line is rewritten and the page rebuilt, the press binds the files", () => {
    saveAnswers(setup(), { answers: [{ key: KEY, answer: "approve" }] }, AT);
    const after = setup({ line: "Built the dashboards that found 3 stuck stages" });
    expect(reportView(after).approve.ready).toBe(true);
    approve(after, { pdfs: pressOf(after), pressedAt: AT });
    expect(JSON.parse(readFileSync(join(folder, "approval.json"), "utf8"))).toEqual({ pdfs: pressOf(after), pressedAt: AT });
  });
  test("a press from an older page, or on a Draft rebuilt since, is refused", () => {
    const r = setup();
    saveAnswers(r, { answers: [{ key: KEY, answer: "reject" }] }, AT);
    const old = pressOf(r);
    expect(() => approve(r, { pdfs: old.map((p) => ({ ...p, sha256: "0".repeat(64) })), pressedAt: AT })).toThrow(/other files/);
    writeFileSync(join(folder, "Navaneeth-Joypal-Resume-G-draft.pdf"), "%PDF rebuilt");
    expect(() => approve(loadReport(folder, NEEDS), { pdfs: old, pressedAt: AT })).toThrow(/other files/);
    expect(existsSync(join(folder, "approval.json"))).toBe(false);
  });
  test("a keep-as-is fix: agreeing writes nothing in, so approve opens", () => {
    const r = setup({ fix: "keep" });
    saveAnswers(r, { answers: [{ key: KEY, answer: "approve" }] }, AT);
    expect(reportView(r).approve.ready).toBe(true);
    expect(renderReport(r)).toContain("keep the line as it is");
  });
  test("a problem with no fix written needs no answer", () => {
    expect(reportView(setup({ fix: "none" })).approve.ready).toBe(true);
  });
});

test("the page: Lavish prompts tagged fix-answers and approve, the annoys button, nothing embedded, the caveat, the press's hashes", () => {
  const r = setup();
  const html = renderReport(r);
  expect(html).toContain("tag: 'fix-answers'");
  expect(html).toContain("tag: 'approve'");
  expect(html).toContain("annoys-btn");
  expect(html).toContain('data-theme="emerald"');
  expect(html).not.toContain("base64");
  expect(html).toContain("not a measured callback cost");
  expect(html).toContain(r.drafts[0].pdfSha);
  expect(html).toMatch(/id="approve" disabled/);
});
