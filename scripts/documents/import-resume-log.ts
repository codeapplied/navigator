// One-off (Plan 4, Task 9): carries docs/resume-log.md's five entries into
// sent_document before the file is retired (spec decision 3). Each entry's
// markdown goes into note verbatim. Its claims and their Facts, Gaps,
// Requirement translations and Claim limits checked are transcribed into
// their columns. Facts aren't snapshotted: they may have changed since
// these builds, so a snapshot taken now would claim otherwise.
//
// Run once: bun scripts/documents/import-resume-log.ts
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readPdf } from "../../resume/build";
import { openNavigator, logDocument, type LimitChecked, type Translation } from "./log";

// The job seeker's answers (Task 9 Step 1). An "I don't know" keeps the default.
const SIGNZY_STATUS: "prospect" | "applied" = "prospect";
const SIGNZY_SENT_VERSION: 1 | 2 | 3 | 4 | null = null; // the build that went out, if known
const GTC_STATUS: "prospect" | "applied" = "prospect";
const GTC_JOB_URL: string | null = null;

const ROOT = join(import.meta.dir, "..", "..");
const IMPORTED_AT = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

type Claim = { text: string; facts: number[] };
type Entry = { heading: string; app: "signzy" | "gtc"; file: string; claims: Claim[]; gaps: string[]; translations: Translation[]; limits: LimitChecked[] };

const SIGNZY_GAPS = [
  "No Fact evidences digital outbound outreach (email/LinkedIn sequences, cold calling by phone); in-person field cold-pitching is the closest analog",
  "No experience with the named preferred tools (Salesforce, HubSpot, ZoomInfo, Apollo, LinkedIn Sales Navigator, Clay); only Pipedrive is evidenced",
  "No exposure to KYC/KYB/AML/Compliance or B2B SaaS/FinTech/RegTech/BFSI (all preferred)",
  "No evidence of working US business hours or with US-based prospects",
  "No Skills section: no skill_fact row links a skill to a confirmed Fact",
];
const EDUCATION: Claim[] = [
  { text: "MBA, IIM Udaipur (CGPA omitted per Claim limit 35)", facts: [201] },
  { text: "B.Tech/M.Tech, IIT Madras", facts: [203] },
];
const V1_CLAIMS: Claim[] = [
  { text: "Researched and enriched a 13,000-record dataset of Canadian B2B prospects...", facts: [3, 4, 5] },
  { text: "Maintained CRM data quality... 3 new pipelines in Pipedrive... single source of truth", facts: [6, 7, 9, 18] },
  { text: "Built a Canadian tender-discovery system spanning 5 procurement portals... roughly 3-4 reaching bid submission", facts: [10, 11, 23, 24, 26] },
  { text: "Extracted and synced CRM data programmatically via the Pipedrive API, using AI-assisted tooling...", facts: [8, 39] },
  { text: "Engaged roughly 150 new prospects (recalled)... 22 meetings and 2 orders, as one of two field interns", facts: [103, 104, 105, 109, 110, 111, 112, 113, 119] },
  { text: "Analyzed 5 direct competitors' positioning, messaging, and SEO signals... 10+ SKU Amazon catalogue", facts: [71, 72, 73, 87, 92, 93, 96] },
  ...EDUCATION,
];
const V1_LIMITS: LimitChecked[] = [
  { claimLimitId: 1, how: "no time-saved figure" },
  { claimLimitId: 2, how: "no claim the sales team used the tool's backend" },
  { claimLimitId: 5, how: "no win-rate or dollar figure" },
  { claimLimitId: 26, how: "framed as recollection, no computed rate" },
  { claimLimitId: 27, how: "didn't claim closing the orders" },
  { claimLimitId: 31, how: "credited as one of two interns" },
  { claimLimitId: 11, how: "no competitor named" },
  { claimLimitId: 17, how: "'10+', not an exact SKU count" },
  { claimLimitId: 35, how: "MBA CGPA omitted; the posting doesn't ask for GPA" },
];
const CULTURAL_CORE: Claim[] = [
  { text: "Led Cultural Core as sole organizer... delegating to 3 sub-teams... managing a budget of roughly ₹3 lakh (recalled)...", facts: [175, 177, 178] },
  { text: "Negotiated an in-kind sponsorship from Red Bull... while redesigning the event layout to cut costs.", facts: [179, 180] },
];
const V2_CLAIMS = [...V1_CLAIMS, ...CULTURAL_CORE];
const V3_CLAIMS = [
  ...V2_CLAIMS,
  { text: "Synthesized 10+ papers into a scoped M.Tech thesis on biodegradable-plastic 3D printing, then reframed it in jargon-light language for Product, Marketing, and Ops audiences.", facts: [149, 150, 155, 190] },
];

