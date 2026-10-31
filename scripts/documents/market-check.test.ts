// Tests for scripts/documents/market-check.ts: sorting a posting's asked lines
// against the Base Resume and the Portfolio.
import { test, expect } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ON_RESUME, makeCheck, resumeContent } from "./market-check";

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
  expect(check("crm-admin", "Own Pipedrive data quality")).toMatchObject({ status: "resume", evidence: ON_RESUME["crm-admin"][1] });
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
