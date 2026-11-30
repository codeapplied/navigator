// Tests for scripts/job-needs/job-needs.ts: the job-needs tally from target-family postings and Shares (#234, #717).
import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { APPLICATIONS_SQL, JOB_NEEDS_SQL, MARKET_SQL, NEED_DROPPED_SQL } from "../documents/schema";
import { addShare, cutoff, dropNeed, formatTally, moveWording, regroup, tally, TARGET_FAMILIES, type ShareInput } from "./job-needs";

const NOW = "2026-10-16T10:00:00Z";
const CODES = ["Salesforce", "SQL", "Clay", "HubSpot", "CRM", "Data", "Dashboards"];
const TARGET = TARGET_FAMILIES[0];

function freshDb(): Database {
  const db = new Database(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  db.exec(APPLICATIONS_SQL);
  for (const sql of JOB_NEEDS_SQL) db.exec(sql);
  for (const sql of MARKET_SQL) db.exec(sql);
  db.exec(NEED_DROPPED_SQL);
  for (const c of CODES) db.query("INSERT INTO market_code (code, meaning, added_at) VALUES (?, ?, ?)").run(c, c, NOW);
  return db;
}

function url(company: string, ...needs: string[]): ShareInput {
  return { kind: "url", source: `https://jobs.example/${company}`, company, needs: needs.map((n) => ({ wording: `${n} (as ${company} says it)`, need: n })) };
}

function market(db: Database, company: string, family: string, codes: string[], shareId: number | null = null): number {
  const { id } = db
    .query(`INSERT INTO market_posting (url, feed, company, job_title, family, market, posting_text, share_id, pulled_at)
            VALUES (?, ?, ?, 'Job', ?, 'india', 'text', ?, ?) RETURNING id`)
    .get(`https://feed.example/${company}`, shareId ? "share" : "ashby", company, family, shareId, NOW) as { id: number };
  for (const c of codes) db.query("INSERT INTO market_need (posting_id, kind, wording, code) VALUES (?, 'must', ?, ?)").run(id, `${c} at ${company}`, c);
  return id;
}

test("cutoff is 20% of postings, never under 2", () => {
  expect(cutoff(0)).toBe(2);
  expect(cutoff(5)).toBe(2);
  expect(cutoff(10)).toBe(2);
  expect(cutoff(11)).toBe(3);
  expect(cutoff(20)).toBe(4);
});

test("a need on 2 of 10 shares is on the list, a need on 1 is rare", () => {
  const db = freshDb();
  addShare(db, url("A", "Salesforce", "SQL"), NOW);
  addShare(db, url("B", "Salesforce"), NOW);
  for (const c of ["C", "D", "E", "F", "G", "H", "I", "J"]) addShare(db, url(c, "Clay"), NOW);
  const t = tally(db);
  expect(t.shares).toBe(10);
  expect(t.ready).toBe(true);
  expect(t.onList.map((c) => [c.need, c.count])).toEqual([["Clay", 8], ["Salesforce", 2]]);
  expect(t.rare.map((c) => c.need)).toEqual(["SQL"]);
});

test("target-family market postings count; other families don't, unless the posting is a Share", () => {
  const db = freshDb();
  market(db, "T1", TARGET, ["Clay", "SQL"]);
  market(db, "T2", TARGET, ["Clay"]);
  market(db, "Other", "BDR / outbound", ["Clay", "Salesforce"]);
  const shareId = addShare(db, url("S", "HubSpot"), NOW);
  market(db, "S", "BDR / outbound", ["Salesforce"], shareId);
  addShare(db, url("Plain", "Salesforce"), NOW);
  const t = tally(db);
  expect(t.postings).toBe(4); // T1, T2, the sampled Share S once, Plain
  expect(t.shares).toBe(2);
  expect(t.onList.map((c) => [c.need, c.count])).toEqual([["Clay", 2], ["Salesforce", 2]]);
  expect(t.rare.map((c) => c.need)).toEqual(["SQL"]); // S's own HubSpot group is not counted: it counts by its codes
  expect(tally(db, ["BDR / outbound"]).postings).toBe(3);
});

test("job terms in the market sample are left out", () => {
  const db = freshDb();
  const id = market(db, "T1", TARGET, ["SQL"]);
  db.query("INSERT INTO market_need (posting_id, kind, wording, code) VALUES (?, 'term', 'Bengaluru office', 'Data')").run(id);
  market(db, "T2", TARGET, ["SQL"]);
  expect(tally(db).onList.map((c) => c.need)).toEqual(["SQL"]);
  expect(tally(db).rare).toEqual([]);
});

test("a need that isn't a market code is refused", () => {
  const db = freshDb();
  expect(() => addShare(db, url("A", "Excel"), NOW)).toThrow("not a market_code code: Excel");
  expect(tally(db).shares).toBe(0);
});

test("a mention counts and is marked", () => {
  const db = freshDb();
  addShare(db, url("A", "SQL"), NOW);
  addShare(db, { kind: "mention", source: "saw a RevOps role asking for SQL", needs: [{ wording: "SQL", need: "SQL" }] }, NOW);
  const [sql] = tally(db).onList;
  expect(sql).toMatchObject({ need: "SQL", count: 2, mentions: 1 });
  expect(formatTally(tally(db))).toContain("2 of 2, 1 by mention");
});

test("two wordings of one need on the same posting count once", () => {
  const db = freshDb();
  addShare(db, { ...url("A"), needs: [{ wording: "Salesforce admin", need: "Salesforce" }, { wording: "SFDC reports", need: "Salesforce" }] }, NOW);
  const [sf] = tally(db).rare;
  expect(sf.count).toBe(1);
  expect(sf.wordings).toEqual(["Salesforce admin", "SFDC reports"]);
});

test("regroup moves wordings in Shares and the market sample, and the saved wording can't be edited", () => {
  const db = freshDb();
  addShare(db, { ...url("A"), needs: [{ wording: "HubSpot workflows", need: "HubSpot" }] }, NOW);
  market(db, "T", TARGET, ["HubSpot"]);
  addShare(db, url("B", "CRM"), NOW);
  expect(regroup(db, "HubSpot", "CRM")).toBe(2);
  expect(tally(db).onList.map((c) => [c.need, c.count])).toEqual([["CRM", 3]]);
  expect(() => db.exec("UPDATE posting_need SET wording = 'x'")).toThrow("never edited");
  expect(() => regroup(db, "CRM", "not-a-code")).toThrow();
  expect(tally(db).onList.map((c) => c.need)).toEqual(["CRM"]);
});

test("a share is refused with no needs, or as a url without a link", () => {
  const db = freshDb();
  expect(() => addShare(db, { kind: "screenshot", source: "LinkedIn post", needs: [] }, NOW)).toThrow("at least one need");
  expect(() => addShare(db, { kind: "url", source: "Razorpay page", needs: [{ wording: "SQL", need: "SQL" }] }, NOW)).toThrow("needs a link");
  expect(tally(db).shares).toBe(0);
});

test("the table links url postings and names the others by kind", () => {
  const db = freshDb();
  addShare(db, url("Acme", "Clay"), NOW);
  addShare(db, { kind: "screenshot", source: "LinkedIn post by a founder", company: "Beta", needs: [{ wording: "Clay tables", need: "Clay" }] }, NOW);
  market(db, "Gamma", TARGET, ["Clay"]);
  const out = formatTally(tally(db));
  expect(out).toContain("[Gamma](https://feed.example/Gamma), [Acme](https://jobs.example/Acme) (share), Beta (screenshot)");
  expect(out).toContain("3 postings (1 from the target families, 2 shares)");
  expect(out).toContain("Shown for review at 10.");
});

test("move splits one wording out of a group", () => {
  const db = freshDb();
  addShare(db, { ...url("A"), needs: [{ wording: "SQL", need: "Data" }, { wording: "Looker dashboards", need: "Data" }] }, NOW);
  expect(moveWording(db, "Looker dashboards", "Dashboards")).toBe(1);
  expect(tally(db).rare.map((c) => c.need).sort()).toEqual(["Dashboards", "Data"]);
});

test("regroup and move refuse a name off the code list, even for a Share-only need", () => {
  const db = freshDb();
  addShare(db, url("A", "SQL"), NOW);
  expect(() => regroup(db, "SQL", "Sqll")).toThrow("not a market_code code: Sqll");
  expect(() => moveWording(db, "SQL (as A says it)", "Sqll")).toThrow("not a market_code code: Sqll");
  expect(tally(db).rare.map((c) => c.need)).toEqual(["SQL"]);
});

test("a dropped need leaves the list and shows under Not aimed at; Shares and counts stay", () => {
  const db = freshDb();
  addShare(db, url("a", "SQL", "CRM"), NOW);
  addShare(db, url("b", "SQL", "CRM"), NOW);
  expect(tally(db).onList.map((c) => c.need).sort()).toEqual(["CRM", "SQL"]);
  expect(dropNeed(db, "CRM", NOW)).toBe(true);
  expect(dropNeed(db, "CRM", NOW)).toBe(false);
  const t = tally(db);
  expect(t.onList.map((c) => c.need)).toEqual(["SQL"]);
  expect(t.rare.map((c) => c.need)).toEqual([]);
  expect(t.dropped.map((c) => [c.need, c.count])).toEqual([["CRM", 2]]);
  expect((db.query("SELECT count(*) AS n FROM posting_need WHERE need = 'CRM'").get() as { n: number }).n).toBe(2);
  const text = formatTally(t);
  expect(text.indexOf("## Not aimed at")).toBeGreaterThan(text.indexOf("## Rare"));
  expect(text.split("## Not aimed at")[1]).toContain("| CRM |");
  expect(text.split("## Not aimed at")[0]).not.toContain("| CRM |");
});

test("dropping a need that is no market_code code is refused", () => {
  expect(() => dropNeed(freshDb(), "nonsense", NOW)).toThrow("not a market_code code");
});