const ENTRIES: Entry[] = [
  { heading: "2026-09-23T15:44:13Z", app: "signzy", file: "gtm-outbound-associate-signzy_navaneeth_6369555936_20260923T154413Z.pdf", claims: V1_CLAIMS, gaps: SIGNZY_GAPS, translations: [], limits: V1_LIMITS },
  { heading: "2026-09-23T16:19:52Z", app: "signzy", file: "gtm-outbound-associate-signzy_navaneeth_6369555936_20260923T161952Z.pdf", claims: V2_CLAIMS, gaps: SIGNZY_GAPS, translations: [], limits: V1_LIMITS },
  {
    heading: "2026-09-24T01:26:16Z", app: "signzy", file: "gtm-outbound-associate-signzy_navaneeth_6369555936_20260924T012616Z.pdf", claims: V3_CLAIMS, gaps: SIGNZY_GAPS, translations: [],
    limits: [...V1_LIMITS, { claimLimitId: 33, how: "guards Fact 157 only, not cited; no Ch.5 figures or implied physical testing" }],
  },
  {
    heading: "2026-09-24T02:59:36Z", app: "gtc", file: "gtm-engineer-the-global-talent-co_navaneeth_6369555936_20260924T025936Z.pdf",
    claims: [
      { text: "Researched and identified decision-maker contacts across a 13,000-record Canadian B2B dataset, enriching Pipedrive records to hand a 4-person sales team outreach-ready targets.", facts: [3, 4, 5] },
      { text: "Orchestrated Pipedrive (CRM) inside a multi-tool automation stack — deduplicating records, launching 3 lead-source pipelines, and syncing data programmatically via its API and MCP tooling.", facts: [6, 7, 8, 9, 39] },
      { text: "Evaluated AI-assisted scraping against dedicated per-portal scrapers on field coverage, latency and cost, then built a tender-discovery system in one month, iterating across 3 generations to reach human-in-the-loop governance where every automated field is checked before it's trusted.", facts: [12, 13, 14, 17, 20, 41] },
      { text: "Used AI to help build the scrapers and generate tender summaries for bid prep — turning fully manual per-portal checking and hand-entry into one run covering discovery, extraction and CRM logging.", facts: [21, 37, 38] },
      { text: "Built a custom cost-floor pricing model for the Amazon catalog instead of using its native repricer, itemizing the full fee-plus-cost stack across pack sizes (1, 3, 5, 7), then set live prices on the real listings with the director's confirmation.", facts: [44, 45, 47, 49] },
      { text: "Ran a correlation analysis of scraped competitor keyword and Best-Seller-Rank data, producing one ranked keyword list that drove title-keyword and lead-claim decisions across every SKU in the product line.", facts: [93, 95, 96, 97] },
      ...EDUCATION,
      { text: "Led Cultural Core as sole organizer for RSD's closing cultural day, delegating to 3 sub-teams (infra, marketing, sponsorship) under one reporting line, and managing a roughly ₹3 lakh (recalled) budget across them.", facts: [175, 177, 178] },
      { text: "Negotiated an in-kind sponsorship from Red Bull and redesigned the event layout specifically to cut costs, for a 150-performer closing-day show.", facts: [179, 180, 181] },
    ],
    gaps: [
      "Partner closely with founders on growth strategy, experiments, and priorities",
      "Define how AI is used across the entire customer lifecycle",
      "Nice-to-have Zapier/Make/Airtable",
      "Nice-to-have startup or high-growth environment experience",
      "Architect and scale GTM systems across sales, marketing, and product (product not evidenced)",
      "Turn product and user data into actionable growth signals (adjacent only)",
      "No Skills section: no skill_fact row links a skill to a confirmed Fact",
    ],
    translations: [{ requirement: "Orchestrate tools like Salesforce and HubSpot into a unified system", category: "CRM orchestration inside a multi-tool automation stack", substitute: "Pipedrive", facts: [6, 7, 8, 9, 39] }],
    limits: [
      { claimLimitId: 1, how: "no quantified time-saved figure; wording tracks the limit's may_say" },
      { claimLimitId: 2, how: "no claim about who used the tender system" },
      { claimLimitId: 9, how: "no revenue, margin or validation claim; 4 pack sizes scoped to the cost breakdown" },
      { claimLimitId: 18, how: "called it correlation, not conjoint" },
      { claimLimitId: 19, how: "no overstated practice level" },
      { claimLimitId: 24, how: "scoped to title-keyword and lead-claim decisions" },
      { claimLimitId: 35, how: "MBA CGPA omitted; the posting doesn't ask for GPA" },
    ],
  },
  {
    heading: "2026-09-24T05:18:13Z", app: "signzy", file: "gtm-outbound-associate-signzy_navaneeth_6369555936_20260924T051813Z.pdf",
    claims: [
      { text: "Elocity: dataset enrichment (carried over from v1-v3)", facts: [3, 4, 5] },
      { text: "Elocity: CRM/Pipedrive hygiene (carried over)", facts: [6, 7, 8, 9, 39] },
      { text: "Elocity: tender-discovery build (carried over)", facts: [12, 13, 17, 20, 41] },
      { text: "Elocity: API/AI sync (carried over)", facts: [21, 37, 38] },
      { text: "Evaluated AI-assisted scraping against dedicated per-portal scrapers on cost, latency, and field coverage, then iterated the tender-discovery system across 3 versions to reach human-in-the-loop governance...", facts: [12, 13, 14, 17, 20, 41] },
      { text: "Executed in-person cold outreach to roughly 150 new B2B prospects (recalled)... as one of two field interns working new-prospect territory only", facts: [109, 31] },
      { text: "Converted cold pitches into 22 meetings, 13 product-sample requests, and 2 orders (all recalled), handed to the director...", facts: [110, 111, 112] },
      { text: "Easy Flux: competitor analysis (carried over)", facts: [71, 72, 73, 87, 92, 93, 96] },
      { text: "Built a cost-floor pricing model for the Amazon catalog instead of using its native repricer...", facts: [44, 45, 47, 49] },
      ...EDUCATION,
      { text: "Elected by peers as Subject Representative, a class-level liaison role.", facts: [174] },
      { text: "Cultural Core: sole organizer, 3 sub-teams, roughly ₹3 lakh budget (recalled)", facts: [175, 177, 178] },
      { text: "Cultural Core: Red Bull in-kind sponsorship, cost-cutting layout", facts: [179, 180, 181] },
      { text: "Served one year as a cadet in IIT Madras's Airwing NCC (India's National Cadet Corps).", facts: [187] },
      { text: "Built one of 45 autonomous cleaning robots -- including its Bluetooth control bridge -- in a 270-student campus initiative recognized by the Asia Book of Records.", facts: [126, 194] },
    ],
    gaps: SIGNZY_GAPS,
    translations: [],
    limits: [
      ...V1_LIMITS.filter((l) => l.claimLimitId !== 26 && l.claimLimitId !== 27 && l.claimLimitId !== 31),
      { claimLimitId: 26, how: "recalled basis stated on both split funnel bullets" },
      { claimLimitId: 27, how: "didn't claim closing the orders" },
      { claimLimitId: 29, how: "demonstration method not named" },
      { claimLimitId: 31, how: "one of two field interns, new-prospect territory only" },
      { claimLimitId: 9, how: "no revenue, margin or validation claim" },
    ],
  },
];

