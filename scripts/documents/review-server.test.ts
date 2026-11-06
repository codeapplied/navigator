// Tests for scripts/documents/review-server.ts: the three-question Resume review (#808).
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Finding } from "../../resume/verify";
import { CONTENT, PLAN } from "./review-lines.test";
import { ANSWERS_FILE, PLAN_FILE, askedLines, handle, loadReview, renderPage, view, type Deps, type Review } from "./review-server";

let folder: string;
let findings: Finding[];
const deps: Deps = {
  findings: () => findings,
  title: () => "Joypal Navaneeth Bhukya – Resume",
  sources: (facts) => facts.map((f) => ({ fact: `Fact ${f}`, quote: `quote ${f}` })),
  now: () => "2026-11-06T09:00:00Z",
};
const files = ["I", "G"];
function setup(plan = PLAN) {
  for (const m of files) {
    writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.json`), JSON.stringify(CONTENT));
    writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.pdf`), `%PDF fake ${m}`);
  }
  writeFileSync(join(folder, PLAN_FILE), JSON.stringify(plan));
  return loadReview(folder, deps);
}
const post = (r: Review, path: string, body: unknown) => handle(r, new Request(`http://x${path}`, { method: "POST", body: JSON.stringify(body) }));
const get = (r: Review, path: string) => handle(r, new Request(`http://x${path}`));
// The page's id (q1, q2, ...) of a plan line.
const q = (r: Review, planId: string) => `q${askedLines(r).findIndex((l) => l.id === planId) + 1}`;
const markAll = async (r: Review, mark = "true") => {
  for (const l of askedLines(r)) await post(r, "/api/mark", { id: q(r, l.id), mark, note: mark === "true" ? "" : "fix" });
};
const press = () => JSON.parse(readFileSync(join(folder, "approval.json"), "utf8"));

let log: ReturnType<typeof spyOn>;
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), "review-server-"));
  findings = [];
  log = spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  rmSync(folder, { recursive: true, force: true });
  log.mockRestore();
});
const said = () => log.mock.calls.map((c: unknown[]) => String(c[0]));

describe("loadReview", () => {
  test("refuses a plan that fails the coverage check", () => {
    expect(() => setup({ ...PLAN, lines: PLAN.lines.slice(0, 1) })).toThrow(/coverage check/);
  });
  test("drops findings Claude accepted, keeps the rest", () => {
    findings = [
      { check: "missing-hedge", where: "summary", message: "hedge it" },
      { check: "claim-limit-prose", where: "experience: Acme, bullet 2", message: "check by hand" },
    ];
    const r = setup({ ...PLAN, accepted: [{ check: "claim-limit-prose", where: "experience: Acme, bullet 2", why: "read: within limit 1" }] });
    expect(r.drafts[0].findings.map((f) => f.check)).toEqual(["missing-hedge"]);
    expect(r.drafts.map((d) => d.sendAs)).toEqual(["Navaneeth-Joypal-Resume-I.pdf", "Navaneeth-Joypal-Resume-G.pdf"]);
  });
});

describe("nothing of Claude's shows before the job seeker answers", () => {
  test("the aim and the planted line stay off the page and out of the view until answered", async () => {
    const r = setup();
    const html = renderPage(r);
    expect(html).not.toContain("GTM engineer");
    expect(html).not.toContain("the CRM audit");
    expect(html).not.toContain(PLAN.planted!.truth);
    expect(html).not.toContain(PLAN.planted!.sentence); // lines come from /api/view, by place only
    const v0 = view(r);
    expect(v0.aim).toBeNull();
    expect(v0.lines.map((l) => l.id)).toEqual(["q1", "q2", "q3", "q4"]);
    expect(JSON.stringify(v0)).not.toMatch(/"(l\d|p1)"/);
    expect(JSON.stringify(v0)).not.toContain("planted\":{");
    await post(r, "/api/first-look", { job: "a GTM engineer", remember: "222 fields" });
    expect(view(r).aim).toEqual({ role: "GTM engineer", remember: "the CRM audit" });
    expect(view(r).planted).toBeNull();
    await markAll(r);
    expect(view(r).planted).toEqual({ id: q(r, "p1"), truth: PLAN.planted!.truth, caught: false });
  });
  test("the planted line is mixed in and stays put across reloads", () => {
    const r = setup();
    const ids = askedLines(r).map((l) => l.id);
    expect(ids).toHaveLength(4);
    expect(ids).toContain("p1");
    expect(askedLines(setup()).map((l) => l.id)).toEqual(ids);
  });
});

