# Research: showing adjacent capability on a Resume without claiming work not done

Read 2026-10-30. The job seeker's question (2026-10-30): "research on what summary should have, go beyond and research on how to have a summary which will show my capabilities. example: i might have managed crm but something adjacent can be done too if i did crm. i did data enrichment but something else i am capable of doing adjacent to data enrichment because i did data enrichment. so the goal is to sell myself to companies which i am capable of not just by showing what i did."

**Read first, cited and not repeated**
- `docs/research/resume-summary-structure.md` (role noun first; Shu & Carlson three-claim ceiling)
- `docs/research/resume-summary-skills-sections.md` (keep a Summary; value, not objective)
- `docs/research/resume-master-summary-and-keywords.md` (role noun from standard function terms; RevOps kept out of the Base; Claim limits 39, 40)
- `docs/research/resume-summary-role-agnostic-adjacent-roles.md` (from 2026-10-29; **not on main**: committed as 396d514 and 6df96b4 on a worktree branch, files at `/home/joy/navigator/.claude/worktrees/agent-a477363500c57ac91/docs/research/` and `.../resume-rework/docs/research/`; Cluster A "revenue systems and ops" vs Cluster B "technical and customer-facing", and Skeletons 1 to 3)
- `docs/research/resume-signals-of-potential.md` (Tormala et al. 2012: potential claims backfire on weak evidence; P1 to P3)
- `docs/research/resume-dimensions-and-storytelling.md` (B1, B6, B7; coherence by continuity)
- `docs/research/gtm-engineer-requirements.md` and `resume-skills-grouping-by-function.md` (posting scans)
- `docs/research/resume-fit-frameworks.md` line 67 ("Adjacent drifting into direct")
- Rules: `.claude/skills/yaarjoy-navi-write/quality-bar.md` (U1, P1 to P5, K1, K2, B1, B3, T1), `SKILL.md` (Honesty rules), `wording.md`

**Tags.** Verified: read at source on 2026-10-30, the quote is on the page I fetched. Fetch excerpt: the fetch tool returned a part of the page, not the whole. Search excerpt: seen only in a search result. Secondary: a relay, vendor or blog. Folk: widely repeated, no source. Inference: my reasoning. Facts are cited by `builder_fact` id (read from `portfolio.db`, read-only, 2026-10-30).

**Terms.** The repo already uses "adjacent" as a Requirement-mapping verdict in `SKILL.md` step 5 ("related, but not a strong match"). This file uses **adjacent capability** in a different sense: *work the job seeker did not do, that shares its task with work they did*. It is a claim about a task family, not a verdict on a posting. To avoid a clash, this file calls it the **adjacency ladder** below.

---

## Bottom line

1. **No study found tests "capability phrasing" against task listing on a resume (Inference: absence, searched 2026-10-30).** What exists points one way: recruiters do infer abilities from resume items and rate resumes higher when the inferred abilities fit the job (Brown & Campion 1994, Verified in the dissertation abstract), and employers' tooling infers adjacency from the skill words a person lists (LinkedIn, McKinsey, Verified). So words that name the *parent activity* of what was done are read as capability. Claims that outrun the done work are exposed when an interviewer asks for an example (Levashina et al. 2012, relayed, Secondary).
2. **The honest test is a ladder, not a list of words.** O*NET builds "related occupations" from shared tasks and Detailed Work Activities, plus shared knowledge and shared titles, and its own method failed where tasks were worded alike but the context differed (Verified, O*NET 2022 report). A word is honest at the level where a done Fact is a real example of that activity, and keeps its context noun ("for a B2B sales team").
3. **Neither U1 nor P1 blocks the goal; B3 and K1 do the real limiting, and they are right to.** P1 bans potential words ("fast learner"), not capability nouns for done work. U1's role-noun slot is already an adjacency device ("GTM engineering and CRM operations" names a family of tasks). B3 ("nothing is added for coverage alone") and K1 (a Skills item needs a Bullet that shows it) stop adjacent words that no Fact backs. No change to U1, P1, B3 or K1 is proposed.
4. **The explicit "I can also do Y" belongs where claims can carry a limit: the cover letter, LinkedIn About, interview.** Never in the Resume. This follows P1 and Tormala 2012, and the Honesty rule that a Sent Document other than a Resume may carry Learnings and Motivation.
5. **One narrow rule is proposed:** a "capability-level wording" test in `wording.md` (section 4). It writes down what the Summary and Bullets already do, so a reviewer can check it. It needs the job seeker's yes.
6. **Hard stop from the evidence: Cluster B words (demo, discovery, proof of concept, RFP) stay off.** O*NET and the 2026-10-29 file both put those at the core of Sales Engineer and TME work, and the brief shows none of it.

