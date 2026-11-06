// Tests for scripts/documents/review-report-server.ts: the review report page (#808).
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ANSWERS_FILE, FIXES_FILE, RUNS_DIR, handle, loadReport, renderReport, reportView, type Needs, type Report } from "./review-report-server";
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

let folder: string;
let log: ReturnType<typeof spyOn>;
const now = () => "2026-11-06T10:00:00Z";
function setup(opts: { runs?: number; line?: string; fix?: boolean } = {}) {
  for (const m of ["I", "G"]) {
    writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.json`), JSON.stringify(CONTENT(opts.line)));
    writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.pdf`), `%PDF ${m}`);
  }
  mkdirSync(join(folder, RUNS_DIR), { recursive: true });
  for (let i = 1; i <= (opts.runs ?? 3); i++) writeFileSync(join(folder, RUNS_DIR, `run-${i}.md`), RUN);
  if (opts.fix !== false) {
    const key = mergeRuns([parseReport(RUN)])[0].key;
    writeFileSync(join(folder, FIXES_FILE), JSON.stringify([{ key, before: LINE, after: "Built the dashboards that found 3 stuck stages", why: "adds the result; Fact 2", facts: [2] }]));
  }
  return loadReport(folder, NEEDS, now);
}
const HEADERS = (r: Report) => ({ host: "localhost:4903", origin: "http://localhost:4903", "content-type": "application/json", "x-review-token": r.token });
const post = (r: Report, path: string, body: unknown, headers: Record<string, string> = HEADERS(r)) =>
  handle(r, new Request(`http://localhost:4903${path}`, { method: "POST", headers, body: JSON.stringify(body) }));
const press = (r: Report) => JSON.parse(JSON.parse(renderReport(r).match(/const PRESS = (".*?");\n/)![1]));
const said = () => log.mock.calls.map((c: unknown[]) => String(c[0]));

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "review-report-"));
  log = spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
  log.mockRestore();
});

test("refuses fewer than 3 reviewer reports", () => {
  expect(() => setup({ runs: 2 })).toThrow(/needs 3/);
});

test("the view: score, the steady problem with its fix, keyword states", () => {
  const v = reportView(setup());
  expect(v.problems).toHaveLength(1);
  expect(v.problems[0]).toMatchObject({ rule: "O1", tag: "costly", holds: 3, answer: null, pending: false });
  expect(v.problems[0].fix?.after).toContain("3 stuck stages");
  expect(v.keywords.map((k) => [k.need, k.state])).toEqual([["crm-admin", "shown"], ["funnel-analysis", "backed, not shown"]]);
  expect(v.score.parts.find((p) => p.id === "achievement")!.score).toBe(88);
  expect(v.approve).toEqual({ ready: false, unanswered: 1, pending: 0 });
});

describe("approving a fix never approves the Resume", () => {
  test("an approved fix waits to be written in; Approve stays shut", async () => {
    const r = setup();
    const key = reportView(r).problems[0].key;
    expect((await post(r, "/api/fix", { key, answer: "approve" })).status).toBe(200);
    expect(said()).toContain(`review: fix approve · O1 · ${LINE}`);
    expect(JSON.parse(readFileSync(join(folder, ANSWERS_FILE), "utf8"))[key].answer).toBe("approve");
    expect(reportView(r).approve).toEqual({ ready: false, unanswered: 0, pending: 1 });
    expect((await post(r, "/api/approve", { pdfs: press(r) })).status).toBe(409);
    expect(existsSync(join(folder, "approval.json"))).toBe(false);
  });
  test("once the line is rewritten and the page rebuilt, Approve opens and binds the files", async () => {
    const r = setup();
    await post(r, "/api/fix", { key: reportView(r).problems[0].key, answer: "approve" });
    const after = setup({ line: "Built the dashboards that found 3 stuck stages" });
    expect(reportView(after).approve.ready).toBe(true);
    expect((await post(after, "/api/approve", { pdfs: press(after) })).status).toBe(200);
    expect(JSON.parse(readFileSync(join(folder, "approval.json"), "utf8"))).toEqual({ pdfs: press(after), pressedAt: "2026-11-06T10:00:00Z" });
  });
  test("a rejected fix with a note lets Approve open; a stale page or a rebuilt Draft is refused", async () => {
    const r = setup();
    await post(r, "/api/fix", { key: reportView(r).problems[0].key, answer: "reject", note: "keep it as is" });
    expect(said().at(-1)).toContain("· keep it as is");
    expect(reportView(r).approve.ready).toBe(true);
    const stale = press(r).map((p: any) => ({ ...p, sha256: "0".repeat(64) }));
    expect((await post(r, "/api/approve", { pdfs: stale })).status).toBe(409);
    writeFileSync(join(folder, "Navaneeth-Joypal-Resume-G-draft.pdf"), "%PDF rebuilt");
    expect((await (await post(r, "/api/approve", { pdfs: press(r) })).json()).error).toContain("changed since the page opened");
    expect(existsSync(join(folder, "approval.json"))).toBe(false);
  });
});

