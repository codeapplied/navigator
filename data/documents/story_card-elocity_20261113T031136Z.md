# Story card: Elocity Technologies (Apr–Aug 2026), one 2-minute story per Bullet

Private. For interview prep only. Each story: the situation, what you decided, how the number was counted, what you'd do differently, and the follow-up to expect. Numbers are the ones on the Resume, with their source. Say "about" wherever the Resume does.

---

## 1. CRM cleanup: about 1,500 duplicate organizations (about 30%)

**Situation.** Pipedrive held about 5,100 organizations, and many were the same company entered twice. Reps sometimes emailed the same company twice, and forecasts and audits ran on inflated counts.

**What I did.** I audited all 222 fields (Organisation 42, Person 65, Deal 66, Lead 49) on 22 and 23 June, then built a deduplication pipeline that matched organizations, mainly by domain, and merged or removed the duplicates. Later, hand-checked merges were logged as CRM notes.

**The number.** About 5,100 organizations before and about 3,600 after, so about 1,500 removed (about 30%). Today's export holds 3,497 organizations. For contacts, 500+ of about 10,000.

**The honest limit.** The CRM notes only record the later merges: about 377 organizations and 266 contacts, June to August. The earlier bulk pass was scripted and left no notes. Say so if asked "how do you know it was 1,500?"

**What I'd do differently.** Log every merge from day one, so the full count is in the system and not only in the before-and-after totals.

**Expect:** "How did you decide two records were the same company?" Your answer (not on record yet).

---

## 2. Dashboards and funnel reports in Pipedrive Insights

**Situation.** The reps, the CEO and the marketing manager reviewed sales every two weeks and every month, without a shared view of the funnel.

**What I did.** I built Insights dashboards and saved reports on stage conversion, deals by rep and activity. In the reviews I reported conversion rate, lead-to-deal rate and deals added. I also analysed time in stage, compared pipelines and reps, and found the stuck stages.

**The honest limit.** This was reporting on past results, not a forecast. The stages stayed as they were.

**Expect:** "What did the team change after you found the stuck stages?" Be honest: you found and reported the bottlenecks, and the stage design didn't change while you were there.

---

## 3. Voice-agent analysis: 107 of 295 sessions never became a conversation

**Situation.** The EV-charging app had a customer-support voice agent (ElevenLabs on Gemini 2.5 Flash), and nobody had looked at how it was used.

**What I did.** I pulled the full history through the ElevenLabs API into SQLite (374 records) and split it into 188 real conversations, 107 dead sessions with no messages, and 79 with no agent name. I wrote a 9-page analysis covering conversation metrics, cost, the agent's tool and knowledge-base use, and a customer breakdown, alone with Claude Code.

**The number.** 107 dead sessions out of 295 (188 + 107) is 36%. A fresh recount on 13 Nov found 152 of all 374 with no messages: same direction, different filter. Know both numbers.

**Don't say:** who asked for the report (Claim limit 51), or that any recommendation was acted on (Claim limit 49).

**Expect:** "Why exclude the 79?" Answer: they had no agent name, so they couldn't be tied to the support agent.

---

## 4. Lead scoring and routing with an AI agent

**Situation.** Inbound leads arrived mixed: tender, inbound and sales pipelines, across regions.

**What I did.** I built a fit score with Claude Code as an agent, from company type, project size or stage, region and job title, giving hot, warm and cold tiers and a qualify-or-disqualify rule. I set up routing to reps by pipeline (Inbound, Tender, Sales) and by region. The AI tooling was my own idea.

**The story to tell.** A municipality lead came in. I was its first contact, nurtured it, and handed it to the right rep. It ended in a purchase order. The rep closed it, not you.

**Expect:** "How did you know the scores were right?" Your answer (not on record yet). There is no measured accuracy: don't invent one.

---

## 5. Tender discovery: 9 of 22 tracked tenders became deals

**Situation.** The CEO assigned me Canadian public tenders for EV chargers. I designed and built the system.

**What I did.** A Python scanner with scrapers on a shared base (Playwright helpers), a matcher, a summariser and an emailer. Five portals as of 19 July (CanadaBuys, SEAO, Bids & Tenders, Alberta Purchasing Connection, SaskTenders), a sixth (Biddingo) from about 29 July. An Excel tracker was the reps' interface, with SQLite behind it. I also ran a build-vs-buy test: AI-assisted universal scraping against per-portal scrapers, compared on coverage, speed, pagination and cost.

**The number.** In the live tracker, 22 tenders, of which 9 have a Pipedrive deal link. I created those deals myself. Roughly 3–4 reached a bid submission: an estimate, not a count.

**Left off the Resume (2026-12-22), tell it if asked:** the Resume says 19 tenders, because 3 of the 22 tracker rows were tests (Fact 572). One of the 9 deals reached the shortlisted stage and was later marked lost.

**Don't say:** time saved, pass rate, win rate or dollar value (Claim limits 1, 5).

**Expect:** "Why build rather than buy?" Your answer (not on record yet): what the benchmark showed.

---

## 6. Enrichment: 7,670 projects into 634 contacts and 309 leads

**Situation.** The developer lead pipeline started from 7,670 Toronto pre-construction projects (UrbanToronto), with no decision-maker contacts.

**What I did.** I built a waterfall enrichment, in Clay tables and a self-made Claude Code tool calling Clay and Hunter. Hunter returned 920 contacts across 284 domains, I imported 634 contacts into Pipedrive across 212 domains, then created 309 cold leads. All of it is documented in a 32-page operations reference: phases, issue register, script reference and changelog.

**The number.** From the pipeline report: "Imported 634 contacts into PipeDrive", "309 [UT] cold leads". About 3 hours with Claude Code, against an estimated one to two weeks by hand.

**Don't say:** any before or after rate for contacts found per company, bounce rate or reply rate (Claim limit 43).

**Expect:** "Why 634 and not 920?" Your answer (not on record yet).

---

## 7. The CEO's sales-coverage structure as a Pipedrive process

**Situation.** The CEO had a sales-coverage and account-ownership structure on paper.

**What I did.** I turned it into a Pipedrive process and presented it two days after committing to it. I wrote a 28-field data dictionary (Deal 13, Organisation 8, Contact 7) with governance rules and a change-request process.

**Expect:** "How did you get the reps to follow it?" Your answer (not on record yet).

---

## 8. Outbound: 3 demos, and 25 of 71 threads replied

**Situation.** Only one rep did their own outreach. For the others, I sent it from their own mailboxes.

**What I did.** I set up sending with Claude Code, Azure, Pipedrive and Outlook: Pipedrive bulk mailing and sequences, timed to buying signals such as new tenders, construction projects, permits and funding.

**The numbers.** The outreach led to 3 demo sessions, attended by the founder, the sales team and upper management (your account, Fact 288). From your own mailbox, 25 of 71 outreach threads drew a reply from outside the company (recounted from the export on 13 Nov).

**Expect:** "What was the reply rate on the reps' mailboxes?" Answer: you don't have those mailboxes. Say so.

---

## Likely cross-questions

- **"You were there 5 months. What would you do in your first 90 days here?"** Your answer (not on record yet).
- **"What didn't work?"** n8n: you tried it, judged it not solid enough, and kept scripts.
- **"How did you prioritise?"** You ranked requests from the reps and the founder by impact, and said no to some.
