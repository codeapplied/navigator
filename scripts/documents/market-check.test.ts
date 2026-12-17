// Tests for scripts/documents/market-check.ts: sorting a posting's asked lines
// against the Base Resume and the Portfolio.
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ON_RESUME, makeCheck, makeWhyOut, resumeContent } from "./market-check";

const REPO = join(import.meta.dir, "../..");

test("every ON_RESUME fragment is printed on the current international Base Resume", () => {
  const { text } = resumeContent(JSON.parse(readFileSync(join(REPO, "data/resumes/current/Navaneeth-Joypal-Resume-G.json"), "utf8")));
  const gone = Object.entries(ON_RESUME).filter(([, [, line]]) => !text.includes(line)).map(([code]) => code);
  expect(gone).toEqual([]);
});

test("resumeContent collects printed lines and cited Facts from nested sections", () => {
  const { text, cited } = resumeContent({ sections: [{ text: "Summary", facts: [1] }, { roles: [{ items: ["Built X", { text: "Ran Y", facts: [2, 3] }] }] }] });
  expect(text.split(" \n ")).toEqual(["Summary", "Built X", "Ran Y"]);
  expect([...cited].sort()).toEqual([1, 2, 3]);
});

const facts = new Map([
  [9, "Merged duplicate organizations in Pipedrive"],
  [18, "Wrote the CRM field guide in Notion"],
  [320, "Wrote SOPs and trained reps on the new process"],
  [103, "Sold solar panels door to door"],
]);
const check = makeCheck({ resumeText: "Audited all 222 Pipedrive CRM fields with Python", cited: new Set([9]), facts });

test("a shown code with its tool on the Resume is on the Resume, with the Resume line", () => {
  // #1166: crm-admin is now only hinted (the Skills line), so a shown code (level 2) stands in.
  expect(check("gtm-automation", "Own Pipedrive data quality")).toMatchObject({ status: "resume", evidence: ON_RESUME["gtm-automation"][1] });
});

test("a tool asked that is nowhere is missing, even when the skill is shown", () => {
  const c = check("crm-admin", "Salesforce administration");
  expect(c.status).toBe("missing");
  expect(c.tools).toEqual([{ name: "salesforce", where: "none" }]);
});

test("a tool only the Portfolio has makes the line silently ignored, offering uncited Facts", () => {
  const c = check("crm-admin", "Keep Notion databases tidy");
  expect(c.status).toBe("silent");
  expect(c.facts).toEqual([18]); // 9 is cited on the Resume, so it isn't offered
});

test("an unshown code with Portfolio Facts is silent; with none it is missing", () => {
  expect(check("process-sops", "Write SOPs for the sales team").facts).toEqual([320]);
  expect(check("paid-acquisition", "Run Meta campaigns").status).toBe("missing");
});

test("whyOut names a Claim limit tied to the Fact's Experience, not only one on the Fact", async () => {
  const { Database } = await import("bun:sqlite");
  const { createSchema, COMPETENCY_SEED_SQL } = await import("../portfolio/schema");
  const db = new Database(":memory:");
  createSchema(db);
  db.exec(COMPETENCY_SEED_SQL);
  db.exec("INSERT INTO experience (kind, org, title) VALUES ('job','Elocity','MT')");
  db.exec("INSERT INTO chunk (experience_id, raw_text) VALUES (1, 'words')");
  db.exec("INSERT INTO readback (chunk_id, confirmed_at) VALUES (1, '2026-09-24T00:00:00Z')");
  db.exec("INSERT INTO fact (statement, ownership, happened_precision, status, readback_id) VALUES ('Built a deck.', 'solo', 'within_experience', 'confirmed', 1)");
  db.exec("INSERT INTO fact_source (fact_id, chunk_id, quote) VALUES (1, 1, 'Built a deck.')");
  db.exec("INSERT INTO claim_limit (experience_id, subject, must_not_say, status, readback_id) VALUES (1, 'Deck', 'that the job seeker wrote it', 'confirmed', 1)");
  const why = makeWhyOut({ review_choices: [], requirement_map: [] }, db)(1);
  expect(why.some((w) => w.includes('claim limit "Deck"'))).toBe(true);
});