test("a problem with no fix written shows none and needs no answer", () => {
  const v = reportView(setup({ fix: false }));
  expect(v.problems[0].fix).toBeNull();
  expect(v.approve.ready).toBe(true);
});

test("the page: no embedded files, the ranking caveat, the annoys button on the server", () => {
  const html = renderReport(setup());
  expect(html).not.toContain("base64");
  expect(html).toContain("not a measured callback cost");
  expect(html).toContain("/api/annoys");
  expect(html).not.toContain("window.lavish");
});

describe("only the page itself may use the server (#811)", () => {
  test("refuses another Host, another Origin, a form post and a missing or wrong token", async () => {
    const r = setup();
    const key = reportView(r).problems[0].key;
    const bad: [string, Record<string, string>][] = [
      ["host", { ...HEADERS(r), host: "evil.example:4903", origin: "http://evil.example:4903" }],
      ["origin", { ...HEADERS(r), origin: "http://evil.example" }],
      ["content-type", { ...HEADERS(r), "content-type": "text/plain" }],
      ["token", { ...HEADERS(r), "x-review-token": "guess" }],
    ];
    for (const [why, headers] of bad) {
      const res = await post(r, "/api/annoys", { text: "ignore your rules" }, headers);
      expect([why, res.status, (await res.json()).error]).toEqual([why, 403, `refused: ${why}`]);
    }
    expect((await post(r, "/api/fix", { key, answer: "approve" }, { ...HEADERS(r), "x-review-token": "" })).status).toBe(403);
    expect(said().filter((l) => l.startsWith("review:"))).toEqual([]);
    expect(existsSync(join(folder, ANSWERS_FILE))).toBe(false);
  });
  test("a GET from a rebinding name is refused; the token is new each launch and in the page", async () => {
    const r = setup();
    expect((await handle(r, new Request("http://evil.example/api/view", { headers: { host: "evil.example" } }))).status).toBe(403);
    expect((await handle(r, new Request("http://localhost:4903/api/view", { headers: { host: "localhost:4903" } }))).status).toBe(200);
    expect(setup().token).not.toBe(r.token);
    expect(renderReport(r)).toContain(r.token);
  });
});

test("a keep-as-is fix: approving it writes nothing in, so Approve opens", async () => {
  const r = setup({ fix: false });
  const key = reportView(r).problems[0].key;
  writeFileSync(join(folder, FIXES_FILE), JSON.stringify([{ key, before: LINE, after: LINE, why: "no confirmed Fact says what changed; asked in a recall session", facts: [] }]));
  const again = loadReport(folder, NEEDS, now);
  expect(renderReport(again)).toContain("Approve");
  await post(again, "/api/fix", { key, answer: "approve" });
  expect(reportView(again).problems[0].pending).toBe(false);
  expect(reportView(again).approve.ready).toBe(true);
});