---

## 1. How hiring managers read adjacent capability

### 1.1 What the evidence says

| # | Finding | Source and tag |
|---|---|---|
| E1 | Recruiters infer both ability and non-ability attributes (motivation, leadership, interpersonal) from resume items, judge them with reliability, and rate resumes as more acceptable when the items reflect abilities the job needs. 344 recruiters and line managers, 28 companies, three field experiments. | Brown (1993 dissertation, Purdue), abstract, https://docs.lib.purdue.edu/dissertations/AAI9301262: **Verified** (abstract). The journal paper, Brown & Campion 1994, *J. Applied Psychology* 79, 897-908, is cited in the Cole et al. reference list (https://alexandria.unisg.ch/bitstreams/d7e44a7f-e880-4e84-96c4-0058381ceba4/download): **Secondary** for the citation. |
| E2 | Recruiters "frequently form impressions from resume data" (the Cole et al. text, truncated in my excerpt), and the trait reads are unreliable (already in repo, Cole et al. 2009). So an inferred capability is read, but a claimed trait is discounted. | Cole, Feild & Giles, Applied Psychology 2007 abstract, https://iaap-journals.onlinelibrary.wiley.com/doi/abs/10.1111/j.1464-0597.2007.00288.x: **Verified** (abstract: 244 recruiters, 122 resumes). Trait reliability: **in repo**, `resume-dimensions-and-storytelling.md` §3. |
| E3 | Skills matching in employer systems works on the *skills words a member lists*. LinkedIn: "Our skills data comes from the skills LinkedIn members add to their profiles"; it links a job to a skill "only if a very high number of workers have that skill on their profile when they hold that associated job". | LinkedIn Economic Graph, Skills-First report, https://linkedin.github.io/skills-first-report/ (page dated 2023; fetched 2026-10-30): **Verified** (fetch excerpt, methodology section). |
| E4 | LinkedIn's example: "Workers in similar jobs like Demand Planner and Inventory Analyst might have never held Supply Chain Manager positions but they use many of the same skills", and 17x more workers sit in jobs with relevant skills than held the exact role. The pool counts only moves "from which we have observed transitions", to drop pairs that share skills but need licensing or training "(e.g., Nurse to Doctor)". | Same page: **Verified** (fetch excerpt). The 2025 edition (Silvia Lara, 2025-03-03) gives a France example of "17 out of the top 30 skills" shared: **Search excerpt** only. |
| E5 | McKinsey: skills-based matching "assesses candidates based on their holistic skill set (including adjacent skills across industries), rather than just industry experience"; a "talent-management system that can infer adjacent skills" is recommended. The inference is done by the employer's tool. | McKinsey, "Hire more for skills, less for industry experience", 2020-12-17, https://www.mckinsey.com/capabilities/people-and-organizational-performance/our-insights/the-organization-blog/hire-more-for-skills-less-for-industry-experience: **Verified** (fetch excerpt). Consulting blog, so a view of practice, not a study. |
| E6 | Practice lags the talk. Hiring is "a relative phenomenon": a manager compares a candidate with the others in the pool and, under time pressure, has "a subtle, but real incentive to revert to relying on proxies". Skills-based hiring was borne out in "not even 1 in 700 hires" (about degrees). | Sigelman, Fuller & Martin, Burning Glass Institute and Harvard Business School, Feb 2024, https://cdn.prod.website-files.com/693f37195f5b90aff2c22f0a/69791db139a984e4335f8032_Skills-Based%2BHiring%2B02122024%2BvF.pdf: **Verified** (fetch excerpt). The study is on degree requirements, so the application to adjacent skills is **Inference**: the human reader still leans on legible proxies (title family, function words), which is why the Summary's role noun matters. |
| E7 | O*NET's "Career Changers Matrix" lists up to 10 related occupations that "make use of similar skills and experience; workers from one occupation may transfer to a job in a related occupation with minimal additional preparation". | O*NET Data Dictionary 24.2, https://www.onetcenter.org/dictionary/24.2/text/career_changers_matrix.html: **Verified** (search result excerpt of the page text). |
| E8 | O*NET relatedness is built on "what people in the occupations *do*, what they *know*, and what they are *called*". A task-and-DWA-only version "performed poorly when occupations included similarly worded tasks and DWAs but had important differences in their context or subject matter". | Developing Related Occupations for the O*NET Program, 2022-04-12, https://www.onetcenter.org/dl_files/Related_2022.pdf: **Verified** (fetch excerpt). |
| E9 | O*NET's work-activity hierarchy runs from "more than 19,000 task statements" to "over 2,000 detailed work activities", "325 intermediate activities" and "41 generalized activities". A Fact is a task-level example; a capability noun sits one or two levels up. | https://www.onetcenter.org/overview.html: **Verified** (search result excerpt). Using it as the ladder is **Inference**. |
| E10 | Potential claims backfire when the evidence is weak (Tormala, Jia & Norton 2012); impressions peak at three positive claims (Shu & Carlson 2014). | **In repo**, `resume-signals-of-potential.md` §1.2 and `resume-summary-structure.md` §4. |
| E11 | Requiring applicants to elaborate on a biodata item lowered mean scores by 0.70 to 0.80 SD against non-elaborated items (Schmitt & Kunce 2002), the usual reason interviews and "tell me about a time" questions exist. | Relayed in Levashina, Morgeson & Campion 2012, http://www.morgeson.com/downloads/levashina_morgeson_campion_2012.pdf: **Secondary** (search excerpt of a relay). Reading: a capability claim with no example behind it loses value when probed. **Inference.** |
| E12 | In a resume and cover-letter experiment, "ingratiation and lower intensity self-promotion were found to increase perceptions of job and organization fit". The abstract does not say high-intensity self-promotion hurt. | Waung et al., *J. Business and Psychology*, 2016/17, https://link.springer.com/article/10.1007/s10869-016-9470-9: **Verified** (abstract only). MTurk evaluators, not recruiters. |
| E13 | Employers name the neighbours themselves: "3+ years of experience in a GTM Engineering, Marketing Operations, Revenue Operations, or Sales Operations role" (EnableComp); "Marketing Operations, Revenue Operations, or a GTM Systems role" (Instrumentl); "growth, technical marketing, marketing automation or engineering-led growth" (0g). | Quoted in `resume-summary-role-agnostic-adjacent-roles.md` §1: **Verified there on 2026-10-29**; not re-fetched today. |
| E14 | A university career office tells career changers to start from O*NET's Career Changers Matrix "for making a pivot" and to use skill keywords from occupational research, because "most applicants are not going to have every single qualification stated in a job posting". | Bryn Mawr College, "Ask Becky", https://www.brynmawr.edu/bulletin/ask-becky-9 (undated): **Search excerpt**. |