describe("steps", () => {
  test("step 2 waits for step 1; a not quite needs a sentence", async () => {
    const r = setup();
    expect((await post(r, "/api/mark", { id: q(r, "l1"), mark: "true" })).status).toBe(409);
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    expect((await post(r, "/api/first-look", { job: "x", remember: "y" })).status).toBe(409);
    expect((await post(r, "/api/mark", { id: q(r, "l1"), mark: "no" })).status).toBe(400);
    expect((await post(r, "/api/mark", { id: q(r, "l1"), mark: "no", note: "It was 220." })).status).toBe(200);
    expect(said()).toContain("review: line l1 no · It was 220. · experience: Acme, bullet 1");
  });
  test("answers survive a restart; a rewritten line is asked again", async () => {
    const r = setup();
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    await markAll(r);
    expect(JSON.parse(readFileSync(join(folder, ANSWERS_FILE), "utf8")).marks.l1.mark).toBe("true");
    const changed = structuredClone(CONTENT) as any;
    changed.sections[1].entries[0].bullets[1].text = "Owned the tender search end to end.";
    const plan = structuredClone(PLAN);
    plan.lines[1].line = plan.lines[1].sentence = "Owned the tender search end to end.";
    for (const m of files) writeFileSync(join(folder, `Navaneeth-Joypal-Resume-${m}-draft.json`), JSON.stringify(changed));
    writeFileSync(join(folder, PLAN_FILE), JSON.stringify(plan));
    const again = loadReview(folder, deps);
    expect(view(again).firstLook?.job).toBe("x");
    expect(view(again).lines.filter((l) => !l.mark).map((l) => l.id)).toEqual([q(again, "l2")]);
  });
  test("the planted line caught, and the event line Claude reads", async () => {
    const r = setup();
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    for (const l of askedLines(r)) await post(r, "/api/mark", l.id === "p1" ? { id: q(r, "p1"), mark: "no", note: "I led no team." } : { id: q(r, l.id), mark: "true" });
    expect(view(r).planted?.caught).toBe(true);
    expect(said()).toContain(`review: planted line p1 (${q(r, "p1")}) caught · false alarms 0`);
  });
  test("a source quote is one tap away, the planted line's too", async () => {
    const r = setup();
    expect(await (await get(r, `/api/source/${q(r, "l1")}`)).json()).toEqual([{ fact: "Fact 2", quote: "quote 2" }]);
    expect(await (await get(r, `/api/source/${q(r, "p1")}`)).json()).toEqual([{ fact: "Fact 5", quote: "quote 5" }]);
  });
});

describe("send", () => {
  const pdfsOf = (r: Review) => JSON.parse(JSON.parse(renderPage(r).match(/const PRESS = (".*?");\n/)![1]));
  test("shut until every step is done and the machine checks pass", async () => {
    findings = [{ check: "missing-hedge", where: "summary", message: "hedge it" }];
    const r = setup();
    expect(view(r).send.waiting).toEqual(["step 1", "3 lines in step 2 not yet true", "step 2", "machine checks"]);
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    await markAll(r);
    expect((await post(r, "/api/send", { pdfs: pdfsOf(r) })).status).toBe(409);
    expect(existsSync(join(folder, "approval.json"))).toBe(false);
  });
  test("a line still not quite keeps it shut", async () => {
    const r = setup();
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    await markAll(r, "not quite");
    expect(view(r).send.waiting).toEqual(["3 lines in step 2 not yet true"]);
  });
  test("writes the press for exactly the files the page was drawn with", async () => {
    const r = setup();
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    await markAll(r);
    const res = await post(r, "/api/send", { pdfs: pdfsOf(r) });
    expect(res.status).toBe(200);
    expect(press()).toEqual({ pdfs: pdfsOf(r), pressedAt: "2026-11-06T09:00:00Z" });
    expect(press().pdfs.map((p: any) => [p.name, p.json.name])).toEqual([
      ["Navaneeth-Joypal-Resume-I-draft.pdf", "Navaneeth-Joypal-Resume-I-draft.json"],
      ["Navaneeth-Joypal-Resume-G-draft.pdf", "Navaneeth-Joypal-Resume-G-draft.json"],
    ]);
  });
  test("refuses a stale page and a Draft rebuilt after the page opened", async () => {
    const r = setup();
    await post(r, "/api/first-look", { job: "x", remember: "y" });
    await markAll(r);
    const stale = pdfsOf(r).map((p: any) => ({ ...p, sha256: "0".repeat(64) }));
    expect((await post(r, "/api/send", { pdfs: stale })).status).toBe(409);
    writeFileSync(join(folder, "Navaneeth-Joypal-Resume-G-draft.pdf"), "%PDF rebuilt");
    const res = await post(r, "/api/send", { pdfs: pdfsOf(r) });
    expect(res.status).toBe(409);
    expect((await res.json()).error).toContain("Navaneeth-Joypal-Resume-G-draft.pdf changed");
    expect(existsSync(join(folder, "approval.json"))).toBe(false);
  });
});

describe("the page", () => {
  test("small: no embedded files", () => {
    const html = renderPage(setup());
    expect(html).not.toContain("base64");
    expect(html.length).toBeLessThan(40_000);
  });
  test("carries the annoys button wired to the server, not to Lavish", () => {
    const html = renderPage(setup());
    expect(html).toContain("/api/annoys");
    expect(html).not.toContain("window.lavish");
  });
});

test("findings Claude accepted show at Send, with why", () => {
  findings = [{ check: "claim-limit-prose", where: "summary", message: "check by hand" }];
  const r = setup({ ...PLAN, accepted: [{ check: "claim-limit-prose", where: "summary", why: "no time-saved figure" }] });
  expect(view(r).send.accepted).toEqual([{ what: "claim-limit-prose · summary", why: "no time-saved figure" }]);
  expect(view(r).send.waiting).not.toContain("machine checks");
});

test("the planted score is kept from the reveal: a later mark is refused and changes nothing", async () => {
  const r = setup();
  await post(r, "/api/first-look", { job: "x", remember: "y" });
  await markAll(r);
  expect(view(r).planted?.caught).toBe(false);
  expect((await post(r, "/api/mark", { id: q(r, "p1"), mark: "no", note: "I led no team." })).status).toBe(409);
  expect(view(loadReview(folder, deps)).planted?.caught).toBe(false);
  expect(said().filter((l) => l.startsWith("review: planted"))).toHaveLength(1);
});
