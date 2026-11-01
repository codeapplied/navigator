// Tests for scripts/documents/market-tags.ts: the tag page (#715) and saving the
// job seeker's tags.
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { JOB_NEEDS_SQL, MARKET_SQL } from "./schema";
import { buildPage, planSave, proposalProblems, saveTags, type AnswersFile, type ProposalsFile } from "./market-tags";

function navigator(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const s of JOB_NEEDS_SQL) db.exec(s);
  for (const s of MARKET_SQL) db.exec(s);
  db.exec("INSERT INTO market_code (code, meaning, added_at) VALUES ('crm-admin', 'runs the <CRM>', '2026-10-31T00:00:00Z'), ('years', 'years asked', '2026-10-31T00:00:00Z'), ('shift', 'hours', '2026-10-31T00:00:00Z')");
  return db;
}

const proposals: ProposalsFile = {
  proposals: [
    { code: "crm-admin", tag: "strength", proof: "13 right <b>", basis: "batch" },
    { code: "years", tag: "knockout", proof: "~5 months vs 3+", mixed: "STRETCH at 1–2", basis: "batch" },
    { code: "shift", tag: "strength", proof: "night work OK", basis: "brief" },
  ],
};
const answers = (over: Partial<AnswersFile["tags"][number]>[] = []): AnswersFile => ({
  tags: [{ code: "crm-admin", tag: "strength" }, { code: "years", tag: "knockout" }, { code: "shift", tag: "closable_gap" }].map((t, i) => ({ ...t, ...over[i] })),
});

test("the page lists every code with Claude's proposal, escapes text, and keeps Send off until all are decided", () => {
  const html = buildPage(navigator(), proposals);
  expect(html).toContain("runs the &lt;CRM&gt;");
  expect(html).toContain("13 right &lt;b&gt;");
  expect(html).toContain('id="send" class="btn btn-primary" type="submit" disabled');
  expect(html.match(/class="code card/g)?.length).toBe(3);
  expect(html).toContain("Closable gap");
});

test("a proposals file must cover every code once, with a valid tag and a proof", () => {
  const db = navigator();
  expect(proposalProblems(db, proposals)).toEqual([]);
  const bad = { proposals: [{ ...proposals.proposals[0], tag: "maybe" }, proposals.proposals[0], { code: "nope", tag: "strength", proof: "", basis: "none" }] } as unknown as ProposalsFile;
  const p = proposalProblems(db, bad).join("\n");
  expect(p).toContain("bad tag maybe");
  expect(p).toContain("crm-admin twice");
  expect(p).toContain("unknown code nope");
  expect(p).toContain("nope: no proof");
  expect(p).toContain("no proposal for years");
  expect(() => buildPage(db, bad)).toThrow();
});

test("save writes only the tag, all or nothing, and notes a change from Claude's proposal", () => {
  const db = navigator();
  const plan = saveTags(db, proposals, answers());
  expect(plan.changes.find((c) => c.code === "shift")).toMatchObject({ tag: "closable_gap", claude: "strength", changed: true });
  expect(db.query("SELECT count(*) AS n FROM market_code WHERE tag IS NULL").get()).toEqual({ n: 0 });
  expect(db.query("SELECT meaning FROM market_code WHERE code = 'years'").get()).toEqual({ meaning: "years asked" });
});

test("save refuses a missing, empty, unknown, repeated or bad answer, and a code already tagged", () => {
  const db = navigator();
  const refuse = (a: AnswersFile) => expect(() => saveTags(db, proposals, a)).toThrow();
  refuse({ tags: answers().tags.slice(0, 2) });
  refuse(answers([{}, {}, { tag: "" }]));
  refuse(answers([{}, {}, { tag: "weakness" }]));
  refuse({ tags: [...answers().tags, { code: "nope", tag: "strength" }] });
  refuse({ tags: [...answers().tags, { code: "years", tag: "strength" }] });
  expect(db.query("SELECT count(*) AS n FROM market_code WHERE tag IS NULL").get()).toEqual({ n: 3 });
  saveTags(db, proposals, answers());
  expect(planSave(db, proposals, answers()).problems.join("\n")).toContain("already tagged");
});
