# Research: building resume achievements from raw work (what the work was worth), shown on the Elocity and Easy Flux bullets of Resume I

Sources retrieved 2026-12-18 (IST). The ask: the job seeker has real work and results but does not show achievements well. They want Resume I (and G) to show what the work was WORTH, built (calculated, reframed, scoped, compared) from raw work, not from digested summaries or their own story wording, and hard for a recruiter or hiring manager to skip. Not about ATS scoring. Boundary: every number or claim must be derivable from raw data or confirmable by a named person; conservative and stronger versions welcome; never invent.

**Builds on, does not repeat:** `resume-story-wording-repeats.md` (Part 4a/4b audit and questions; its numbering is cited as "repeats 4a #n"), `resume-impact-math.md` (the arithmetic table, Hubbard's Rule of Five, the estimate ladder), `resume-task-to-achievement.md` (the questions career offices ask, section 2.1; early-career section 6), `resume-identifying-achievements.md` (the ten-test achievement filter), `resume-honest-self-promotion.md`, `resume-signals-of-potential.md`, `resume-tangible-and-intangible-signals.md`, `resume-outcome-feedback-methodology.md` (small-N rules), `resume-first-screen-reading.md`, `resume-merging-result-numbers.md` (cold-email benchmarks, denominators), `gtm-engineer-requirements.md`, and the skill rule file `.claude/skills/yaarjoy-navi-write/wording.md` (no hedge words, no "solo", ownership by verb, quantifying order). I re-read their headings and key tables; I did not re-derive them.

**Tags.** **Verified (local)**: a file, row or query read this session, named. **Source (fetched)**: web page fetched and read. **Source (search-only)**: seen only as a search excerpt. **Judgement**: mine. **Unverified**: could not check. Every figure computed from raw below is a **memory prompt** (ADR 0008): it becomes a Fact only through a Read-back. Privacy: sources are described by table, count and category; no client, colleague or deal names, no attachment names, no deal values (`inbox/elocity/workFiles/work-export.md`, Confidentiality).

---

## Short answer

1. **The Resume's best-evidenced numbers are already counted from raw data** (1,340 contacts and 427 organizations created by script, 98 leads left, 9 of 19 tenders with a deal link, 1 of 9 tender deals shortlisted). **Its weakest are the ones that carry the "worth" in the bullet**: "3 hours to 10 minutes" (Fact 562, a picked scenario, "assumed"), "3+ times as often" (Fact 532), "9+ hours a week" (Fact 534), and "3 hours, not 1-2 weeks" (Fact 247). None of the four has a baseline in any file on this machine. Facts 532, 534 and 562 came from a multiple-choice or scenario pick, not a measurement (Verified (local): sources "n3- b", "n5- c", "C then" in `fact_source`).
2. **Raw material is much richer for Elocity than the Facts use.** A Pipedrive export (11 users, 2,524 leads, 142 deals, 56,330 change rows), a mailbox export (3,423 messages, 446 sent) and a work SharePoint copy (251 items) are on this machine. They can re-derive or sharpen the supplier-quote bullet (who replied, how fast, how many gave price and lead time) and the contact-pipeline yield. They cannot supply the lead-tier outcome (I read a sample of the notes that looked like tier records: they are script-written lead briefs for the outbound Toronto batch, not inbound tiers; the account's own Hot/Warm/Cold labels predate the job), any "before" time for the tender check, the Teams agent's hours, or the 1-2 weeks by hand.
3. **Easy Flux has almost no raw data on this machine.** The funnel spreadsheets and call logs, the Amazon listing data, the survey export and the storefront screenshots are absent (the drill file says the screenshots are on the laptop). The only raw artifact is the pricing source PDF, where the fee arithmetic checks out (140.56 to 390.11) and the survey slide says "Observations 480", not 480 respondents or buyers. The same slides raise two questions a reader could ask: the listing screenshot on page 2 appears to show the 5-pack and 7-pack at 280 and 390, within 0.56 of their floors (280.56, 390.11), which fits "set from the floor" or break-even pricing depending on what the 35 base price is (section 4.7); and the regression slides give two certification figures (0.773 and 0.408) and two price figures (-0.031 and -0.0223).
4. **Two open points to settle before any rewrite.** (a) Easy Flux funnel, a dated sequence: the drill file of 2026-08-30 says the figures were "recalled from memory, not pulled from the tracking spreadsheet" and that 150 was approximate; in the Read-back of 2026-09-27 the job seeker answered "1. Confirm" and "1. Exact" and the 150 moved from `approx` to `exact` (`row_history` rows 1208 and 1265) with the basis note "Easy Flux spreadsheets and call logs, read at the time" (Verified (local)). So the Fact is confirmed by the job seeker. What stays open is narrower: whether the sheet was actually read, and whether the counts are the job seeker's or both interns'. (b) The Resume says "480-buyer", Fact 238 says 480 respondents, the source slide says "Observations 480". In a choice survey an observation is usually one choice task, not one person (Judgement; sample design Unverified).
5. **The expert methods that fit this material** (section 3): ask "so what, compared with what, who noticed" until a countable thing appears; compute impact as a small formula with each input marked counted or assumed; print the conservative end plain; pick 3-4 signature stories and give each one proof a stranger can check; for a short internship, scope and a named witness count as results. Most primary sources found are career-office pages already in the repo notes; the web pass added few new primaries (section 3 says which are search-only).
6. **What would make a reader unable to skip a line is a comparison the reader trusts.** The sources agree on baseline plus scope (Bock via Yale; Wharton; Emory), and the repo's own recompute (`line_recompute`, 17 rows, all matching) already proves the "counted" tier. The gap is the "worth" tier: nothing yet checks a time-saved or rate-ratio line except the job seeker's memory.
7. **Recommended next steps** are in section 7: settle the two open points, run blind recomputes on three candidate lines (supplier quotes, contact yield, tender portfolio), time five manual runs of the tender check today to create a real baseline, and ask three named people for one confirming sentence each.

---

## 1. What the earlier notes already settle (cited, not redone)

| Topic | Where | One-line state |
|---|---|---|
| Impact ladder: activity, output, outcome, impact; for an intern the top honest rung is usually an outcome | `resume-impact-math.md` section 1, bottom line 1 | Settled. |
| The arithmetic: before/after, rate with base, time x people x cost, error rate, speed, conversion, adoption | `resume-impact-math.md` 2.2 | Used in section 4 below. |
| Estimate ladder: count, sample (Rule of Five), decompose (Fermi), print the conservative end, else print the countable input | `resume-impact-math.md` 2.3 (Hubbard, Verified) | Used in section 3b. |
| Questions career offices ask (Emory, Carleton, Wake Forest, UC Davis, Asper, Texas A&M, Wharton, Vanderbilt via secondary) | `resume-task-to-achievement.md` 2.1 | Basis for the interview kit in section 5. |
| Ten-test achievement filter and "[RESULT: ask]" marker | `resume-identifying-achievements.md`, "A usable test" | Basis for section 6. |
| Cold-email reply benchmarks differ 10x by denominator (0.45% to 4.5%) | `resume-merging-result-numbers.md` | Not redone. |
| Early-career: one short internship, 2-4 bullets; scope and "what was used" count as results; Wharton "not expected that you have a result for every bullet" | `resume-task-to-achievement.md` section 6 | Cited in 3f. |
| Story-voice repeats and the 14-row audit | `resume-story-wording-repeats.md` 4a/4b | Cited per bullet below. |
| Outcome feedback needs small-N discipline | `resume-outcome-feedback-methodology.md` | Cited in section 6. |
| Numbers verbs/hedges rules (no "about", no "solo") | `wording.md` | Applied to every proposed line in section 4. |

---

## 2. Raw material inventory (local, read-only)

All paths below were listed or queried this session (2026-12-18). "Re-derive" means a blind recompute (`yaarjoy-navi-blind-recompute`) could count it; it is not a claim that the count is done.

### 2a. Elocity (Resume I Experience, 5 bullets)

| Source | Path | What it holds (counts only) | Could re-derive or sharpen | Status |
|---|---|---|---|---|
| Pipedrive export | `inbox/elocity/workFiles/pipedrive.db` (66 MB; dated 2026-10-09 to 2026-11-06) | 2,524 leads (created 2025-08 to 2026-10), 142 deals, 3,497 organizations, 10,353 persons, 5,191 activities, 2,499 notes, 56,330 change rows with actor and source (`api`, `app`, `import-service`), 11 users | Bullet 2 (contacts: 1,340 persons and 427 organizations created by the job seeker's API scripts; recompute #16), the 98 leads left (recompute #11-12); Bullet 1 (the Tenders pipeline: 9 deal rows, 1 reached SHORTLISTED or DEMO; recompute #17); Bullet 3 (see below) | Verified (local); readable |
| Pipedrive lead labels | same, table `lead_label` | Three labels Hot, Warm, Cold, created 2025-05-26 (before the job); on leads: 2 Hot, 73 Warm, 2,011 Cold | Nothing: these are the account's own labels, not the job seeker's scoring. Fact 550's `inferred_note` already says there is no score field on leads | Verified (local); **do not use as tier evidence** |
| Pipedrive notes | same, table `note` | 2,499 notes; 263 begin as a "LEAD BRIEF" (a script-written company and contact brief); 1,457 contain "bant" and 189 of those also contain the letters hot, warm or cold, all dated 2026-06-15 to 2026-06-25, the dates of the script-loaded outbound lead batches | I read the content of 5 of the 189 (names not recorded here): all were lead briefs or contact-detail blocks, and "hot" matched "hotels". Only 1 note in the whole table mentions tier, priority or temperature. **Bullet 3's tier outcome is not derivable from this machine** | Verified (local) |
| Mailbox export | `inbox/elocity/workFiles/work-export.db`, `message` (3,423; 446 sent; 2026-04-13 to 2026-09-29) | Sent mail with recipients, times and threads | Bullet 5 (quote request sent 2026-06-04, replies in a "Breaker" folder: 25 inbound messages in 16 conversations; recompute #5: 12 companies replied within 24 hours, 4 with price and lead time); Bullet 2 (a contacts list sent to the sales director 2026-06-11, her report of an interested reply and an intro meeting 2026-06-15, from the cycle-times memory prompt) | Verified (local) |
| Outreach folder | same, `message`, folder "AL/DL Outreach" | 84 messages, 67 sent, 34 sent conversations, 2026-04-30 to 2026-05-28 | The older 61-of-132 thread line (no longer on the Resume); not a current bullet | Verified (local) |
| Calendar | same, `event` | 191 events (86 organized by the job seeker) | Meetings the job seeker set or joined (not the reps' meetings) | Verified (local); reps' calendars absent |
| Work SharePoint copy | `inbox/elocity/workFiles/export/sp/` (4 libraries: CRM and pipeline 44 files, Tenders 56, scraper data 86, documents 2, projects 1) and the Tender Calendar list (11 items) | Tender documents, a tender tracker spreadsheet, scraper outputs | Bullet 1: what the system produced and the dates of its runs; **no manual-check baseline** | Verified (local) file counts; contents not read |
| Cycle-times memory prompt | `inbox/elocity/workFiles/memory-prompts/1061-cycle-times.md` (2026-12-01) | Measured: 90 contacts at 23 distributor companies emailed 2026-06-04 15:51-15:53, about 23.5 hours after the CEO's request, first priced quote 62 minutes after the send; 140 leads loaded in about 27 hours; 1,340 people and 427 organizations by API; "Not measurable from raw: the 3-hour build vs 1-2 weeks (Fact 247), the tender system's before-and-after times" | Bullets 2 and 5; confirms the gaps in Bullets 1 and 2 | Verified (local) |
| Tender-system docs | `inbox/elocity/tender-tracking-system.pdf(.txt)`, `inbox/elocity/rebuilds/*-README.md` | A design document and READMEs of from-scratch public rebuilds ("No employer-specific data"); the original code and run logs are not held | Architecture, generations; **not** run counts or timings | Verified (local); original build history absent |
| Run logs | `phase1-run.log`, `dryrun-report.txt` | Logs of the 2026-10 export, not of the tender system | Nothing about the Resume lines | Verified (local) |
| Voice-agent database | `inbox/elocity/workFiles/elevenlabs.db` | 188 voice-agent conversations (Facts 306, 308) | Nothing for the Teams agent (Bullet 4); not shown to be the same system | Verified (local); **do not use for Bullet 4** |
| Teams chat or agent logs | none | | | **Absent** (Teams was out of scope of the export, `work-export.md`, Known edges) |
| Sent-mail records of the job-search itself | `scripts/mail/` | Code only, no data for Elocity | | Not relevant |
| Interview transcripts and drill answers | `inbox/elocity/narrative-elocity-drafted-story.md`, `tendertracker-elocity-drill-answers.md`, `public-draft.md` | The job seeker's recalled account | Context only; **the layer the ask says not to build from** | Verified (local) |
| `line_evidence` / `line_recompute` / `line_drill` | `portfolio.db` | 15 / 17 / 0 rows; all 17 recomputes matched | The counted numbers already pass; no drill has ever been run | Verified (local) |

### 2b. Easy Flux (Resume I Experience, 3 bullets plus one more)

| Source | Path | What it holds | Could re-derive or sharpen | Status |
|---|---|---|---|---|
| Pricing source PDF | `inbox/easyflux/easyflux-pricing-analysis-source.pdf(.txt)` | A course milestone document (M1-M3): the fee table for 4 pack sizes, the survey results slide | Bullet 2: the fee table recomputes (1-pack 94.66+5+0.90+40 = 140.56; 7-pack 304.66+10+1.80+40+28.52+5.13 = 390.11). Bullet 3: 31% (certification), 25% (price), 18% (bundle size), 24% (leak-proof); "Observations 480" | Verified (local); has internal inconsistencies, see 4.7 |
| Pricing and listing narratives | `inbox/easyflux/ap-*`, `al-*`, `ab-*`, `b2b-*`, `narrative.md`, the Amazon sub-project narrative | The job seeker's drill answers and drafts | Context; the funnel figures here are marked recalled | Verified (local) |
| Funnel spreadsheets and call logs (150, 22, 13, 2) | none | Facts 109-112 say counted "in his own spreadsheets and call logs at the time" | The whole Bullet 1 | **Absent**; the drill file says the figures were recalled, not pulled |
| Amazon Seller Central data, listing database, SKU list, keyword Python script | none | "the surviving working files (like the Listings SQLite database) no longer exist" (narrative line 163) | Bullet 4 | **Absent** |
| Storefront screenshots (12), product images (8) | on the laptop, per the drill file | Live price grid, store pages | A live-price check of Bullet 2; proof of the 5-page store | **Absent on this machine**, exist elsewhere (Unverified: not seen) |
| Conjoint raw data (survey export, regression workbook) | none | | The 480 and the 31% | **Absent** |
| Offer-letter email and PDFs | `inbox/easyflux/*Congratulations*.pdf(.txt)` | Dates and role | Dates, title | Verified (local) |
| Competitor and WTP papers | `khattak-et-al-...pdf(.txt)`, others | Third-party research | A benchmark for WTP, not the job seeker's work | Verified (local) |

### 2c. Thesis and Leadership

| Experience | Source | Status |
|---|---|---|
| Thesis (Resume I Projects) | `inbox/pla-lattice-3d-printing.md` (distilled narrative; says the final report PDF sits at a laptop path) | The report itself is **absent** on this machine; only the job seeker's distillation is here |
| Leadership (RSD) | No file in `inbox/` | **Absent**: Facts 175-181, 549 rest on the job seeker's account (Fact 178 budget "no copy held", Fact 549 month "recalled") |

### 2c-bis. Other stores and history

| Source | Path | Present? | What it could settle |
|---|---|---|---|
| Drafts of past Documents | `/home/joy/navigator-data/drafts/` (14 folders: issues 732-1168, jobs 10, 30, 54, a voice test) | Present | What was sent or drafted; not raw work data |
| Database history | `/home/joy/navigator-data/history/*.sql` (portfolio, navigator, freelance dumps) | Present | When a Fact or number changed (the funnel sequence above came from `row_history` in `portfolio.db`, which is the same record) |
| Backups | `/home/joy/navigator-data/backups/` (about 40 dated copies, 2026-11-18 to 2026-12-18) | Present | Earlier states of a row; nothing new about the work |
| `row_history` | `portfolio.db` | Present | Dated provenance of each Fact change; used for Facts 109-110 |
| Git history of the builds | none in this repo; `inbox/elocity/rebuilds/` holds READMEs of from-scratch public rebuilds | The original code and commit history are **absent**; whether each rebuild repo is public is Unverified | Architecture and test counts of the rebuilds, not the original's run counts or dates |
| Easy Flux or thesis code, notebooks | none | **Absent** | Bullet 4's keyword script |

### 2d. Facts tagged recalled, assumed or approximate, and what could settle each

| Fact | Figure (printed on Resume I) | Provenance in `portfolio.db` | Raw source that could settle it |
|---|---|---|---|
| 562 | 3 hours to 10 minutes (Bullet 1) | Picked scenario "C", `basis=recalled`, `approx`; `inferred_note` and repeats 4a #7: "assumed" | Nothing for the "before". The "10 minutes" could be timed on a run today. The "3 hours 25 minutes" can be re-measured today: time five manual runs of the 5-portal check (Rule of Five, `resume-impact-math.md` 2.3) |
| 247 | 3 hours, not 1-2 weeks (Bullet 2) | The job seeker's words 2026-09-27: "took like 3 hours and by hand maybe a week or two"; `recalled` | Memory prompt says not measurable from raw. A timing of N records by hand (the per-contact minutes) would turn it into a decomposed estimate |
| 532 | hot leads reply or book 3+ times as often as cold (Bullet 3) | Multiple choice "n3- b" to an assistant-written question (a: about 2x, b: about 3x or more); `recalled` | Nothing on this machine: no tier per lead is recorded in the export; reps' calendars and replies in their mailboxes are absent. Only the job seeker's scoring spreadsheet or scripts (not held here) or a rep could settle it |
| 534 | 9+ hours a week (Bullet 4) | Multiple choice "n5- c" (a 1-3, b 4-8, c 9+); `recalled`, ownership `contributed` | Nothing on this machine. A rep count and a per-rep minutes figure from the reps themselves |
| 349 | about 5,100 organizations before dedup (not on Resume I now) | "remembered by the job seeker" | Pipedrive export plus `change` history may show it |
| 291, 292, 294, 296, 530, 531, 533 | outreach, scoring, dashboards, training counts (not printed on Resume I) | `recalled` | Mail and Pipedrive for 291, 292, 294; no source for 530, 531, 533 |
| 109-112 | funnel 150, 22, 13, 2 (Easy Flux Bullet 1) | Drill file 2026-08-30: recalled, 150 approximate. Read-back 2026-09-27: "1. Confirm", "1. Exact"; `fact_number` now `exact / documented`, note "spreadsheets and call logs, read at the time" | No raw on this machine. Open: was the sheet read, and whose counts (job seeker's or both interns') |
| 238 | 480 respondents (Bullet 3 prints "480-buyer") | `documented` from `master_cv_draft.pdf`; source slide says Observations 480 | The survey export (absent); the PDF's own wording |
| 87 | 10+ SKUs | `at_least`, no source | Seller Central (absent) |
| 150 | 10+ papers (thesis) | `at_least / documented` | The thesis report's reference list (absent on VM) |

---

## 3. Methods research

I searched the open web without any personal detail. The weakest part of this pass: web search returned mostly vendor blogs; first-party pages are marked below, everything else is **search-only**. The repo already holds the strongest career-office primaries (Yale, MIT, Emory, Carleton, Wharton, Columbia, UConn, NACE) in the notes cited in section 1; I use them by citation.

### 3a. The achievement interview, counterfactual probing, the "so what" ladder

- **What it is.** Interviewers (career counselors, resume writers) ask a chain of questions per task until a countable change, a named user, or a decision appears. Career offices publish the first rungs: what, how, why, impact; how many, how much, how long, how often; scale, time saved, users, percent of old process replaced (Emory; Carleton; Wake Forest; Wharton: `resume-task-to-achievement.md` 2.1, Verified there). The "so what" step asks of each statement what difference it made and to whom; the Ladders has a page titled "answering the so what interview question" (**search-only**; direct fetch returned 403; https://www.theladders.com/career-advice/answering-so-what-interview-question, 2026-12-18).
- **Counterfactual probing.** I could not find a first-party source that teaches "what would have happened without you" as a named step: a search for it returned only general achievement-discovery material (**search-only**; Chameleon Resumes https://chameleonresumes.com/how-write-achievement-based-executive-resume-bullet/ and a Jobscan checklist asking "what was the outcome" and "can it be quantified"). Wake Forest's "Did I achieve more with less?" and Wharton's "if your work were implemented, what would be the expected result" are the nearest primaries (Verified in `resume-task-to-achievement.md`). **Judgement:** the counterfactual is the right question for a builder of tools, because the answer is the baseline ("before the system, the check was done by hand, 5 sites, each day").
- **Worked ladder on Bullet 1** (Judgement). Built a tender-discovery system. So what? It checks 5 portals daily and puts tenders in the CRM. So what? The old way was a person visiting 5 sites and typing into Pipedrive (Fact 21). How long? The job seeker's pick: 3 h 25 min (a decomposed estimate, not measured). Who noticed? The sales director and the people who bid (witness, not yet asked). What happened next? 9 of 19 tracked tenders got a deal, 1 reached the shortlist (counted, recompute #17). The bullet is the last two answers; the first four are the interview.
- **Who should do the asking.** Evans' brag-document guide and the career offices both assume the writer answers; the only outside asker in the sources is a manager or a peer pair ("pair up and review each other's documents") (**Source (fetched)**: https://jvns.ca/blog/brag-documents/, 2026-12-18). Judgement: Claude asks, but only what the raw data cannot answer (section 5).

### 3b. Impact math: time x frequency x people, funnel against a baseline, cost or delay avoided, annualizing, assumptions, conservative figure

- **What it is.** Small formulas with each input marked counted or assumed; the conservative end is printed. The full table is `resume-impact-math.md` 2.2; the estimate ladder is 2.3 (Hubbard: a measurement is a narrowed range, Rule of Five, Fermi decomposition; Verified there from Hubbard Decision Research's 2020 deck). Web pass found one common vendor formula, hours saved = manual time per task x number of tasks (**search-only**, Resumly blog, vendor, treat as illustrative), consistent with the table.
- **Defensible baselines, first party.** (i) Rep time: Salesforce's State of Sales 2024 page says "Sales reps report spending 70% of their time on non-selling tasks"; survey of about 5,500 sales professionals in 27 countries, run 2024-03-08 to 2024-04-18, "double-anonymous" (**Source (fetched)**: https://www.salesforce.com/news/stories/sales-ai-statistics-2024/, 2026-12-18; the full report and the definition of "non-selling" were not read). An earlier edition reported 28% of time selling (**search-only**, https://www.salesforce.com/news/stories/sales-research-2023/). Use: to size a claim about admin time rep-by-rep, not to prove one. (ii) Cold-email reply rates: already in `resume-merging-result-numbers.md` (Belkins 0.45%, Woodpecker 1.5%, Instantly 3.43%, Hunter 4.5%), each with its denominator; not redone. (iii) Speed to lead: `resume-impact-math.md` row "Speed" (Oldroyd et al. 2011, Reported only).
- **Where I found no primary baseline:** time to monitor public procurement portals by hand; duplicate-record rates for a CRM of a given size; field-sales conversion for small-business sample pitches. Judgement: the job seeker's own five timed runs (Rule of Five) beat any outside average for the first.
- **Annualizing.** Only if the run frequency is a counted fact and the end of the window is dated; otherwise print the per-run or per-week number (`resume-impact-math.md` 2.2, "annualise only if the run frequency is real").

### 3c. Pain mapping from target job postings

- **What it is.** Take the pain words in postings and map each to a raw fact that answers it. The local corpus (`docs/research/gtm-engineer-corpus/postings.jsonl`, 56 full-text postings, pulled 2026-12-01) is the source; I used it instead of a new web search. Counts of postings mentioning each word (case-insensitive substring, this session, **Verified (local)**, rough because substrings catch other senses): scale 44, pipeline 34, speed or faster 24, metric or measure 22, enrich 22, manual 17, routing 17, adoption 16, data quality 13, conversion 12, duplicate 10, hours 9, ROI 5, lead scoring 3, reply or response rate 2.
- **Reading (Judgement).** The postings ask for scale, a pipeline, speed and a metric far more than for a named tool. That maps to: "pipeline" to the funnel chain (7,670 to 634 to 98); "manual" and "hours" to the tender check and the enrichment time; "adoption" to the Teams agent (a rep who could not use Pipedrive now does) and the lead tiers (reps used them, Fact 357); "data quality" and "duplicate" to the dedup work (not on Resume I now; Fact 234, source "company work files, not held"). "Lead scoring" appears in only 3 of 56 postings, so Bullet 3's number matters less to this reader than its adoption.
- **Method to apply per target job:** take the 3-5 nouns in the posting's first paragraph; for each, name the Fact whose number answers it; a number with no such mapping goes to the interview or is cut (D4).

### 3d. Choosing 3-4 signature stories and positioning

- **What it is.** Pick the few stories that carry the whole positioning; every other line supports them. Career-change coaching pages say to build the story from reasons, past experience and concrete examples (General Assembly) and to use STAR or SOART on the chosen accomplishments (Citrus College, a Lynda course) (**search-only**, https://generalassemb.ly/blog/how-to-explain-your-career-change-during-an-interview, https://citruscollege.edu/studentservices/supportservices/career/guides-interviewing.html). None of these sources says how many stories or how they relate to resume bullets. The repo has the closest basis: Wharton's "bullets that build upon each other" across a junior's bullets (`resume-task-to-achievement.md` section 6, Verified there).
- **Selection test (Judgement).** A story is signature when (1) it carries a counted outcome a stranger can recompute, (2) it maps to a posting pain from 3c, (3) a named person could confirm it, (4) it survives the mock interviewer. Applied to the current Resume: the supplier-quote story and the tender story pass 1-3 today (recompute exists); the contact pipeline passes 1 and 2; the Teams agent passes 2 only; the funnel and pricing stories at Easy Flux pass 2 only.
- **Positioning.** The Summary names four things built (`resume-summary-structure.md`); a signature set of three (tenders, contacts-to-leads, supplier quotes) would let the Teams and scoring bullets shrink to one clause each (Judgement; a change to the Resume's structure is the job seeker's).

### 3e. Proof artifacts: links, screenshots, named witnesses, references

- **What it is.** An artifact or a person a reader can check. Evans: attach "graphs / charts / screenshots to show the effects of what you did" and find the work again from "pull requests, tickets, launch emails, design documents" (**Source (fetched)**, https://jvns.ca/blog/brag-documents/). The OPM-style verifier test and "a person who could vouch for the line should exist" are already in `resume-identifying-achievements.md` test 10. Web pass on proof links: one talent-development article argues the resume stays the record with a few key claims tied to evidence (ATD, **search-only**, https://www.td.org/content/atd-blog/the-evidence-employers-miss-when-a-resume-is-the-only-link); another cites a March 2026 Robert Half survey that 65% of U.S. HR leaders say application volume makes it harder to verify skills (The Interview Guys, secondary, **search-only**, https://blog.theinterviewguys.com/?p=11490); Enhancv notes some reviewers skip links (**search-only**, https://enhancv.com/blog/links-in-resume/). I found nothing first-party on screenshots or named-supervisor references.
- **Constraint here (Judgement).** Elocity's records are confidential (the work export's placeholder rule), so the artifact must be a sanitized one: the public rebuild READMEs exist (`inbox/elocity/rebuilds/`, public repos named in them; whether each repo is public today is Unverified), counts and charts with names removed, and a named witness who agrees to be listed. The repo's rule that Resume links go through `resume-links-and-status-labels.md` applies.

### 3f. Junior and career-switcher scope and value

- Covered in `resume-task-to-achievement.md` section 6 (MIT, Penn, Wharton, NN/g, Carleton; 2-4 bullets) and `resume-signals-of-potential.md` (accomplishments predict better than years). New from this pass: NACE Job Outlook 2025 reports 64.8% of employers use skills-based hiring for entry-level hires and strongly consider major, industry and internship experience (**search-only**, https://naceweb.org/about-us/press/the-attributes-employers-look-for-on-new-grad-resumes-and-how-to-showcase-them and the search summary; the "nearly 90% problem-solving" figure came from a secondary write-up and is **Unverified** against NACE). **Judgement:** for a 4-month role and a 2-month internship, the value shown is (a) what was built and who used it, (b) one counted outcome per story, (c) the speed or breadth of delivery a person alone could not do by hand, (d) a witness.

---

## 4. Worked proof of method on the current bullets

Conventions: **Inputs** with their tag; **Formula**; **Result**; **Assumptions**; **Conservative** and **Stronger** lines follow `wording.md` (verb-first, no hedge words, no "solo", count with base). Every computed number is a memory prompt (ADR 0008). "Proof" says what a stranger would need.

### 4.1 Elocity bullet 1: tender-discovery system (Facts 12, 13, 35, 21, 24, 25, 562)

| Item | Content |
|---|---|
| Inputs | Portals monitored: 5 on 2026-07-19 (Fact 24, documented). Real tenders in the tracker: 19; with a deal link: 9; test rows: 3 (Fact 25; recompute #17). Tenders-pipeline deal rows ever created: 9 (8 not deleted); 1 reached SHORTLISTED or DEMO (recompute #2, #3, #6, #8, #17). Daily manual check: 205 min; daily review: 10 min (Fact 562, picked scenario, **assumed**). Sub-fact: the tracker's other 3 rows were tests (excluded). |
| Formula | Time saved per day = 205 - 10 = 195 min = 3.25 h. Per 5-day week = 16.25 h. Counts: 9 of 19 tracked tenders had a Pipedrive deal link (47%); 1 of the 9 tender deals reached shortlist. |
| Result | 3.25 hours a day; 16 hours a week; per month (4 weeks) 65 hours. "Weeks live" is not recorded on this machine (run logs absent), so no period total. |
| Assumptions | The 205-minute baseline is an assumption (pick "C"); working days per week 5 (Judgement); the 10 minutes is the same assumption. Whether the 9 deals were opened by the system or the tracker's link was added by hand is not shown in what I read (Unverified). |
| Conservative line | "Built a tender-discovery system in 3 generations that checks 5 Canadian portals in one daily run; 9 of the 19 tenders it tracked have a Pipedrive deal" (worded to Fact 25: a deal link, not who created it; drops "from 3 hours" and "real", repeats 4b #3). |
| Stronger line | Keep "from 3 hours to 10 minutes" only after the timing in "Proof" below; add the second counted outcome: "1 of the 9 deals reached shortlist" (a conversion the sales director owns). |
| Proof it needs | Five timed manual runs of the 5-portal check today (any five days, same portals), median and range. The sales director's confirmation that the old routine was daily and about that long. The tracker file in the SharePoint copy (dated rows) to confirm the 19 and the run dates. Absent: run logs; original code. |
| Cannot derive | The "before" time. The word "human check after wrong fields slipped through" is the job seeker's story (repeats 4b #4), not raw. |

### 4.2 Elocity bullet 2: contact-finding pipeline (Facts 233, 543, 553, 248, 353, 247)

| Item | Content |
|---|---|
| Inputs | 7,670 projects in; 634 contacts and 309 leads created in Pipedrive (Fact 233, documented); 211 leads without a contact deleted by the rep, 98 left (Fact 543; recompute #11, #12); 1,340 persons and 427 organizations created by the job seeker's API scripts across the export (recompute #13-16, #1); build time 3 hours vs 1-2 weeks (Fact 247, **recalled**); the contacts list was sent to the sales director 2026-06-11 and an interested reply with a booked intro meeting was reported 2026-06-15 (cycle-times memory prompt, Verified (local), mail). |
| Formula | Yield = 634 / 7,670 = 8.3% of projects ended with a contact in the CRM; leads with a contact = 98 / 309 = 32% of those created (the rest were deleted because they had none). By hand: 1 week = 40 h, 2 weeks = 80 h (8-hour days, Judgement), so 3 h against 40-80 h = 13x to 27x. A per-contact check: 634 contacts / 3 h = 211 contacts per hour; a hand rate at an assumed 10 minutes each = 6 per hour, 106 hours. |
| Result | 8.3% yield; 98 leads with a named contact; 13x or more on time (assumption-based). |
| Assumptions | 8-hour days; the 1-2 weeks is the job seeker's recollection, not measured; whether the 3 hours include the review and clean-up is not stated. Whether the 98 and the 634 come from the same run is Fact 233-543's chain (confirmed rows). |
| Conservative line | "Built a contact-finding pipeline (Claude Code waterfall using Clay, Hunter and web search) that turned 7,670 Toronto projects into 634 CRM contacts and 98 leads with a named contact" (counts only). Drops "nobody was calling" (repeats 4a #1: no Fact) and the time comparison. |
| Stronger line | Add the outcome the mail shows: "...the contact list led the sales director to an intro meeting within 4 days" (needs her confirmation; she is the owner of that outcome, so the line states the sequence, not credit for the sale). Or add "3 hours" only after a timed rate on 5 sample contacts. |
| Proof it needs | The 4-day mail pair (raw, in `work-export.db`), the Pipedrive counts (recomputed), five hand timings, the sales director's one-sentence confirmation. |
| Cannot derive | The 1-2 weeks. |

### 4.3 Elocity bullet 3: lead scoring (Facts 242, 357, 519, 520, 532, 550)

| Item | Content |
|---|---|
| Inputs | A fit-based score (company type, project size or stage, region, job title) into hot, warm, cold tiers (Fact 242, documented by the job seeker; run by hand); reps used scores to pick which leads to work first (357, `contributed`); hot-tier leads reached faster (519); "3 times or more" (532, picked option b, **recalled**). No tier per lead is recorded in the export: the 189 notes with a BANT word and the letters "hot" are script-written lead briefs for the outbound batch ("hot" matched "hotels"), and the account's own Hot/Warm/Cold labels (2 / 73 / 2,011) predate the job. |
| Formula | Reply-or-booking rate per tier = leads with a reply or booking / leads in the tier; ratio = hot rate / cold rate. Possible only if the job seeker's scoring spreadsheet or scripts (not held here) give the tier per lead, and replies and bookings can be matched to those leads. n per tier is not known. |
| Result | **Not derivable from this machine.** Even with the scores, a rate on few hot leads is unstable (`resume-impact-math.md` 2.2 "print the raw pair"). |
| Assumptions | Replies from leads would be in the reps' mailboxes (the export holds only the job seeker's); bookings in reps' calendars (absent). Each is Unverified. |
| Conservative line | "Scored inbound leads on fit and BANT into hot, warm and cold tiers, written to each lead's CRM note so the reps could work the hot ones first" (Facts 242, 550, 357; the "so reps who had worked leads in no set order" clause has no Fact, repeats 4a #2). |
| Stronger line | If the job seeker or a rep can supply the counts: "...hot leads replied or booked in X of N cases against Y of M for cold leads" (a pair with both bases, per `wording.md`). Otherwise keep the conservative line and let the number go (a rate with no base reads as implausible to a GTM reader, `resume-merging-result-numbers.md` verdict table). |
| Proof it needs | The scored list with outcomes, or a rep's confirmation that they used the tiers (Fact 357 is `contributed`). |
| Cannot derive | "3+ times" today. |

### 4.4 Elocity bullet 4: Teams-to-Pipedrive agent (Facts 240, 535, 536, 537, 534)

| Item | Content |
|---|---|
| Inputs | The agent connects to Pipedrive by API and to Teams (535, 536, solo); a rep who could not use Pipedrive now chats to the CRM (537); "9 or more hours a week" for the reps (534, multiple-choice "c", `contributed`, **recalled**). Pipedrive `change` rows by `api` source from users other than the job seeker exist (25 to 659 rows each for 6 users), but nothing identifies which came from the agent (Unverified). |
| Formula | Hours saved per week = reps using it x minutes per rep per day x days. Inputs: reps using (unknown), minutes (unknown). "9 hours" as one figure fits e.g. 3 reps x 36 min x 5 days, but that is an example, not a derivation. |
| Result | **Not derivable.** The Fact 534 pick is a bucket the assistant wrote (a 1-3, b 4-8, c 9+); a bucket anchors the answer. |
| Assumptions | n/a |
| Conservative line | "Connected an AI agent to Pipedrive and Microsoft Teams so reps update the CRM from Teams chat, including a rep who did not use Pipedrive" (Facts 535-537; also drops "could not open", repeats 4b #5). Drop "saving the reps 9+ hours a week". |
| Stronger line | A count of reps who used it and of CRM writes made through it, from the agent's service-user rows if one exists in `change`; or one named rep's sentence. |
| Proof it needs | The agent's identity in the Pipedrive user list or the API token owner; a rep's confirmation; the number of reps. |
| Cannot derive | The hours. |

### 4.5 Elocity bullet 5: circuit-breaker quotes (Facts 311, 312, 313)

| Item | Content |
|---|---|
| Inputs, three counts, none picked | (a) Fact 311: 102 emails to distributor contacts at 27 companies (documented; the Fact adds that the email was first tested on the sender). (b) My count from `work-export.db`, this session, subject filter "breaker", sent 2026-06-04: 103 messages; 98 recipient rows outside the Elocity domain, 93 distinct outside addresses, 25 outside domains; 5 messages with an Elocity-domain recipient (self-test and internal). (c) The cycle-times memory prompt: 90 contacts at 23 distributor companies emailed within 3 minutes (2026-06-04 15:51-15:53). Replies: 25 inbound messages in 16 conversations in the "Breaker" folder, 2026-06-04 to 06-08; recompute #5: 12 companies replied within 24 hours, 4 contacts gave price and lead time (two blind runs matched). Request: 2026-06-03 16:17; first priced quote 62 minutes after the send (about 24.6 hours after the request). |
| Formula | Reply rate by company = 12 / 27 (or 12 / 25 or 12 / 23, depending on which company count stands); quote rate = 4 of those; request-to-first-quote = 16:53 on 06-04 minus 16:17 on 06-03. |
| Result | The three sender counts disagree (102, 98 or 103, 90): they are different cuts of the same send (a one-subject filter, a one-minute window, an all-recipient list). A reconciliation is needed before any is printed. |
| Assumptions | "Breaker" is the subject filter; mails sent outside 2026-06-04 are a different batch (2 more on 2026-07-02). Whether any outside domain is a free-mail domain: the query found none. |
| Conservative line | "Got quotes within 1 day for 30 units of a hard-to-find circuit breaker, emailing 102 contacts at 27 distributors" (current line; the count is Fact 311 but must be reconciled). |
| Stronger line | "Emailed [N] distributor contacts in one day for a hard-to-find breaker; 12 companies replied within 24 hours, 4 with a price and lead time" (recompute #5; [N] and the company base to be fixed after the reconciliation, 93 to 102 and 23 to 27 on the three counts). |
| Proof it needs | The reconciliation of the three counts; the quote file in the mail attachments (category: a price sheet; contents not read); the CEO's confirmation of the request time. |
| Not derivable | Money saved or the order value: the job seeker did not place the order (Fact 313). The spread between the best and worst quote could be computed from the price sheet, but it is not a saving without an alternative (Judgement). |

### 4.6 Easy Flux bullet 1: B2B field demo funnel (Facts 103, 109-113)

| Item | Content |
|---|---|
| Inputs | List of 800 prospects (drill answer, recalled); contacted 150; meetings 22; sample requests 13; orders 2, handed to the director; two interns (Fact 103). Status, dated: the drill file (2026-08-30) says recalled, not pulled from the sheet, 150 approximate; the Read-back (2026-09-27) has "1. Confirm" and "1. Exact", and `fact_number` is now `exact / documented`. |
| Formula | 22/150 = 14.7%; 13/22 = 59%; 2/13 = 15.4%; 2/150 = 1.3%; coverage 150/800 = 18.75%. Per-intern share unknown (the other intern's numbers are not recorded). |
| Result | A funnel with the strongest step at meeting to sample (59%). A baseline for field B2B conversion was not found from a primary source; the repo has none (Unverified). |
| Assumptions | The 150 and the others are the two interns' combined or the job seeker's own (Fact 103 says "one of two interns"; Facts 109-112 say "his own ... records", `collaborated`). That ambiguity is a truth-qualifier question (D1). |
| Conservative line | "As one of two interns, took a live biodegradability demo to 150 Udaipur businesses, setting 22 meetings, 13 sample requests and 2 orders handed to the director" (drop "(15% of contacts)" per repeats 4a #4; the chain itself shows it). |
| Stronger line | Add what the 2 orders were worth (order value, from the director) or that the director took the pitch format on. Neither is recorded. |
| Proof it needs | The spreadsheets and call logs (absent), or the director's confirmation of the order count and the interns' count. Ask whether the sheet was actually read (the Facts say so since 2026-09-27) and whose counts these are. |

### 4.7 Easy Flux bullet 2: Amazon pricing model (Facts 44, 45, 47, 49, 59, 195, 369, 564, 565)

| Item | Content |
|---|---|
| Inputs | The fee table in the source PDF (Verified (local)): base price per pack 35; shipping 59.66; closing fee 5 (10 for 7-pack) with GST 0.90 (1.80); marketing 40; referral fee and GST only on the 7-pack (28.52 and 5.13). Totals 140.56, 210.56, 280.56, 390.11 for 1, 3, 5, 7 packs. |
| Formula | Sum check: 94.66 + 5 + 0.90 + 40 = 140.56; 304.66 + 10 + 1.80 + 40 + 28.52 + 5.13 = 390.11. The floor is a break-even price per pack size; margin per pack = live price - floor. |
| Result | The range 140.56 to 390.11 recomputes from the PDF. The same slide (page 2) carries a screenshot of the live listing whose pack boxes read, in small print, 3-pack 230, 5-pack 280, 7-pack 390 (I read them from the rendered page; undated screenshot). Against the floors 210.56, 280.56 and 390.11 that is +19.44 on the 3-pack, -0.56 on the 5-pack and -0.11 on the 7-pack. Two readings fit equally. (1) The 5-pack and 7-pack prices equal their floors to within 0.56, which fits the bullet's claim that the live price was set from the cost floor; the 3-pack sits 19.44 above. (2) If the "Base Price 35" per pack is production cost, those two sizes were priced at break-even, which a reader will ask about. The one question that separates them: what is the Base Price 35 (production cost, or a transfer price that already carries the company's margin)? The screenshot date and whether prices changed later are Unverified. Also: the selector shows pack sizes 3, 5 and 7, while the Resume says 4 pack-size variations (Fact 565 includes a 1-pack); not blocking. |
| Assumptions | The PDF is a course milestone submission of the same work (the job seeker confirmed the work was done at the internship, `ap-drill-answers.md`); "took it live" had the director's confirmation (Fact 49, a truth qualifier the bullet drops, repeats 4a #5); the A/B test did not reach a result (Fact 195), so "set up an A/B test" is a setup, not a result (repeats 4a #6). |
| Conservative line | "Built the full-cost price floor for 4 pack sizes of an Amazon listing, INR 140.56 to 390.11, checked it against competitor prices and set the live prices with the director's confirmation" (adds the qualifier, drops the A/B clause or keeps "set up an A/B test" as a final clause only if the space allows). |
| Stronger line | "...so no listing price sat below its full cost" if the live prices are confirmed above the floors (needs the screenshots). |
| Proof it needs | The live listing screenshot or page capture with prices (laptop); the director's confirmation of the price decision. |

### 4.8 Easy Flux bullet 3: conjoint survey (Facts 48, 51, 52, 60, 238)

| Item | Content |
|---|---|
| Inputs | Six attributes (Fact 52); importance shares in the source PDF's last table: certification 31% (0.408), price 25% (0.335), leak-proof 24% (0.313), bundle size 18% (0.235), eco-paper 2%, known brand 0.5%; "Observations 480" on the regression panel; Fact 238 480 respondents; the Resume prints "480-buyer". |
| Formula | Importance = attribute range / sum of ranges (as the PDF's table states; ranges 0.408, 0.335, 0.313, 0.235, 0.032, 0.006 sum to 1.329; 0.408/1.329 = 31%, 0.335/1.329 = 25%: the table recomputes). I did not recompute the regression (no data). I viewed the rendered slides (pages 8-10): the same page shows "CPCB_Certified: +0.773" in the text and 0.40836 in the right-hand chart, and "Price: -0.0223" beside "Coefficient: -0.031". The bar chart and importance table label the attribute "BPI Certified" while the survey slide names CPCB, and one slide spells it "cBCP". So the inconsistency is in the slides, not a text-extraction artifact (Verified (local), viewed). |
| Result | The "31% against 25%" claim traces to one table in the PDF, with its own inconsistencies. A reader who opens the PDF and finds two certification figures (0.773 and 0.408) will ask. |
| Assumptions | A "respondent" count is not in the PDF; "buyers" rests on the drill answer "real Amazon buyers" (job seeker, unverified). |
| Conservative line | "Ran a 6-feature conjoint survey of 480 responses that showed certification carried 31% of purchase importance against 25% for price, and priced the listings from it alongside the cost floor" (uses the PDF's own word; repeats 4a #3). |
| Stronger line | Only after the inconsistency is explained: add the willingness-to-pay gap (certification effect divided by the price effect) as a rupee figure per pack. Not computed here because the two coefficient sets differ. |
| Proof it needs | The survey export (absent), the regression workbook (absent), a sentence on who the respondents were and how they were reached. |

### 4.9 Easy Flux bullet 4: keyword research and listings (Facts 66, 87, 95, 100, 101)

| Item | Content |
|---|---|
| Inputs | Python correlation of keyword flags against rating, review count and Best Seller Rank (Fact 95, reconstructed, then confirmed from memory); 10+ SKUs (Fact 87, `at_least`, no source); 5-page store (Fact 66); "judged that ranking and visibility improved ... no figures were kept" (Fact 101); "still live a year later" (Fact 100). |
| Formula | None possible: no figures kept, the data is gone. |
| Result | Scale only: 10+ listings, 5 pages, 1 keyword list reused across SKUs. The recheck of "still live" was 2026-08-26 and is not current (repeats Part 1, row 5). |
| Conservative line | The repeats note's A2 or E rewrite (no new figure). |
| Stronger line | None from raw. A live-page capture today would show what exists now (count of live SKUs, rating and review counts, Best Seller Rank), a snapshot that can be dated; it would not show change. Whether to show it is the job seeker's call (Claim limit 25 notes a known error on one listing). |
| Proof it needs | A dated capture of the live storefront; a witness is the director. |

### 4.10 Thesis and Leadership (not in the ask's counts, shown for completeness)

Thesis (Facts 150, 151): 10+ papers is `at_least`; the settings 45 mm/s, 175 C, 180 C are Fact 147 (not cited by the bullet, repeats 4a #12); the report is absent here. Leadership (Facts 175-181): 150 performers, an in-kind sponsor, a budget "about INR 3 lakh" with no copy; no raw; worth is scope only. Judgement: these two lines show range, not worth; do not spend effort building them.

---

## 5. Interview kit: questions an expert would ask, and what would answer them first

Ask the job seeker only the rows marked "ask". "R" = a raw source could answer; Claude checks it first.

### 5a. Elocity

| # | Question | Type | Raw source that might answer | Ask? |
|---|---|---|---|---|
| E1 | Before the tender system, how did you or the team find tenders, and how long did one pass take, timed on a real day? | Baseline | None for the past; time five manual runs today | Ask, then time it |
| E2 | Who used the daily result, and who noticed it was in place? | Who noticed | Tender Calendar list (11 items), SharePoint files, Pipedrive deal owners | R first; ask for the name |
| E3 | What would have happened to the 19 tenders without it? Did any get missed in the weeks before? | Counterfactual | Mail (missed-tender threads), the Tender Calendar | R first |
| E4 | Of the 9 deals, how many were created by the system and how many by hand? | Attribution | Pipedrive `change` source and actor on those deals | R |
| E5 | What happened to the 1 that reached shortlist? Was a bid submitted, and what stage is it in now (6-month cycle, Fact 296)? | Outcome | Pipedrive stage history; mail | R |
| E6 | Why 3 generations? What went wrong in the first that the third fixed (specific, not story)? | Judgement shown | Rebuild READMEs, the design PDF | R, then ask |
| E7 | For the contacts pipeline: how many of the 634 contacts did the reps actually use? Replies? | Adoption | Pipedrive activities on those persons; mail | R |
| E8 | What did a contact cost by hand: how long to find one, in minutes, on 5 you pick now? | Baseline | None | Ask, then time it |
| E9 | The sales director's intro meeting on 2026-06-15: was it from your list; what came of it? | Outcome and witness | Mail thread (raw) | R, ask for her confirmation |
| E10 | For lead tiers: where are the scored leads now (spreadsheet, scripts)? Did any hot lead become a deal? Which rep can say they used the tiers? | Adoption and outcome | None on this machine; deals linked to leads only if the scored list is found | Ask |
| E11 | For the Teams agent: how many reps used it, how often, doing what? Where is the agent registered (name of its Pipedrive user or token)? | Scale and adoption | `change` rows by service user; Teams logs absent | Ask for the identity; R for counts |
| E12 | What did the quote request cost the company if not done this way (a broker, days of waiting)? Who decided to order and from which of the replies? | Cost avoided | Mail; the price sheet; the order is not yours (313) | Ask only the alternative |
| E13 | What changed after you left: did any of the five things keep running (Fact 524 unknown)? | Durability | Pipedrive activity after 2026-08 | R (system data after the leaving date) |

### 5b. Easy Flux

| # | Question | Type | Source | Ask? |
|---|---|---|---|---|
| F1 | In September you confirmed the funnel as exact. Did you read it off the sheet then, or recall it? Are the counts yours or both interns'? | Provenance | Spreadsheet absent; `row_history` shows the confirmation | Ask (narrow) |
| F2 | What was an order worth, and did the director repeat orders from those two? | Money | None | Ask; director as witness |
| F3 | What did the director do with the demo format afterward? | Adoption | None | Ask |
| F4 | What was the live price of each pack size and who confirmed? | Baseline for margin | Screenshots (laptop) | R on laptop, then ask |
| F5 | What would the price have been with Amazon's native repricer, or without a floor? | Counterfactual | None | Ask |
| F6 | Who were the 480: how reached, Amazon buyers verified how? Is 480 respondents or observations? | Provenance | Slide says observations | Ask |
| F7 | Which of the two certification figures (0.773 or 0.408) is right? Is it CPCB or BPI? | Consistency | The PDF | Ask |
| F8 | Which Amazon number did you look at to judge ranking improved (Best Seller Rank, search position)? | Provenance | Seller Central absent | Ask (repeats Q2) |
| F9 | How many SKUs, exactly, and were they all yours? | Scale | Live storefront today | R on laptop |
| F10 | Did anyone besides you say the listings were good (director, a customer)? | Witness | None | Ask |

### 5c. Thesis and Leadership

| # | Question | Source | Ask? |
|---|---|---|---|
| T1 | What did the 10+ papers decide: which setting came from which paper? Did anyone test it? | Report (laptop) | Ask |
| L1 | How big was the audience, the budget used, the sponsor's value, what the guide or faculty said afterward? | None | Ask once; low priority |

---

## 6. How to judge: what, other than the job seeker or Claude, shows a line is right

| Judge | What it proves | Repo tool today | Gap |
|---|---|---|---|
| Raw-data recompute by a blind reader | A counted number equals the line | `yaarjoy-navi-blind-recompute` via `docs/agents/line-drill.md`; `line_recompute` 17 rows, all `matches`; `line_evidence` 15 rows | Only counted numbers; a time saved or rate ratio built on an assumption is outside the exemption and has no judge. No recompute exists for Bullet 3 (tier rates) or Bullet 4 |
| Named witness | A real person confirms the claim | Nothing records a witness. `line_drill.decision` exists but has 0 rows | A `witness` field per line (name, role, what they confirm, date, consent) in `line_evidence`. Judgement; a design choice for the job seeker |
| Cold cross-examination | The line survives questions | `yaarjoy-navi-mock-interviewer` (grades hold, soften, cut); `line_drill` has 0 rows, so it has never been run on a Resume line | Run it on the 8 bullets after the recomputes |
| Cold read as a recruiter | The page reads as claimed in 7 seconds | `yaarjoy-navi-resume-review` (3 standard-reading rules); the first-screen evidence in `resume-first-screen-reading.md` | It cannot check truth |
| Published benchmark | The number is plausible in the field | `portfolio.db` `benchmark` table exists with 0 rows; the cold-email table is in `resume-merging-result-numbers.md` | A benchmark table fed from first-party sources with source, year, denominator |
| Real reader outcomes | Readers act on the line | `applications` (4 applied, 3 rejected, 3 no response, 2 screening, 19 prospect, 24 skipped), `/yaarjoy-navi-log-outcome`, `resume-outcome-feedback-methodology.md` | N is far too small to judge a line; the methodology says wait for a pattern, use single-case design, never act on one rejection. Do not use outcomes to judge a line yet (Judgement from that note's section 4.4) |

**What is missing, in order of value:** (1) a recompute definition for the time-saved and rate-ratio lines (a decomposed estimate with each factor tagged, judged by the five-run timing); (2) witness recording; (3) a run of the mock interviewer on the eight bullets; (4) a filled `benchmark` table, only for numbers a reader would compare.

---

## 7. Revised prompt and recommended next steps

### Revised prompt (Judgement)

The original ask can be sharpened in three ways: name the target reader, say what counts as proof, and say what to do when proof is absent. A version:

> "For the GTM / RevOps roles in the corpus, make each Resume I bullet show what the work was worth, built from the raw data on this machine (the Pipedrive export, the mailbox export, the SharePoint copy, the pricing PDF), not from the Facts' wording or my story words. For each line: the formula, each input tagged counted, assumed or recalled; a conservative and a stronger version; and the proof that would convince a stranger (a recompute, a named person, a dated capture). Where the raw data cannot settle a figure, say so and ask me only that. Print only what a recompute or a named person can confirm; keep my recalled figures out of the lines until I have timed or checked them."

### Next steps, in order

1. **Settle two open points** (job seeker's answer): whose counts and what source the Easy Flux funnel rests on (it is already confirmed exact); 480 respondents or observations (and CPCB or BPI; which coefficient set).
2. **Blind recomputes** on three candidate lines (Claude, reads only): supplier quotes (reconcile 102 / 93-98 / 90 and the 12-of-27 replies), contact pipeline yield and the 4-day outcome, and the tender portfolio's dates. The lead-tier ratio cannot be recomputed from this machine. Each result is a memory prompt.
3. **Time five manual runs** of the 5-portal check and of finding 5 contacts by hand (the job seeker, 30 to 60 minutes in total). This turns the two "assumed" figures into measured ranges, or lets them go.
4. **Three confirming sentences** from named people (sales director, a rep, the Easy Flux director), each with permission to be a witness; drafting the request is Claude's job.
5. **Then rewrite** the bullets from the conservative lines in section 4, using the stronger lines only where the proof exists. A wording rewrite before steps 1-4 would repeat the story-wording problem.
6. **Run the mock interviewer** on the eight bullets, and record the witness fields (needs a repo change; the job seeker decides).
7. **Choose 3 signature stories** (Judgement: tenders, contacts to leads, supplier quotes) and let the rest shrink; a Resume structure change is the job seeker's decision.

---

## Questions for the job seeker (top)

1. You confirmed the Easy Flux funnel as exact on 2026-09-27 (earlier notes said recalled). Was the sheet actually read, and are the counts yours or both interns'?
2. 480 respondents or 480 choice observations? And is certification CPCB or BPI in your report?
3. Can you time five manual runs of the 5-portal tender check (and five hand contact lookups)?
4. How many reps used the Teams agent, and what name is the agent under in Pipedrive?
5. Who can confirm in one sentence: the sales director (contacts list, tender system), a rep (tiers, agent), the Easy Flux director (price, orders)? Are you comfortable with a named witness?
6. Which three stories do you want as the signature set?

## Not verified

- Web: all pages except Salesforce's page and Evans' post were seen as search excerpts only; the Ladders "so what" page and an MIT numbers page returned 403 and 404 on direct fetch. The Salesforce full report and its definition of non-selling were not read. NACE's "nearly 90%" is from a secondary write-up. No first-party source on counterfactual probing, screenshots or named references was found.
- Local: the 189 BANT notes were sampled (5 read), not all read; the Easy Flux price slide figures were read from a small-print screenshot; the SharePoint files, mail attachments and the price sheet were not opened; whether any tender deal was created by the system versus by hand; whether the Teams agent has a service user; the original tender-system code and run logs (absent); the Easy Flux spreadsheets, screenshots and survey export (absent or on the laptop).
- The Breaker counts depend on a subject filter ("breaker") and a single-day window; other sends may exist.
- All computations in section 4 are mine, arithmetic checked by hand, none recomputed by a blind agent.
- Whether the public rebuild repos are public today.

## Sources

| Source | Date | Used for | Tag |
|---|---|---|---|
| Julia Evans, "Get your work recognized: write a brag document", https://jvns.ca/blog/brag-documents/ | read 2026-12-18 | Evidence, numbers, results, pair review | Source (fetched) |
| Salesforce, "sales AI statistics 2024", https://www.salesforce.com/news/stories/sales-ai-statistics-2024/ | read 2026-12-18; survey 2024-03-08 to 04-18 | 70% of rep time on non-selling tasks, 5,500 respondents, 27 countries | Source (fetched) |
| Salesforce, "sales research 2023", https://www.salesforce.com/news/stories/sales-research-2023/ | 2026-12-18 | 28% selling time | search-only |
| Laszlo Bock, "My Personal Formula for a Winning Resume" (LinkedIn 2014) and its wording via Inc., https://www.inc.com/peter-economy/a-google-executive-reviewed-more-than-20000-resumes-heres-his-surprising-secret-for-writing-a-winning-one.html | 2026-12-18 | XYZ and baseline | search-only |
| The Ladders, "answering the so what interview question", https://www.theladders.com/career-advice/answering-so-what-interview-question | 2026-12-18 | "so what" rung | search-only (fetch 403) |
| Chameleon Resumes, https://chameleonresumes.com/how-write-achievement-based-executive-resume-bullet/ ; Jobscan, https://www.jobscan.co/blog/simple-formula-identifying-key-achievements-executive-resume/ | 2026-12-18 | Achievement discovery questions | search-only |
| General Assembly, https://generalassemb.ly/blog/how-to-explain-your-career-change-during-an-interview ; Citrus College, https://citruscollege.edu/studentservices/supportservices/career/guides-interviewing.html | 2026-12-18 | Career-change story and STAR on non-work stories | search-only |
| NACE, https://naceweb.org/about-us/press/the-attributes-employers-look-for-on-new-grad-resumes-and-how-to-showcase-them ; Job Outlook 2025 https://naceweb.org/research/reports/job-outlook/2025 | 2026-12-18 | Skills-based hiring 64.8% | search-only |
| ATD, https://www.td.org/content/atd-blog/the-evidence-employers-miss-when-a-resume-is-the-only-link ; The Interview Guys, https://blog.theinterviewguys.com/?p=11490 ; Enhancv, https://enhancv.com/blog/links-in-resume/ | 2026-12-18 | Proof links | search-only |
| Resumly vendor blog on time saved formulas, https://www.resumly.ai/blog/how-to-quantify-impact-of-process-automation-using-timesaved-and-errorreduction-stats | 2026-12-18 | Illustrative formula only | search-only, vendor |
| Hubbard Decision Research deck; Emory, Carleton, Wake Forest, Wharton, MIT, Yale, UConn pages | via `resume-impact-math.md`, `resume-task-to-achievement.md`, `resume-merging-result-numbers.md` | Methods | As tagged in those notes; not re-fetched |
| Local: `portfolio.db` (`fact`, `fact_number`, `fact_source`, `line_recompute`, `line_evidence`, `line_drill`, `benchmark`), `navigator.db` (`applications`), `pipedrive.db`, `work-export.db`, `memory-prompts/1061-cycle-times.md`, `easyflux-pricing-analysis-source.pdf.txt`, the `inbox/easyflux/*-drill-answers.md` files, `gtm-engineer-corpus/postings.jsonl`, `resume-story-wording-repeats.md` | queried 2026-12-18 | Everything marked Verified (local) | Verified (local) |
