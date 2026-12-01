// #1061: merge scratch/corpus.jsonl with the saved GTM/RevOps postings, tier them, count verbs, outcomes and
// value words per tier. Reads only; writes scratch/corpus-all.jsonl and prints the tables.
// Run: bun scratch/corpus-analyze.ts
import { Database } from "bun:sqlite";
import { readFileSync, writeFileSync } from "node:fs";

type P = { src: string; company: string; title: string; url: string; location: string; text: string; tier?: string };
const web: P[] = readFileSync("scratch/corpus.jsonl", "utf8").trim().split("\n").map((l) => ({ src: "web", ...JSON.parse(l) }));
const db = new Database("/home/joy/navigator-data/navigator.db", { readonly: true });
const saved: P[] = db.query("select company, job_title title, coalesce(url,'') url, coalesce(location,'') location, posting_text text from market_posting where family='GTM engineering / RevOps' and length(coalesce(posting_text,''))>800").all().map((r: any) => ({ src: "saved", ...r }));

const DROP = /people tech|compensation|data scientist|website growth|organic discovery|pricing & packaging/i;
const key = (p: P) => `${p.company.toLowerCase().replace(/[^a-z0-9]/g, "")}|${p.title.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
const map = new Map<string, P>();
for (const p of [...saved, ...web]) if (!DROP.test(p.title) && !map.has(key(p))) map.set(key(p), p);
const all = [...map.values()];

const tierOf = (t: string) =>
  /gtm engineer|gtm systems engineer|gtm technology engineer|forward deployed (gtm|engineer)|gtm .*architect|gtm partner systems engineer|ai-native revenue|gtm ai operations/i.test(t) ? "GTM engineer"
  : /business systems|revenue systems|gtm systems admin|marketing systems/i.test(t) ? "Business / revenue systems"
  : /growth engineer/i.test(t) ? "Growth engineer"
  : /rev(enue)?[ -]?ops|revenue operations|deal desk/i.test(t) ? "RevOps"
  : "GTM ops / strategy";
for (const p of all) p.tier = tierOf(p.title);
writeFileSync("scratch/corpus-all.jsonl", all.map((p) => JSON.stringify(p)).join("\n") + "\n");

const tiers = [...new Set(all.map((p) => p.tier!))];
const count = (re: RegExp, ps: P[]) => ps.filter((p) => re.test(p.text)).length;

// Value words: what a posting says the role is for. Each is a share of postings that use it at least once.
const VALUES: Record<string, RegExp> = {
  "speed (faster, velocity, speed, quickly, cycle time, time to, rapid)": /\b(faster|velocity|speed|quickly|cycle time|time[- ]to[- ](value|close|revenue|market|lead)|rapid(ly)?|move fast|bias (to|for) (action|ship))\b/i,
  "manual work removed (automate, manual, hours saved, efficiency)": /\b(automat\w+|manual (work|process|task)\w*|hours|efficien\w+|eliminat\w+|streamlin\w+)\b/i,
  "scale (scale, scalable, leverage)": /\b(scal(e|able|ing)|leverage)\b/i,
  "pipeline / revenue": /\b(pipeline|revenue|bookings|arr|quota)\b/i,
  "data quality (accuracy, clean, hygiene, single source)": /\b(accura\w+|clean\w*|hygiene|data quality|integrity|source of truth|dedup\w*)\b/i,
  "conversion (conversion, win rate, response rate)": /\b(conversion|win rate|reply rate|response rate|close rate)\b/i,
  "cost": /\b(cost|spend|roi)\b/i,
};
const VERBS = "build|automate|design|own|partner|integrate|maintain|analy[sz]e|implement|scale|ship|enrich|prototype|deploy|optimi[sz]e|manage|report|support|configure|troubleshoot|document|experiment|test|instrument|orchestrate|migrate|audit|train|enable".split("|");
const TOOLS = "salesforce|hubspot|clay|n8n|zapier|make\\.com|python|sql|javascript|typescript|apollo|outreach|salesloft|gong|snowflake|bigquery|dbt|segment|hightouch|census|retool|openai|claude|llm|ai agent|cpq|netsuite|workato|tray\\.io|airtable|notion|pipedrive".split("|");

console.log(`postings: ${all.length} (saved ${all.filter((p) => p.src === "saved").length}, web ${all.filter((p) => p.src === "web").length})`);
console.log("\n## By tier");
for (const t of tiers) { const ps = all.filter((p) => p.tier === t); console.log(`${t}: ${ps.length} · ${ps.map((p) => `${p.company}: ${p.title}`).join("; ")}`); }

console.log("\n## Value words, share of postings (all | per tier)");
console.log(`value | all | ${tiers.join(" | ")}`);
for (const [k, re] of Object.entries(VALUES)) console.log(`${k} | ${count(re, all)}/${all.length} | ${tiers.map((t) => { const ps = all.filter((p) => p.tier === t); return `${count(re, ps)}/${ps.length}`; }).join(" | ")}`);

console.log("\n## Verbs (postings using it), top 20, all | GTM engineer tier");
const ge = all.filter((p) => p.tier === "GTM engineer");
const vrow = VERBS.map((v) => [v, count(new RegExp(`\\b${v}\\w*`, "i"), all), count(new RegExp(`\\b${v}\\w*`, "i"), ge)] as const).sort((a, b) => b[1] - a[1]).slice(0, 20);
for (const [v, a, g] of vrow) console.log(`${v} | ${a}/${all.length} | ${g}/${ge.length}`);

console.log("\n## Tools (postings naming it), all | GTM engineer tier");
const trow = TOOLS.map((v) => [v, count(new RegExp(`\\b${v}\\b`, "i"), all), count(new RegExp(`\\b${v}\\b`, "i"), ge)] as const).sort((a, b) => b[1] - a[1]).filter((r) => r[1] > 2);
for (const [v, a, g] of trow) console.log(`${v} | ${a}/${all.length} | ${g}/${ge.length}`);

console.log("\n## Reports to / sits in (phrases)");
const RT = /\b(report(s|ing)? (in)?to|sit(s|ting)? (in|within|on)|part of (the|our))\s+(the\s+)?([A-Z][\w&,\- ]{2,60}?)(?=[.,;]| and| team|$)/g;
const sits = new Map<string, number>();
for (const p of all) for (const m of p.text.matchAll(RT)) { const k = (m.at(-1) ?? "").trim().toLowerCase(); sits.set(k, (sits.get(k) ?? 0) + 1); }
console.log([...sits].sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, n]) => `${k} (${n})`).join("; "));

console.log("\n## Speed sentences, GTM engineer tier (first per posting)");
for (const p of ge) { const s = p.text.split(/(?<=[.!?])\s+/).find((x) => VALUES[Object.keys(VALUES)[0]].test(x)); if (s) console.log(`${p.company}: ${s.slice(0, 220)}`); }
