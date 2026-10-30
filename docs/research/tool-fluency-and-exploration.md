# Tool fluency and tool exploration for GTM / RevOps resumes

Researched 2026-10-30 for the job seeker's words of that date on the Skills line listing "Outlook": "mentioning outlook might narrow down. go beyond and propose how i can use tools, find and explore tools and implement with those tools. this doesnt apply just for outlook."

Evidence tags: **Verified** = read at source (a search-result excerpt of the source page counts only where marked "excerpt"); **Secondary** = a relay or an interested third party; **Folk** = repeated advice with no data or method; **Inference** = my reading of the evidence. Vendor sources are labelled `(vendor)`.

**Read first, cited, not repeated:** `docs/research/gtm-engineer-requirements.md` (12-posting table, 37-posting scan, "tool-operator" red flag, G1/G2), `docs/research/resume-skills-grouping-by-function.md` (function-grouped Skills; Outlook in 0 requirement sections of 199; capability first, tools as examples in about 4 of 5 requirement bullets), `.claude/skills/yaarjoy-navi-write/quality-bar.md` (T1, K1-K3, B3) and `SKILL.md` Honesty rules (a Skills item prints only when `builder_skill` lists it). Three files named in the brief do not exist in this worktree: `resume-summary-role-agnostic-adjacent-roles.md`, `resume-section-order-skills-vs-experience.md`, `resume-rules-evidence-audit.md`. I used `resume-summary-skills-sections.md` and `resume-master-summary-and-keywords.md` as the nearest neighbours by name only (not re-read in full).

## 1. Summary in plain language

- Postings for these roles do not stop at tool names. Most pair a named tool with "or similar", and many add a separate line asking for fast learning of new tools. Both are wanted: the named tools the team runs, and proof you pick up new ones.
- The named tools that carry weight are the core ones: Clay, a CRM (HubSpot or Salesforce), an automation platform (n8n, Make, Zapier), and AI coding tools. Outlook is not among them. It is a mail client. Listing it as a tool says "I send email", while the work was outbound sequencing.
- Naming a minor tool narrows you two ways: it spends one of a short list of slots (resume advice puts the ceiling at 12 to 20 items), and it can read as "this person's tool is a mailbox". Naming it inside a bullet, as the channel the work ran through, does neither.
- Recruiters search exact tool names; the human who screens then wants proof. Both are served by tool names in dated bullets (Secondary, resume-writer blogs).
- Practitioners find tools by problem first ("start with the problem, not the product"), trial on a real workflow, and keep the stack small. That process, written down and run on a real task, is itself proof a recruiter can check.
- Checkable proof exists in tiers: a public build (the candidate has two), a public write-up of why a tool was picked and what it measured, and a vendor credential. Clay's own certification is paused for new applicants as of 2026-10-24, so Clay Cohorts and HubSpot's free RevOps certificate are the current options.
- The honesty rules stay: a Skills item prints only when `builder_skill` lists it and a Bullet shows it. Exploration becomes a resume line only once a Fact exists behind it.

## 2. Half A: what screeners want from a tool list

### 2.1 Postings name tools as examples of a capability, and often add "or similar" (Verified, excerpts, read 2026-10-30 as search-result excerpts)

