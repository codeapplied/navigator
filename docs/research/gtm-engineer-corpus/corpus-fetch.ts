// #1061 corpus: pull GTM-engineer-type postings from free public ATS APIs (Greenhouse, Lever, Ashby).
// Reads only from the web; writes scratch/corpus.jsonl. Leaves career-ops' seen list untouched.
// Run: bun scratch/corpus-fetch.ts
import { writeFileSync } from "node:fs";

const SLUGS = `clay ramp vercel attio retool linear mercury deel rippling gong apollo commonroom unify default hightouch census
zapier n8n lovable anysphere supabase posthog sierra decagon harvey glean writer elevenlabs intercom datadog mixpanel amplitude
airtable notion figma webflow grammarly brex plaid persona vanta drata secureframe ashby-hq rillet hebbia mintlify replit
cognition modal baseten together perplexity runway descript loom miro canva hubspot outreach salesloft clari people-ai
gem lattice cultureamp rootly incident-io resend neon planetscale temporal dbt-labs fivetran segment heap pendo fullstory
chilipiper calendly gorgias klaviyo attentive rho navan pilot jasper copy-ai typeface tome gamma pitch framer
11x artisan regie amplemarket instantly lemlist smartlead heyreach usergems koala pocus warmly rb2b octave
cargo common-room hockeystack dreamdata mutiny qualified default-com rox origami crustdata parallel exa
greenhouse lever ashbyhq gusto justworks remote oyster multiverse g2 hone didero runware flywheel
`.split(/\s+/).filter(Boolean);
const EXTRA = ["cred","meesho","zeta","mindtickle","groww","atlan","spotdraft","hevodata","fampay","druva","inmobi","airwallex",
  "1password","float","jobber","wealthsimple","trulioo","clearco","gitlab","adyen","celonis","elastic","staffbase","nium"];

const TITLE = /\b(gtm|go[- ]to[- ]market)\b.*\b(engineer|engineering|systems|ops|operations|automation|architect)\b|\brev(enue)?[ -]?ops\b.*\b(engineer|systems|automation|architect)\b|\brevenue (systems|engineer|automation|operations engineer)\b|\bgrowth engineer\b|\bsales (automation|systems|engineer(ing)? ops)\b|\b(sales|marketing|business) systems (engineer|architect|analyst)\b|\bmarketing (ops|operations) engineer\b|\bgtm (data|tooling|systems)\b/i;
const EXCLUDE = /\b(sales engineer|solutions engineer|software engineer, growth|staff|principal|director|head of|vp|manager)\b/i;

type Post = { ats: string; slug: string; company: string; title: string; url: string; location: string; text: string };
const strip = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&rsquo;/g, "'").replace(/&quot;|&ldquo;|&rdquo;/g, '"').replace(/\s+/g, " ").trim();
const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");

async function get(url: string) {
  try { const r = await fetch(url, { signal: AbortSignal.timeout(15000) }); return r.ok ? await r.json() : null; } catch { return null; }
}

async function greenhouse(slug: string): Promise<Post[]> {
  const j: any = await get(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`);
  return (j?.jobs ?? []).map((x: any) => ({ ats: "greenhouse", slug, company: x.company_name ?? slug, title: x.title, url: x.absolute_url, location: x.location?.name ?? "", text: strip(unescape(x.content ?? "")) }));
}
async function lever(slug: string): Promise<Post[]> {
  const j: any = await get(`https://api.lever.co/v0/postings/${slug}?mode=json`);
  return (Array.isArray(j) ? j : []).map((x: any) => ({ ats: "lever", slug, company: slug, title: x.text, url: x.hostedUrl, location: x.categories?.location ?? "",
    text: strip([x.descriptionPlain ?? "", ...(x.lists ?? []).map((l: any) => `${l.text}: ${strip(l.content ?? "")}`), x.additionalPlain ?? ""].join(" ")) }));
}
async function ashby(slug: string): Promise<Post[]> {
  const j: any = await get(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
  return (j?.jobs ?? []).map((x: any) => ({ ats: "ashby", slug, company: slug, title: x.title, url: x.jobUrl, location: x.location ?? "", text: (x.descriptionPlain ?? strip(x.descriptionHtml ?? "")).replace(/\s+/g, " ").trim() }));
}

const all: Post[] = [];
const boards: string[] = [];
const slugs = [...new Set([...SLUGS, ...EXTRA])];
for (let i = 0; i < slugs.length; i += 10) {
  const batch = slugs.slice(i, i + 10);
  const res = await Promise.all(batch.flatMap((s) => [greenhouse(s), lever(s), ashby(s)]));
  res.forEach((r, k) => { if (r.length) boards.push(`${batch[Math.floor(k / 3)]}:${["gh", "lever", "ashby"][k % 3]}:${r.length}`); all.push(...r); });
}
const hits = all.filter((p) => TITLE.test(p.title) && !EXCLUDE.test(p.title) && p.text.length > 800);
const seen = new Set<string>();
const uniq = hits.filter((p) => { const k = `${p.company.toLowerCase()}|${p.title.toLowerCase()}`; if (seen.has(k)) return false; seen.add(k); return true; });
writeFileSync("scratch/corpus.jsonl", uniq.map((p) => JSON.stringify({ ...p, pulled_at: new Date().toISOString() })).join("\n") + "\n");
console.log(`boards answering: ${boards.length} · jobs read: ${all.length} · title hits: ${hits.length} · unique: ${uniq.length}`);
for (const p of uniq) console.log(`${p.company} | ${p.title} | ${p.location} | ${p.text.length}`);