### 1.2 What the evidence supports for phrasing (Inference unless marked)

- **Capability phrasing that works is the parent-activity noun with a done example underneath.** E1 and E3 say the reader and the employer's tool both work from what is listed; E11 says the example must exist. So the Resume lists work done, worded at the level whose family of tasks a recruiter already knows ("CRM data quality", "workflow automation", "funnel reporting"), and the Bullet beneath holds the example.
- **Function terms imply a family of tasks only inside their context.** E8: the same task words mean different work in different settings. "Data enrichment" in a B2B sales team is not market research. So the context noun ("for a 4-person B2B sales team") should stay in the Summary's second line. It is also what U1 already asks for ("for whom").
- **"Systems" and "workflows" as nouns:** postings in Cluster A use them ("GTM Systems", "scalable technical workflows", `resume-summary-role-agnostic-adjacent-roles.md` §3.1 I2). No study measures whether readers credit them more. **Inference from postings only.**
- **Scope words** (who used it, how many teams, how many records) are sanctioned by career centres as the honest substitute for a missing outcome (Princeton "Scope, Scale, Significance", in repo, `resume-signals-of-potential.md` §3). Scope that spans two functions is a legitimate adjacency signal: Fact 351 says the dashboards were used by the sales reps, the CEO and the marketing manager (Elocity).
- **What reads as overclaiming** (Folk and Inference, backed by the repo's Claim limits): a title as a noun (Claim limits 39, 40), a tool or function the Facts do not show (Claim limit 44: Zapier and Make were not used), an outcome figure with no Fact (Claim limits 5, 43), seniority or trait words (E2, E10), and Cluster B words (section 2.3).
- **Where I found nothing:** how Indian recruiters read the same phrases (no India-specific source found); how often hiring managers actually open adjacent-skill profiles by hand (E3 to E6 describe tooling and pool comparison, not reading time).

---

## 2. The adjacency map for this candidate

### 2.1 The ladder used here

| Level | What it is | Resume | Cover letter, LinkedIn About, interview |
|---|---|---|---|
| L0 | The done Fact, in specifics | Bullet | yes |
| L1 | Same task, other tool or object (category word, T1) | Bullet, Skills | yes |
| L2 | The parent activity of the task (O*NET DWA/IWA level) | Summary, Bullet object noun, Skills label | yes |
| L3 | A neighbouring function that shares the parent activity (related occupation) | **No.** Not as a claim | yes, as "the same work in a [function] setting", with a limit offer |
| L4 | A function whose core task is not in the Facts (Cluster B) | No | Only as interest or a planned step, in the job seeker's own words, never as ability |

Test for L2: **would the sentence stay true if a reader asked for one example, and would the Fact be a plain example of it?** If yes, L2 is honest. L3 is true as a statement about the *work* ("the same record-matching problem exists in marketing lists") but not as a statement about a job done.

### 2.2 Map, by work item

Experience is named for each Fact (Elocity = Management Associate, Sales & Marketing Engineer; Easy Flux = Marketing Executive Intern). "O*NET" lines are task statements I read on O*NET OnLine on 2026-10-30 (Verified); they show that a related occupation does the *same task*, not that the job seeker can claim that occupation.

| Work done (Facts) | L2 words that name it honestly | L3 neighbours (cover letter, LinkedIn only) | Do not say, and why |
|---|---|---|---|
| **CRM cleanup and dedup** (234, 236, 264, 262; Elocity). 1,500 duplicate organizations removed, a 222-field audit, a dedup toolkit scoring records, Pipedrive admin of fields, automations and permissions. | CRM data quality; record matching and merging; data audit; CRM administration. | Sales operations and RevOps data stewardship (postings: "audits to identify missing, inaccurate, duplicate, or inconsistent CRM data", StarRez, Verified in the 2026-10-29 file); marketing-operations list hygiene (Proof: "enrichment, and deduplication"). | "Data governance", "master data management", Salesforce administration (`resume-missing-keywords-functions.md` item 13, red lines): no Fact. Governance is policy; Fact 262 is one workspace's settings. |
| **Lead-enrichment waterfall** (233, 239, 5; Elocity). A 3-stage pipeline, 7,670 records to 634 contacts and 309 leads; Clay, Hunter, RocketReach, HubSpot. | Data enrichment; contact data sourcing; prospect research; data pipeline (Fact 233 says "pipeline"). | Account and market research; list building for account-based marketing; enrichment of inbound signups in marketing ops (Instrumentl, E13 file). | "Data engineering". Before and after figures for the enrichment tests (Claim limit 43). |
| **Workflow automation and API integrations** (262, 8, 39, 21, 255, 44; Elocity). Pipedrive automations; learned the Pipedrive API; AI plus API and MCP to sync with the CRM; one run covers tender discovery, extraction and CRM entry. | Workflow automation; API integration; scripted pipelines; CRM-to-tool sync. | Business systems analysis. O*NET 15-1211.00 (Computer Systems Analysts) tasks: "Coordinate and link the computer systems within an organization to increase compatibility so that information can be shared" and "Expand or modify system to serve new purposes or improve work flow" (Verified). Marketing-technology integration (Hello Alice, Netlify, E13 file). | "Zapier" or "Make" (Claim limit 44); n8n "in production" (it was tried and rejected); "software engineer"; any production-scale claim. |
| **Outbound sequencing timed to buying signals** (252, 255, 259; Elocity). Signals (tenders, projects, permits, funding) delivered through Pipedrive; sequences among several setups; a research brief per call. | Signal-based prospecting; outbound sequencing; sales research briefs. | Sales enablement (the brief for reps is enablement-shaped work: it equips a seller before a call). Sales development operations. | "Marketing automation" (`resume-master-summary-and-keywords.md`: not fair for these Facts); email deliverability; any reply or meeting rate without a Fact. |
| **Sales dashboards** (351, 352; Elocity). Pipedrive Insights on stage conversion, deals by rep and activity; used by reps, the CEO and the marketing manager. | Funnel reporting; dashboards and reporting. | Business intelligence analysis. O*NET 15-2051.01 tasks: "Maintain or update business intelligence tools, databases, dashboards, systems, or methods" and "Generate standard or custom reports summarizing business, financial, or economic data for review by executives, managers, clients, and other stakeholders" (Verified). Sales analytics. | **"Forecasting"**: Fact 352 says it was "funnel reporting on past results, not a forecast". "Attribution". |
| **Lead scoring with an AI agent** (242, 250; Elocity). Claude Code as an agent; fit score from company type, size, region and title; tiers and a qualify rule; kept in a spreadsheet and scripts, **run by hand**; rules and cutoffs tuned after reps flagged wrongly disqualified leads. | Lead scoring and qualification; scoring-rule tuning from feedback; AI-assisted workflows. | Marketing-operations lead lifecycle (Proof: "lead scoring, routing, and SLAs"); AI-workflow building (Hello Alice: "show something you have automated or built"). | "Automated lead scoring", "predictive scoring", "machine learning model": the scoring was rule-based and run by hand. |
| **Python and SQL analysis** (95, 196, 94; Easy Flux. 261; Elocity). A Python correlation analysis of keyword flags against rating, reviews and Best Seller Rank; a SQLite table built with Claude Code; "Used SQL at Elocity". | Data analysis; correlation analysis; competitor data collection. | Market research analysis. O*NET 13-1161.00 task: "Collect and analyze data on customer demographics, preferences, needs, and buying habits to identify potential markets and factors affecting product demand" (Verified). | "SQL analytics" or "data analyst" for the Elocity SQL work (Fact 261 is one line, too thin). "Conjoint" for the listing analysis (Claim limit 18). |
| **Tool evaluation** (14; Elocity). A build-vs-buy test of AI-assisted scraping against per-portal scrapers, on coverage, latency, pagination and cost. | Tool evaluation; build-versus-buy analysis. | Business systems analysis. O*NET 15-1211.00 task: "Assess the usefulness of pre-developed application packages and adapt them to a user environment" (Verified). Martech selection (Instrumentl: "Build vs buy" in the 2026-10-29 glossary). | "Technology strategy" or "architecture": one comparison is not a practice. |

### 2.3 What the map does not reach

- **Cluster B** (sales and solutions engineering, TME, forward deployed): the 2026-10-29 file shows demos, discovery, POC and RFP as the core, and the brief has none. O*NET puts "Technical Marketing Engineer" and "Technical Sales Engineer" under Sales Engineers 41-9031.00, defined by "a technical background equivalent to a baccalaureate degree in engineering" plus selling or presenting (Verified there). The engineering degree is a real link, and it sits in the descriptor of the Summary. The presenting half has no Fact, so the Resume says nothing about it (B1: a Gap is shown, not reworded).
- **Field sales Facts** (Easy Flux: 150 prospects, 22 meetings, 2 orders) show customer-facing pitching and a physical demonstration. They are an honest, partial L2 link to "demonstrating a product to a buyer", but Claim limits 28 and 29 limit what can be said. Whether to use it is a decision (section 6, D5).

---

## 3. Where adjacency belongs

| Place | What goes there | Why (rule or source) |
|---|---|---|
| **Summary, line 1: the role noun** | Function terms whose scope the Facts cover. The noun is the one slot built to name a family of tasks. Prefer terms that appear in two or more target families (U1's own check). | U1; E13; `resume-master-summary-and-keywords.md` verdict 1. RevOps and sales-ops stay a per-Job swap (that file); no change here. |
| **Summary, line 2: the two things built** | Each named at its L2 parent activity, with the audience. Two slots, so two families. | U1; E10 (three-claim ceiling). Capability noun in place of a system name keeps tools out (U1). |
| **Skills** | Group labels at function level (K2). A parent-activity item prints only if `builder_skill` lists it and a Bullet shows a Fact linked to it. The group label ("Sales & CRM", "GTM & Revenue") is where a neighbour reads as welcome. | K1, K2, K3, B3. Adding an item for coverage alone is barred by B3. |
| **Bullets** | Category word first, tool second (T1); the L2 noun as the object of the verb ("Audited CRM data quality..."); scope words (who used it). | T1, O3, C3, E9. |
| **Cover letter** | The explicit adjacency sentence, one per letter: the done Fact, the shared task, the limit. | The Honesty rules let a Sent non-Resume Document carry Learnings and Motivation; the Self-assessment rule ties any capability statement to an Attribute's `evidenced` and `limit_offer`. `resume-fit-frameworks.md` line 67 makes the same point: a career office's "employers often accept a similar platform" is for the letter or interview. |
| **LinkedIn** | Skills list (true skills, L1 and L2) and About (the L3 sentence). LinkedIn's matching reads the skills members list (E3). | E3; Claim limit 4 and the LinkedIn rules in `SKILL.md` still apply. |
| **Outreach and Form answers** | One L3 sentence tied to the posting's own function word. | B7 (per-Job documents carry the posting's words). |

**Cover letter shape (a skeleton, no claims):**

```
[Posting's function word] work at [Company] includes [shared task]. At [Employer] I [did the task, with one Fact: scale or scope] ([Fact id]). [Posting's setting] is a different setting for the same task: [what is the same, one clause]. I have not [limit: the part not done]; [what the job seeker did to close that, from a Fact, or a plain "I would learn it on the job" in their own words].
```

---

## 4. Does any current rule block the goal?

Read against the quality bar and `SKILL.md`, 2026-10-30.

| Rule | Does it block? | Evidence |
|---|---|---|
| **U1** (2 lines; role noun from function terms; degrees; two things built; no tools, employer or market) | **No, with one limit.** The role-noun slot already names a family of tasks. The limit is count: two built things. | E10 supports the ceiling. The 2026-10-28 decision (issue #157) set the two lines; this file does not reverse it. |
| **P1** (potential shown, never claimed) | **No.** Its word list is "fast learner", "quick to ramp", "high-potential", "aspiring", "eager to learn". Its check flags a self-description of "learning, potential or drive with no Fact-backed anchor in the same sentence". A capability noun for done work is neither. P1 does block "can also do Y" in a Resume. | Tormala 2012 (E10). Keep. |
| **K1** (a Skills item prints only if a Bullet shows it) | **Yes, for Skills-only adjacency.** It is right: LinkedIn's own pools drop pairs with no observed move (E4), and E11 says an unsupported claim collapses on probing. | Keep. Route adjacency through a Bullet and a `builder_skill` link. |
| **B3** (Skills considers the union of target families' keywords; "nothing is added for coverage alone") | **Yes, by design.** It stops a keyword added because a neighbour family uses it. | Keep. |
| **B1** (the Base goes unchanged; a Gap is never reworded) | No, but it forbids closing a Cluster B gap by wording. | Keep. |
| **Requirement translation** (SKILL.md: "same concrete task in specifics"; "a shared category label alone does not") | It is the L1 rule. Nothing covers L2 wording as such. | The gap the proposal below fills. |
| **Claim limits 39, 40, 44, 43, 5** | Bound the words in the map above. | Keep. |

**Proposed change (needs the job seeker's yes).** One new section in `wording.md`, no change to U1, P1, K1 or B3:

> **Capability-level wording.** A noun may name the parent activity of a done Fact (the level above the task, such as "CRM data quality" for a dedup Fact) in the Summary's role noun or "things built", in a Bullet's object, or in a Skills label, when all of these hold: (1) a cited Fact is a plain example of that activity, so the reader can ask for one and be given it; (2) the noun is not a job title and trips no Claim limit; (3) the sentence keeps its context ("for a 4-person B2B sales team"), because the same task words name different work elsewhere; (4) it is no Cluster B term (demo, discovery, proof of concept, RFP, technical win). A neighbouring function (L3) is named only in a Cover letter, LinkedIn About, Outreach message or Form answer, as the same work in another setting, with the limit stated.

Source line, if adopted: this file, §1 (E1, E3, E8, E11) and §4; the job seeker's 2026-10-30 request.

Second, optional item: add the L3 cover-letter sentence (section 3) to the Cover letter guidance in `SKILL.md`, step 6. It uses the Self-assessment rule as it stands.

---

## 5. Summary draft skeletons (slots only)

Each skeleton says which of the 2026-10-29 file's skeletons it refines. All are two lines (U1), name no tool, employer or market, tell finished work in the past tense (U2). A slot is filled only from the Fact named beside it.

**Skeleton A: Skeleton 1 with the "built" slots opened to L2 nouns (fits U1 as written)**

```
[function term] and [function term] builder with an IIT Madras B.Tech/M.Tech and an IIM Udaipur MBA.
Built [L2 noun 1] and [L2 noun 2] for [audience: size and type of team].
```

- Slot 1, 2 candidates and their Facts: "lead-data enrichment" (233, 239), "CRM data quality" (234, 236, 264), "workflow automation" (262, 21, 255), "signal-based prospecting" (252), "funnel reporting" (351).
- Audience: from the Facts' own scope (the sales reps, the CEO, the marketing manager: 351).
- Gains: no rule needs a yes; L2 nouns carry more of the task family than a system name does. Gives up: still only two families named; a third stays in the Bullets.

**Skeleton B: Skeleton 2 with the activity in the noun (needs a yes on how U1's "function terms" is read)**

```
Builder of [L2 noun] and [L2 noun] systems for [revenue / go-to-market] teams, with [degree] and [degree].
Built [thing 1] and [thing 2].
```

- Gains: three or four task families in one noun phrase. Gives up: U1 asks for "a role noun phrase built from function terms that target postings use"; "systems builder" is the pattern the 2026-10-07 review already questioned as coined (`resume-master-summary-and-keywords.md`), so the noun must carry a posting-standard term. Pair with at least one standard term (e.g. "GTM engineering").

**Skeleton C: Skeleton 3 with a scope clause instead of a "bridge" clause (needs a yes; sits close to U1's "no prose bridge")**

```
[function term] and [function term] builder with [degree] and [degree].
Built [L2 noun] used by [function A] and [function B] teams, and [L2 noun] for [audience].
```

- Where it earns its place: "used by [sales] and [marketing]" shows adjacency by scope, not by claim. Fact 351 supports "sales reps, the CEO and the marketing manager"; each other slot needs its own Fact for who used the work.
- Gains: says "worked across functions" with a checkable audience, in place of "translates between". Gives up: a third element on line 2; reads close to a bridge clause, so the reviewer's U1 check must be re-run on it.

**Not offered:** a Summary naming a neighbour function as a capability ("also able to do RevOps"), an L3 or L4 term in the Summary, or any "can" or "capable of" sentence in a Resume. They fail P1 (potential claimed), Tormala 2012, and the Self-assessment rule.

---

## 6. Decisions for the job seeker

| # | Decision | Recommendation |
|---|---|---|
| D1 | Adopt the ladder: the Resume may show L2 (parent-activity words with a done example), and L3 neighbours only in the cover letter, LinkedIn About, Outreach and Form answers. | Yes. It meets the goal as far as the evidence allows without a claim the reader can probe away. |
| D2 | Keep U1, P1, K1 and B3 unchanged. | Yes. None blocks the goal; B3 and K1 are what keep adjacency honest. |
| D3 | Add the "Capability-level wording" section to `wording.md` (section 4). | Yes. It writes down what the Summary and Bullets should already do, and makes it checkable by the reviewer. |
| D4 | Add the one-sentence adjacency template (section 3) to the Cover letter guidance. | Yes, as an option the writer offers per Job, in the job seeker's own words. |
| D5 | Use the field-sales Facts (Easy Flux) for a "demonstrating to a buyer" link toward Cluster B. | Not in the Resume now. Keep it for the cover letter of a Sales Engineer posting, within Claim limits 26 to 32. |
| D6 | Which Summary skeleton to try first. | A: it needs no rule change. Choose L2 nouns for slot 1 and 2 from the table (suggested pair from the Facts: CRM data quality and lead-data enrichment, or workflow automation and funnel reporting). B and C wait for a yes on the U1 reading. |
| D7 | Add parent-activity Skills (e.g. "Data operations", "Workflow automation") to `builder_skill`, each linked to the Facts that show it. | Yes, for items a Bullet already shows; this is a data step for a later issue, K1 decides what prints. |
| D8 | Test it: record which Summary variant went to each Application, to compare screening by variant and title family with `/yaarjoy-navi-log-outcome` (B7). | Yes, but expect no result soon: `gtm-engineer-requirements.md` finds few early-career postings, so counts will be small. Read it as a log, not a test. |

---

## Unverified, collected

- No experiment was found that compares capability phrasing against task listing on a resume. Section 1.2 is Inference from E1 to E11.
- E1: the 1994 *J. Applied Psychology* paper itself was not read; the dissertation abstract and a citation were.
- E4: the 2025 LinkedIn PDF (Silvia Lara) was seen only as a search excerpt. The "17x" and the nurse-doctor example are from the fetched 2023 page.
- E6: the Burning Glass/HBS study is about degree requirements. Applying it to resume wording is mine.
- E11, E14: search excerpts of relays.
- E12: MTurk evaluators, abstract only.
- E13 quotes come from the 2026-10-29 file, not re-fetched; postings may have changed.
- O*NET task and DWA lines for 15-2051.01, 15-1211.00 and 13-1161.00 were fetched 2026-10-30 (the fetch tool timestamps them 2026-10-21 to 2026-10-27, so the pages are cached).
- Burning Glass Institute, "Sidetracked" (May 2026) says reskilling into "adjacent, higher-mobility roles" cuts mid-career stall risk, but it studies mid-career workers; not used.
- No India-specific source on how recruiters read capability phrasing.
- Claim limit ids and Fact ids were read from `portfolio.db` on 2026-10-30; a Fact edited later would change the map.

## Sources

Read 2026-10-30 unless marked.

- Brown, B.K., Biodata phenomenology (Purdue dissertation, 1993): https://docs.lib.purdue.edu/dissertations/AAI9301262
- Cole, Rubin, Feild & Giles (2007), Applied Psychology 56: https://iaap-journals.onlinelibrary.wiley.com/doi/abs/10.1111/j.1464-0597.2007.00288.x
- Cole, Feild & Giles (2009), dispositional inferences (University of St Gallen copy): https://alexandria.unisg.ch/bitstreams/d7e44a7f-e880-4e84-96c4-0058381ceba4/download
- Levashina, Morgeson & Campion (2012): http://www.morgeson.com/downloads/levashina_morgeson_campion_2012.pdf
- Waung et al., Impression management use in resumes and cover letters: https://link.springer.com/article/10.1007/s10869-016-9470-9
- LinkedIn Economic Graph, Skills-First: https://linkedin.github.io/skills-first-report/
- LinkedIn Economic Graph, Skills-Based Hiring (Mar 2025), search excerpt: https://delivery-p143253-e1476319.adobeaemcloud.com/adobe/assets/urn:aaid:aem:8ccc8a5b-63be-4d90-b58b-cb461c41dc43/original/as/original.pdf
- McKinsey, Hire more for skills, less for industry experience (2020-12-17): https://www.mckinsey.com/capabilities/people-and-organizational-performance/our-insights/the-organization-blog/hire-more-for-skills-less-for-industry-experience
- Sigelman, Fuller & Martin (Feb 2024), Skills-Based Hiring: https://cdn.prod.website-files.com/693f37195f5b90aff2c22f0a/69791db139a984e4335f8032_Skills-Based%2BHiring%2B02122024%2BvF.pdf
- O*NET, Developing Related Occupations (2022-04-12): https://www.onetcenter.org/dl_files/Related_2022.pdf
- O*NET, Career Changers Matrix (24.2): https://www.onetcenter.org/dictionary/24.2/text/career_changers_matrix.html
- O*NET, About O*NET (work-activity hierarchy): https://www.onetcenter.org/overview.html
- O*NET OnLine: https://www.onetonline.org/link/summary/15-2051.01, https://www.onetonline.org/link/summary/15-1211.00, https://www.onetonline.org/link/summary/13-1161.00
- Bryn Mawr College, Ask Becky, search excerpt: https://www.brynmawr.edu/bulletin/ask-becky-9