| Posting | Quote | Reads as |
|---|---|---|
| Factorial, Junior GTM Engineer (Atomico board) https://careers.atomico.com/companies/factorial-2-c935a743-fbc6-456b-b258-e6cd1d93b9ca/jobs/85745221-gtm-junior-gtm-engineer-factorial-it | "Hands-on experience with Clay, HeyReach, LinkedIn Sales Navigator, or similar tools — or a strong track record of picking up new tools fast" | Tool OR learning track record. Either satisfies. |
| Same posting | "Continuously evaluate new tools for prospecting, enrichment, sequencing, and pipeline management — and make the call on what we adopt" | Tool evaluation is a duty. |
| Zip, GTM Engineer https://gtmjobs.xyz/jobs/gtm-engineer-zip-recw2ilahqykmnmdr (also https://builtin.com/job/gtm-engineer/7371374) | "Proven ability to learn new systems quickly, apply emerging technologies to solve traditional business challenges"; "Hands-on Clay (or similar) and Gong (or Chorus) experience strongly preferred; n8n, Zapier, or other workflow orchestration is a plus"; "Pilot new tools, integrations, and AI workflows" | Named tool preferred; fast learning a separate requirement. |
| Baseten, GTM Engineer https://simplify.jobs/p/6f5c1ef1-ce8e-4eb9-8c14-74269c212d72/GTM-Engineer (listing dated 2026-09-23) | "Proficiency with integration and automation platforms (n8n, Zapier, Make, Workato, or similar)"; "Audit the stack and generate your own backlog"; "The GTM tooling landscape is changing fast and the teams that win are the ones that adapt and iterate the fastest." | Category with examples; stack audit is a duty. |
| Make, GTM Engineer - Revenue Programs https://www.make.com/en/careers-detail?gh_jid=7778897003 (vendor, hiring for its own product) | "automation tools like Make (or comparable no-code/low-code automation platforms such as Zapier or n8n)" | Even the vendor accepts comparable platforms. |
| Airtable, GTM Engineer https://job-boards.greenhouse.io/airtable/jobs/8536588002 (May 2026) | "workflow automation platforms (Zapier, n8n, Clay, or similar)"; "comfort across the modern GTM stack" | "Comfort across the stack" is a breadth claim. |
| InvoiceCloud, GTM Engineer https://simplify.jobs/p/becbb5f2-d4cc-4b3c-96a9-62e419538e2e/GTM-Engineer (2025-07-17) | "Experience with Clay or a strong desire to become an expert quickly — this is your primary tool" | A learning claim can stand in for the tool. |
| Lovable, GTM Engineer https://jobs.accel.com/companies/lovable-2-7cfad349-a791-45f1-82d5-bcdd2a00ca47/jobs/63039966-gtm-engineer | "Strong experience building automations in n8n, Zapier, Make, Workato, Clay, and/or HubSpot" | A list where any one fits. |
| Uncapped, GTM Engineer https://gtmjobs.xyz/jobs/gtm-engineer-uncapped-rec2zdsuzriykph6j | "Tool-fluent and opinionated: hands-on with Clay (or similar), at least one sequencer" | "Opinionated" means a reason for each choice. |

Counted in this batch of 9: 8 use "or similar", "comparable", "equivalent" or an and/or list for at least one tool, and 4 (Factorial, Zip, InvoiceCloud, Baseten via "adapt and iterate") carry an explicit learn-fast or evaluate-tools line. This is a convenience sample from one search, not a random sample (Inference). The earlier scan in `gtm-engineer-requirements.md` found the same shape in its 12 postings (it quotes Baseten, Rogo, Make).

### 2.2 The hiring guide from the role's originator says the same (Verified, excerpt fetched 2026-10-29; vendor)

Clay, "GTM Engineering: What It Is and How to Hire in 2026" https://www.clay.com/blog/gtm-engineering: "They may not be classically trained, but they like learning new tools and vibe coding. Familiarity with Clay, n8n, Zapier, Lovable, Bolt, TypeScript, Python, or SQL is nice; the real signal is a willingness to learn by tinkering." And: "Look for technical fluency, commercial bias, curiosity, and an experimental mindset. Assess them with a business problem investigation, a systems sketch, and a mini build challenge", where "Any tool is fair game." Clay's newsletter on hiring https://thegtme.com/p/how-to-hire-a-gtm-engineer (2025-07-17, vendor): "The question shouldn't be 'Can I do this?' but 'How do I do this?' They find ways to make things work with available tools and constraints", and "Your next GTME might be hanging out in Clay communities, RevOps groups, or posting on LinkedIn about automations they've built." (Verified, excerpt.)

Reading (Inference): for this family the named tool is the entry ticket and tool-agnostic fluency is the tie-breaker. The vendor that sells the tool says the tool is "nice" and the signal is learning by tinkering.

### 2.3 What a minor tool does to how the candidate reads