const log = readFileSync(join(ROOT, "docs", "resume-log.md"), "utf8");
const blocks = log.split(/\n(?=## \d{4}-\d{2}-\d{2}T)/).slice(1);
if (blocks.length !== ENTRIES.length) throw new Error(`expected ${ENTRIES.length} entries in resume-log.md, found ${blocks.length}`);

const db = openNavigator();
if (db.query("SELECT 1 FROM sent_document WHERE note LIKE 'Imported from docs/resume-log.md%'").get()) throw new Error("already imported");

db.transaction(() => {
  const app = (company: string, title: string, url: string | null, status: string) =>
    (db.query("INSERT INTO applications (job_url, company, job_title, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id")
      .get(url, company, title, status, IMPORTED_AT, IMPORTED_AT) as { id: number }).id;
  const apps = {
    signzy: app("Signzy", "GTM / Outbound Associate", "https://signzy.keka.com/careers/jobdetails/142648", SIGNZY_STATUS),
    gtc: app("The Global Talent Co.", "GTM Engineer / AI Engineer", GTC_JOB_URL, GTC_STATUS),
  };
  let previousSignzy: number | null = null;
  let version = 0;
  for (const e of ENTRIES) {
    const block = blocks.find((b) => b.startsWith(`## ${e.heading}`));
    if (!block) throw new Error(`no resume-log.md entry headed ${e.heading}`);
    const rel = `data/resumes/${e.file}`;
    const held = existsSync(join(ROOT, rel));
    const body = held ? readPdf(join(ROOT, rel)).text : e.claims.map((c) => c.text).join("\n");
    const id = logDocument(db, {
      applicationId: apps[e.app],
      kind: "resume",
      createdAt: e.heading,
      supersedesId: e.app === "signzy" ? previousSignzy : null,
      path: held ? rel : null,
      body,
      content: { legacy: "docs/resume-log.md", claims: e.claims },
      factsSnapshot: [],
      framings: [],
      findings: [],
      gaps: e.gaps,
      translations: e.translations,
      limitsChecked: e.limits,
      note: `Imported from docs/resume-log.md on ${IMPORTED_AT}.${held ? "" : " PDF not kept; body is the entry's claim list."} Facts not snapshotted.\n\n${block.trim()}`,
    });
    if (e.app === "signzy") {
      previousSignzy = id;
      version++;
      if (SIGNZY_SENT_VERSION === version) console.log(`Signzy v${version} is sent_document #${id}: the send time is unknown, so sent_at stays NULL`);
    }
    console.log(`${e.heading} -> sent_document #${id}${held ? "" : " (PDF not kept)"}`);
  }
})();
db.close();