- **The count.** Outlook is in 0 of 199 requirement sections; Pipedrive, Hunter, RocketReach and SQLite likewise (`resume-skills-grouping-by-function.md`, Summary 5, Verified scan). No posting above asks for it. As a Skills item it matches no posting keyword (count Verified; consequence Inference).
- **The slot cost.** Resume-writer sources put the ceiling at 8 to 12 posting-matched tools (HireFlow, 2026-03-24, https://hireflow.net/blog/why-ats-penalizes-long-skill-lists), about 15 (Shvii, 2026-08-23, https://shvii.ai/blog/resume-keywords-for-tech-industry-success), or 20 to 25 before "marginal skills dilute the strong ones" (resumer.help, 2026-06-13, https://resumer.help/blog/resume-skills-section-structure). These are resume-service blogs with no stated method: **Folk** with a commercial motive. They agree with each other and with the repo's K1.
- **The reader effect.** The same blogs say recruiters search exact names of "the two or three things the team cannot train someone into quickly" (Shvii; Folk), and that about 65% of keyword matches come from experience bullets (resumer.help; unsourced figure, Folk). Neither is a measured study. The point from the grouping research still holds: a tool named in a bullet can be tied to a position and dates; a tool only in Skills cannot.
- **Narrowing, concretely (Inference).** "Outlook" alone in Skills tells a reader the email client; it does not say sequencing, deliverability or mailbox rotation. Inside the Bullet already printed ("Ran outbound sequencing (Pipedrive campaigns, Outlook) from 2 reps' mailboxes…", `resume-master-bullet-order-and-credit.md` line 203) it tells the reader where the work ran. The risk is in Skills, not in the Bullet. Uncapped's posting asks "Deliverability-literate: you can explain how you'd structure domains and mailboxes for a given volume" (Verified, excerpt): mailbox work is relevant when worded as deliverability and sequencing, not as a product name.
- **Rule check.** T1: the category leads and the tool is named in the same Bullet. K1: a Tool needs no word in the Bullet, but the Bullet must show the work it did. K2: tools sit on the function line. B3: nothing is added for coverage alone. Together: Outlook may stay, but it is the weakest item on the line by every test above.

### 2.4 Tool names vs categories vs fluency

| Screener wants | Evidence | Tag |
|---|---|---|
| Named core tools (Clay, CRM, n8n/Make/Zapier, AI coding tools) | Most-named requirements in 12 postings; AI screening disclosed by several employers (`gtm-engineer-requirements.md` §1.2, §2.1) | Verified |
| A category with examples, "or similar" | 8 of 9 postings in §2.1 | Verified (sample) |
| Proof of fast learning | Zip, Factorial, InvoiceCloud, Clay guide (§2.1, §2.2) | Verified |
| Tool breadth listed with no outcomes | Named red flag: "tool-operator" (Clay hiring guide, via `gtm-engineer-requirements.md` §2.3); HeroHunt: "exporting CSVs and manually re-uploading" | Verified / Secondary |
| A working build they can ask about | Baseten "owning end-to-end … not just consuming"; Harvey "point to concrete things you've shipped"; Zip "real numbers you can attach" | Verified |

Inference: the three are layers, not alternatives. Named tools match the search, category words match the posting's sentence, and a fluency claim backed by a build answers the learn-fast line.

### 2.5 Gaps in this evidence

- I found no source that tests a Skills line against interview rates for any role. Every "how many tools" number is resume-service opinion.
- The 9-posting count is a convenience sample. The 37- and 199-posting scans in the earlier docs are the sturdier base for "Outlook is in 0".
- I found no GTM / RevOps posting that asks for Outlook by name. I did not search Microsoft Dynamics or Microsoft-365 shops, where Outlook might be a real requirement (unverified).
- ATS keyword behaviour per product (Greenhouse, Lever, Ashby) was not verified from vendor docs this session; the earlier docs record what is known.

## 3. Half B: how practitioners find, evaluate and adopt tools

### 3.1 Where the landscape and the talk live

- **Clay's ecosystem (vendor):** the GTM Engineer newsletter (https://thegtme.com), the Clay Slack and "The GTM Engineer Lab" Slack, and Clay Cohorts (https://cohorts.clay.com/cohorts). Clay's hiring post names "Clay communities, RevOps groups, or posting on LinkedIn about automations they've built" as where GTM engineers are found (Verified, excerpt, 2025-07-17).
- **Independent RevOps communities:** RevOps Co-op, webinar "How to Build the Ideal Go-To-Market Tech Stack, and Improve the One You Have" (listing dated 2026-10-26) https://www.revopscoop.com/webinar-series/how-to-build-the-ideal-go-to-market-tech-stack-and-improve-the-one-you-have: "stay focused on your own priorities and don't buy a tool simply because other companies use it" and "Invest in your people: You may have someone with 10 years of experience in Marketo, and even though this person can get around a similar tool easily, it takes time and training to get up to speed." (Verified, excerpt.) The second line is the employer-side view that tool-agnostic fluency is real but not free, so named experience still has value (Inference).
- **Template libraries (vendor):** n8n lists 13,776 community workflow templates on the page fetched 2026-10-30 (https://n8n.io/workflows), with a Sales category of 2,097 (https://n8n.io/workflows/categories/sales). Make has a template library and Community (https://www.make.com/en/blog/learn-automation-make-academy).
- **Job-board tool tags:** gtmjobs.xyz tags each role with its tools (for example https://gtmjobs.xyz/jobs/tools/clay), a cheap way to see which tool names postings use now (Verified that the tags exist; the board's sample is unknown).

### 3.2 How teams evaluate a tool

- Apollo, "GTM Tech Stack" (2026-02-25; vendor with a competing product): "Start with the problem, not the product. Define the specific workflow bottleneck or data gap you're solving, then evaluate whether a new tool is the right solution or if better configuration of existing platforms would suffice"; "Test for actual adoption, not just feature completeness." https://www.apollo.io/insights/gtm-tech-stack (Verified, excerpt; read for the method, discount the pitch.)
- RevBlack, "Tech Stack Audit" (2025-08-18; agency): audits inventory every tool, what it writes to the CRM, and where two tools overlap; "Enrichment tools that overwrite manually verified data are one of the most common sources of data quality degradation." https://www.revblack.com/guides/tech-stack-audit (Verified, excerpt; Secondary for generality.)
- Postings turn the same method into duties: "Audit the stack and generate your own backlog" (Baseten), "Keep the tech stack lean and high-performing; cut what doesn't work" (Factorial), "Pilot new tools, integrations, and AI workflows" and "cut or tweak what doesn't work" (Zip) (all Verified, excerpts, §2.1).

Synthesis (Inference): the repeated shape is problem, shortlist, trial on real data, measure against the current way, adopt or cut, write it down. Nothing here is a standard; vendors and agencies each describe a version.

### 3.3 Turning exploration into proof a recruiter can check

| Proof | Run by | Checkable by | Cost / limit | Tag |
|---|---|---|---|---|
| **Clay Cohorts**: graded builds and a shareable portfolio page (example https://cohorts.clay.com/@nida): "Credentials and badges are issued by Clay. Nida can hide them, not edit them." One listed cohort is 2 weeks, 4 modules, about 12 hours, beginner | Clay (vendor) | A public page with graded submissions | Application-based; price not read | Verified, excerpt, 2026-10-30 |
| **Clay Certified** (beta): "Pick one, build it in Clay, then walk us through how it works and why you built it that way"; steps include a build link and an interview. https://cohorts.clay.com/cert | Clay (vendor) | Shareable certification page, LinkedIn | Beta; price not read | Verified, excerpt, 2026-10-26 |
| **Clay University certifications** (older programme): "We've paused new certification submissions… Already certified? Your cert still stands." https://university.clay.com/certifications | Clay | Not open to new applicants | Paused as of the 2026-10-24 fetch | Verified, excerpt |
| **HubSpot Academy** free certifications, including Revenue Operations (7 hours): "Pass the certification exam and complete practical exercises." https://academy.hubspot.com/certification-overview, https://academy.hubspot.com/courses/revenue-operations | HubSpot (vendor) | LinkedIn badge | Free; HubSpot is on the candidate's tool list | Verified, excerpt, 2026-10-29 |
| **Make Academy**: free courses and badges; a final assessment gives an "official certification" https://academy.make.com, https://www.make.com/en/blog/learn-automation-make-academy | Make (vendor) | Digital badge | Free; the blog post is headed 2023 while the page showed 2026-10-20, so its date is unclear | Verified, excerpt |
| **n8n Template Creators Program**: submit a workflow, "reviewed by the n8n team"; verified creators get a public page. https://community.n8n.io/t/how-to-share-a-template-to-the-community/110729 (2025-05-04); affiliate terms https://n8n.io/affiliates | n8n (vendor) | A public creator page and template | Free; the programme has affiliate commissions (a commercial tie to declare if used) | Verified, excerpt |
| **GTM Engineer School**: 8 weeks, 6 to 10 hours a week, portfolio-grade project, peer feedback required for the certificate. https://gtm-engineer-school.com/ | Independent cohort, sponsors include Clay | Public project list | Price not read | Verified, excerpt; quality Secondary |
| **Public repo plus write-up** (own work) | The candidate | Anyone, by link | Free; the candidate already has two repos | Inference |

Employer weight for each credential is unmeasured. Databar and HeroHunt (Secondary, already in `gtm-engineer-requirements.md`) favour working systems over credentials. Clay's mini build challenge ("Any tool is fair game") reads the same way: they test a build, not a badge.

### 3.4 What the candidate already has

Tools: Clay, Hunter, RocketReach, HubSpot, Pipedrive, Outlook, Python, SQL (SQLite), Claude Code, Azure APIs, ElevenLabs. Evidence: Elocity GTM work, about 4.5 months; public GitHub rebuilds of an enrichment pipeline and a CRM dedup toolkit. HeroHunt's "do not mistake three months of Clay experience for seniority" (Secondary) is the caution (`gtm-engineer-requirements.md` §2.3): the tenure is short, so proof has to be builds and a visible method, not a longer tool list.

Inference on gaps: n8n, Make or Zapier appear in 8 of the 9 postings in §2.1; the candidate lists none of them. Pipedrive and Hunter are in 0 of the 37- and 199-posting scans. A small automation-platform build would fill the most-named gap and demonstrate the tool-agnostic claim in one move, but it prints on the Resume only if a Fact is added to the Portfolio and `builder_skill` is linked (SKILL.md Honesty rules).

## 4. Options for the Skills line

All options obey K1-K3 and the Honesty rule.

| Option | What it does | Gains | Gives up |
|---|---|---|---|
| **A. Keep the line as is** (Sales & CRM: ..., Pipedrive, Clay, Hunter, RocketReach, HubSpot, Outlook) | No change | Every item is backed by a Bullet; nothing to build | Outlook spends a slot and can narrow the read; no learn-fast signal; no n8n/Make word |
| **B. Drop Outlook from Skills, keep it in the sequencing Bullet** | Outlook stays as the channel inside the Bullet (T1 style), not a Skills item | Fixes the stated worry; K1 does not require a Tool in Skills; keeps the true detail where it explains the work | Loses the literal "Outlook" keyword for any posting that asks for it (none seen in 0 of 199) |
| **C. Replace the mail tool with a category word** ("Email outreach" or "Outbound sequencing") | Skills carry the category; the tool is in the Bullet | Matches postings' "sequencing" wording; reads as capability, not product | A Skill must be worded in a Bullet (K1), a stricter test than a Tool; label must avoid sharing a word with another label (K3) |
| **D. B or C, plus a one-line fluency claim** ("picked up Clay, Hunter and RocketReach in about 4.5 months; rebuilt the pipeline in Python") | States learning with numbers | Answers "learn new systems quickly" lines (Zip, Factorial); fits Clay's "willingness to learn by tinkering" | Needs a Fact and dates behind it; a Summary line does not count for K1 |
| **E. D plus a new tool shown by a small public build** (an n8n or Make workflow) | Adds n8n or Make to the line once a Bullet or Project shows it | Fills the most-named gap with proof | Build time and a Portfolio Fact first; B3 forbids adding it for coverage alone |

Recommendation (Inference): B now (no cost, honest), D when the Fact wording exists, E only if the job seeker chooses to build.

## 5. A candidate practice for finding and adopting tools

A repeatable loop, one short page per tool, so each run leaves a checkable artefact. The steps are my synthesis from §3.2 (Inference); no source prescribes this exact sequence.

1. **Start from a real problem**, named in a sentence with a baseline ("deduping a CRM export takes N hours", "enrichment hit rate is X%").
2. **Scan, don't browse.** About once a month: the tool tags on gtmjobs.xyz, one or two newsletters (Clay's GTM Engineer, RevOps Co-op), and the postings already saved in the job-needs tally. Note which tool names rise.
3. **Shortlist two or three** in the category, with a fixed checklist: what it writes to the CRM, price per record, API/webhook support, data quality on a 50-row sample.
4. **Trial on real data**, 50 to 200 rows or one workflow, against the current way, on a free tier or an academy sandbox.
5. **Measure** one or two numbers (hit rate, minutes saved, cost per record). Keep the failures.
6. **Decide: adopt, keep as option, or cut**, with the reason in two lines.
7. **Publish** a short write-up and, where it ran, the code or workflow (a repo folder or an n8n template), linked from the Portfolio.
8. **Only then** record a Fact in the Portfolio and link `builder_skill`; the Resume line follows the Fact (SKILL.md).

Where it fits: the two public rebuilds already match steps 4 to 7 for one tool each; the loop turns them into a method rather than a list. Claude can run steps 2 to 6 for the job seeker; any paid account, install, or public posting needs the job seeker's yes (install hygiene in CLAUDE.md).

## 6. Questions the job seeker must decide

1. **Outlook on the Skills line.** Drop it from Skills and keep it only inside the sequencing Bullet? *Recommended: yes (option B).* It matches 0 of 199 requirement sections and the Bullet already tells the truth.
2. **A rule for minor tools** (Outlook, a mailbox, Excel, SharePoint, Hunter, RocketReach): "a tool prints in Skills only if a target posting family names it; otherwise it lives in a Bullet"? *Recommended: yes, as a rule beside K1/B3.* It generalises beyond Outlook, as asked, and a reviewer can check it. It reverses nothing in K1-K3 (K1 already allows a Tool to be left out of Skills); the trace step of the look-back rule still applies before the edit.
3. **Fluency claim.** Add one line stating learn-fast with numbers (tools picked up in about 4.5 months, two public rebuilds)? In a Bullet or the Summary? *Recommended: a Bullet inside the Elocity or Projects entry, Summary kept role-agnostic.* A Bullet counts for K1 and screeners search bullets; a Summary line risks reading as a claim without proof.
4. **Fill the automation-platform gap.** Build one small n8n or Make workflow in public (for example the enrichment waterfall re-implemented), and add the tool to Skills only after it exists? *Recommended: yes, n8n first,* since it is named in most postings sampled and the creators programme gives a public page. Cost: build time, plus a declared affiliate tie if used.
5. **Which credential, if any.** HubSpot Academy RevOps certificate (free, 7 hours), a Clay Cohort or Clay Certified (Clay-checked, price unread), or none and rely on builds? *Recommended: HubSpot RevOps certificate now (free, low risk); a Clay credential only after its price is checked and a target posting set asks for it; builds ahead of both.* Employer weight is unmeasured.
6. **Write-up habit.** Publish a short write-up per tool trial under the real name, with Claude drafting, in the repos first rather than on social media? *Recommended: yes.* It is the artefact a recruiter can open and needs no new account.
7. **Standing scan.** Should Claude run the monthly tool scan (§5 step 2) every month, or only when asked for a specific posting or problem? *Recommended: when asked,* to avoid tool-chasing for its own sake (RevOps Co-op: "don't buy a tool simply because other companies use it").
8. **Scope.** Apply this to every Skills item and every market (India GTM, international), or only the GTM family? *Recommended: every family,* since T1 already applies to every tool. The sample here is GTM-heavy, so the same "or similar" shape for Sales Engineer and RevOps postings is unverified.

## 7. Sources

- Clay, GTM Engineering: What It Is and How to Hire in 2026 (vendor): https://www.clay.com/blog/gtm-engineering (excerpt fetched 2026-10-29)
- The GTM Engineer by Clay, How to hire a GTM Engineer (2025-07-17; vendor): https://thegtme.com/p/how-to-hire-a-gtm-engineer
- Clay University certifications (paused; vendor): https://university.clay.com/certifications (2026-10-24); Clay Certified: https://cohorts.clay.com/cert (2026-10-26); Clay Cohorts: https://cohorts.clay.com/cohorts
- HubSpot Academy (vendor): https://academy.hubspot.com/certification-overview, https://academy.hubspot.com/courses/revenue-operations
- Make Academy (vendor): https://academy.make.com, https://www.make.com/en/blog/learn-automation-make-academy
- n8n (vendor): https://n8n.io/workflows, https://community.n8n.io/t/how-to-share-a-template-to-the-community/110729, https://n8n.io/affiliates
- GTM Engineer School: https://gtm-engineer-school.com/
- Apollo GTM tech stack (vendor), 2026-02-25: https://www.apollo.io/insights/gtm-tech-stack
- RevBlack tech stack audit (agency), 2025-08-18: https://www.revblack.com/guides/tech-stack-audit
- RevOps Co-op webinar (2026-10-26): https://www.revopscoop.com/webinar-series/how-to-build-the-ideal-go-to-market-tech-stack-and-improve-the-one-you-have
- Postings: URLs in §2.1 (read as search-result excerpts on 2026-10-30; not opened in a browser)
- Resume-service blogs (Folk): hireflow.net (2026-03-24), resumer.help (2026-06-13), shvii.ai (2026-08-23); URLs in §2.3
