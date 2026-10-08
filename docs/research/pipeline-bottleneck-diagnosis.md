# Research: how sales pipeline bottlenecks are found from stage conversion, time in stage, stuck deals and pipeline velocity

Sources read 2026-10-08. The question comes from issue 69. The job seeker used Pipedrive Insights (stage conversion, time in stage, stuck deals, comparisons across pipelines and reps, pipeline velocity) and "found the bottlenecks and fixed what was within their control". This file sets out the standard method, so a later session can walk them through recalling what they actually found. It does not say what they found.

**Read first, cited, not repeated here:** `docs/research/resume-missing-keywords-functions.md` §6 (what "funnel (stage-conversion) analysis" needs from a Bullet; Pipedrive's own name for the report).

**Tags**

- **[Verified: URL]**: I opened the page on 2026-10-08 and the claim is on it. Pipedrive Knowledge Base pages all showed "Last updated September 3, 2026" unless noted.
- **[Verified: spec]**: read in Pipedrive's published OpenAPI files, `https://developers.pipedrive.com/docs/api/v1/openapi.yaml` (v1.0.0) and `https://developers.pipedrive.com/docs/api/v1/openapi-v2.yaml` (v2.0.0), downloaded 2026-10-08.
- **[Search-only: URL]**: seen only in a search-engine summary. The page was not opened, or refused the fetch.
- **Secondary**: a vendor or practitioner page that is not the owner of the claim. Its interest is named.
- **Judgement**: my reasoning from the sources. Not a sourced claim.

Pipedrive pages were read through a page-to-text fetch tool. Quoted phrases are the ones the tool returned in quotation marks; I did not see the page layout or screenshots.

---

## Bottom line

1. **Pipedrive ships four Insights reports for this work, and names "bottlenecks" in one of them.** Deal conversion ("how deals move through your pipeline"), Deal duration ("how long deals spend in each stage to identify bottlenecks and slowdowns"), Deal progress ("deal movement through pipeline stages over time") and Deal performance (won, lost and open deals) [Verified: https://support.pipedrive.com/en/article/insights-report-types]. Stuck deals are a pipeline-view feature, not a report: **Rotting** marks a deal red once it has gone a set number of days without an update, set per stage [Verified: https://support.pipedrive.com/en/article/the-rotting-feature]. **No Insights report is called "pipeline velocity"**; velocity is a formula Pipedrive teaches on its blog (§1, §2).
2. **The velocity formula is the same at Pipedrive and Salesforce:** opportunities × average deal size × win rate ÷ sales cycle length, read as revenue per day. Each term is a lever: more qualified deals in, bigger deals, more of them won, faster. Pipedrive's VP Sales calls cycle length "the one to watch, because it's the denominator" [Verified: https://www.pipedrive.com/en/blog/sales-pipeline-metrics; https://www.pipedrive.com/en/blog/sales-velocity; https://www.salesforce.com/blog/sales-velocity/] (§2).
3. **The bottleneck is found by two readings of the same stages: where deals drop out, and where they wait.** Pipedrive's own writers say stage conversion is "the only metric here that shows where in the process deals are actually stalling", and tell reps to find deals "that have spent more than the average amount of time in or at a specific stage" [Verified: Pipedrive blog, §3]. Comparing the same stage across reps or pipelines tells a people or process cause from a stage-design cause (Judgement). Theory of Constraints frames the whole exercise: find the one constraint, fix it, then look for the next [Verified: https://www.tocinstitute.org/five-focusing-steps.html] (§3).
4. **No vendor source gives a method to separate seller-caused stalls from waits on the buyer.** The parts exist. Lean separates processing time from waiting time. MEDDICC names the buyer's "Paper Process" (legal, security, procurement) as a place deals stall after the decision. Pipedrive's rotting ignores scheduled future activities, so a deal waiting on the buyer with a follow-up booked still turns red. The working test is **who owns the next step** (Judgement, §4).
5. **Fixes within a rep's or ops person's control,** from Pipedrive's own pages: stage exit criteria ("which activities need to be completed, or conditions need to be met, at each stage"), a next activity on every deal, follow-up automation, tighter qualification, per-stage rotting thresholds, standard lost reasons, and clearing stale deals out of the pipeline after one last touch (§5).
6. **Caveats that change the reading of a small CRM (~123 deals):**
   - **Small samples:** a stage with 30 deals and 40% conversion has a 95% interval of about 25–58%, so two stages or two reps a few points apart cannot be ranked.
   - **Default filters exclude open deals:** Pipedrive's conversion and duration reports default to deals created this year that are won or lost. Open deals, including the stuck ones, are left out.
   - **Averages and skips:** duration is an average, which long waits pull up. Skipped stages count as "entered".
   - **Cohort or period:** a cohort report (by deal created) and a period report (by stage entered) answer different questions.

   Sources and worked numbers in §6.

---

## 1. What Pipedrive itself provides

### 1.1 Insights reports

| Report | What Pipedrive says it shows | Default filters | Notes |
| --- | --- | --- | --- |
| **Deal conversion: funnel** | "Shows deal conversion between pipeline stages": each stage column shows "the percentage of deals that reached it", with the overall win rate at the top. When measured by number of deals, it also shows "how many deals need to be won to maintain that rate". | Pipeline; Deal created = this year; Status = won or lost | "The filter clarifying the pipeline can't be removed, since it's required for stage-based reporting." Won deals are "considered to have completed every stage in your pipeline, no matter where they were closed"; lost deals "stopped at a specific stage". Measure by: number of deals, deal value, weighted value, custom number or money fields. |
| **Deal conversion: win/loss** | "Compares total deals won vs lost", typically grouped by deal owner or another field. | Deal created = this year; Status = won or lost | View by date fields, deal fields, deal custom fields. |
| **Deal duration** | "The average time it takes a deal to make it through your pipeline", in days. Purpose: identify "where your sales are slowing down". Each stage's average is the time deals spent in the stage "divided by the total number of deals". | Deal created = this year; Pipeline = default; Status = lost or won | "If the report includes open deals from filters, the graph will show the average time in the stage." "When a deal is marked as won before reaching the end of the pipeline, all stages are considered for that deal in the report." It "does not account for the time spent in stages that have been deleted." Hovering a column shows how many deals make up that stage's average. View by: stage entered (default), users, date, option fields, organization, person. |
| **Deal progress** | "The movement of your deals through stages within a specified time frame." | Date of entering stage = this year (locked); Pipeline = default | "The entered stage deal count also includes deals that have skipped that stage while moving on to a future stage" (a jump from stage 2 to 5 counts as entering 3, 4 and 5). Archived deals included by default. |
| **Deal performance** | "How many deals were started, won and lost." | Deal created = this year | Lost-reason analysis is done here, by filtering on lost reason [Verified: https://support.pipedrive.com/article/lost-reasons, updated 2026-09-23]. |

[Verified: https://support.pipedrive.com/en/article/insights-reports-deal-conversion; https://support.pipedrive.com/en/article/insights-reports-deal-duration; https://support.pipedrive.com/en/article/insights-reports-deal-progress; https://support.pipedrive.com/en/article/insights-reports-deal-performance]

- Only Premium and higher plans can filter or build reports on deal custom fields [Verified: deal conversion article].
- **Comparing pipelines:** the funnel report always needs one pipeline filter, so pipelines are compared as separate reports side by side (Judgement from the locked filter). A community thread says stages with the same name in different pipelines are not grouped in reports [Search-only: https://support.pipedrive.com/hc/en-us/articles/360005447397-Insights-reports-Conversion, search summary of community posts; not opened].
- **Comparing reps:** the win/loss report groups by owner, and the duration report can be viewed by user [Verified: articles above].

### 1.2 Stuck deals: Rotting and activity indicators

- **Rotting** "provides visibility into deals that have been idle for too long". It is set **per stage**: "define the number of inactive days after which a deal in this stage is considered rotten". "You'll know a deal has gone rotten by the red color on the deal tile in your pipeline view." [Verified: https://support.pipedrive.com/en/article/the-rotting-feature]
- What resets it: the clock runs from the deal's last update, which includes "marking activities as done", "adding notes and files to a deal" and sending, receiving, unlinking or deleting linked emails. A deal is restored by "scheduling a new activity for the deal" or "editing any details of the deal". [Verified: same]
- **Caveat that matters for diagnosis:** "The rotting feature disregards the next activity date, so any deal with an activity scheduled far into the future can still go rotten." [Verified: same]
- **Activity indicators** on each deal tile, separate from rotting: red arrow "Overdue activity", green arrow "Activity due today", yellow warning "No activities added", grey arrow "Future activities added". The pipeline view sorts deals by next activity date. [Verified: https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-pipeline-view]
- The deal detail view's progress bar shows the current stage "and the number of days it took to complete each stage" [Verified: https://support.pipedrive.com/en/article/deal-detail-view].

### 1.3 API fields (for anyone who pulled the data out)

- Deal: `stage_change_time` "The last updated date and time of the deal stage"; `rotten_time` "The date and time of changing the deal status as rotten" (v1); `update_time`, `add_time`, `won_time`, `lost_time`, `close_time`, `lost_reason`, `expected_close_date` [Verified: spec].
- Stage: `days_to_rotten` "The number of days the deals not updated in this stage would become rotten. Applies only if the `is_deal_rot_enabled` is set." [Verified: spec, v2]
- Stage history per deal: `GET /deals/{id}/flow` ("Lists updates about a deal") and `GET /deals/{id}/changelog` (updates to field values). `GET /deals/summary` and `GET /deals/timeline` summarise deals. [Verified: spec, v1]
- Judgement: `stage_change_time` holds only the latest stage change, so the full time in each stage per deal needs the flow or changelog endpoint, or the Insights duration report.

---

## 2. Pipeline velocity: the formula and its levers

### 2.1 The formula as the owners state it

- **Pipedrive (Sean Evers, VP Sales and Partner, 2026-09-30):** "(qualified opportunities × average deal size × win rate) ÷ sales cycle length". It "measures how much revenue moves through your pipeline each day." [Verified: https://www.pipedrive.com/en/blog/sales-pipeline-metrics]
- **Pipedrive (Syed Ali Nemath, published 2026-06-23, updated 2026-09-23):** "Sales velocity = Number of opportunities × Average deal size × Win rate percentage ÷ Sales cycle length". Worked example: "(20 × $5,000 × 40%) ÷ 60 = $667 per day". [Verified: https://pipedrive.com/en/blog/sales-velocity]
- **Salesforce (Erin Hueffner, 2024-03-12):** "(Opportunities x Deal Value x Win Rate) / Length of Sales Cycle = Sales Velocity". [Verified: https://www.salesforce.com/blog/sales-velocity/]
- Pipedrive's feature pages mention "Deal velocity reports" without a formula [Verified: https://www.pipedrive.com/en/features/sales-insights]. A search summary attributed to a Pipedrive page the definition "sales velocity, the average time it takes to win a deal"; I could not find that wording on the pages I opened [Search-only].
- Who first published the formula: **unverified**. I found no primary source for its origin.

### 2.2 The terms, their definitions, and the lever each maps to

| Term | Owner's definition | Lever | Pipedrive's suggested fixes |
| --- | --- | --- | --- |
| Opportunities | "Count of the opportunities entering your pipeline", preferably qualified (Pipedrive); "qualified leads in your pipeline during the period" (Salesforce) | Volume of qualified deals in: prospecting, lead generation, qualification | chatbots, marketing channels, lead magnets |
| Average deal size | "total value of won deals ÷ number of won deals" (Pipedrive metrics) | Deal value: packaging, upsell, targeting larger accounts | upsells and cross-sells, bundles, premium add-ons |
| Win rate | "(deals won ÷ total deals closed) × 100" (Pipedrive metrics) | Conversion: qualification, stage conversion, sales skill | ideal customer profile, better qualification, sales training, competitor analysis |
| Sales cycle length | "total days to close all deals ÷ number of deals closed" (Pipedrive metrics); "from initial contact with a prospect to closing" (Pipedrive velocity) | Time: time in stage, follow-up speed, stuck deals | faster qualification, sales enablement tools, "automation for follow-ups" |

[Verified: Pipedrive and Salesforce URLs in §2.1. Fix lists from https://pipedrive.com/en/blog/sales-velocity]

- "Lifting your win rate from 25% to 30% raises velocity to about $2,133 per day" (from about $1,778); "Sales cycle length is the one to watch, because it's the denominator"; shortening it "from 45 days to 36" is "often the fastest way to move the number". "A lengthening cycle is often the earliest warning sign of a problem, well before it shows up in win rate or revenue." [Verified: https://www.pipedrive.com/en/blog/sales-pipeline-metrics]
- Salesforce's example uses one quarter for every input, which implies keeping one window across the four inputs [Verified: Salesforce URL; the "consistency" reading is the fetch tool's summary, so treat it as Judgement].
- **Judgement:** velocity says *how much* the pipeline is slowed, not *where*. Stage conversion and stage duration (§3) locate it. In Pipedrive the four inputs come from different reports: deal count from Deal performance, win rate from win/loss conversion, deal size from performance measured by value, cycle length from Deal duration. Velocity is computed by hand or in a spreadsheet.

---

## 3. How a bottleneck is identified

### 3.1 What the owners say

- **Stage conversion locates the drop-out.** "Stage conversion rate is the percentage of deals that move from one specific pipeline stage to the next": "(deals advancing to next stage ÷ deals in current stage) × 100". It "shows where in the process deals are actually stalling, rather than just that the overall win rate is low." "Track it stage by stage and a single weak conversion point will stand out, telling you exactly where to focus coaching or fix your process." [Verified: https://www.pipedrive.com/en/blog/sales-pipeline-metrics]
- "A good CRM system will also show you your conversion rate at each sales stage, so you can see where prospects are falling out." (Spencer Smith, Team Lead US Sales, Pipedrive, 2026-09-23) [Verified: https://www.pipedrive.com/en/blog/sales-pipeline-management]
- **Time in stage locates the wait.** Pipedrive's duration report is for finding "where your sales are slowing down" [Verified: duration article]. "Consult your sales velocity metrics to identify leads that have spent more than the average amount of time in or at a specific stage." [Verified: Spencer Smith, above]
- **HubSpot builds the same reports** (second vendor, for comparison): the deal funnel report shows stage counts, "the number of skips when a deal doesn't follow the typical deal stage chronology, conversion rates, and time spent in each deal stage"; "Time spent in deal stage" shows "the average time deals spend in a stage, grouped by rep or team"; "deal push rate" counts deals "whose close date changed per owner, team, or deal stage" [Verified: https://knowledge.hubspot.com/reports/create-sales-reports-with-the-sales-reports-analytics-tool, updated 2026-06-18].
- **Salesforce** Einstein Opportunity Scoring asks "if the deal has spent too long in the current stage" without defining "too long" [Verified: https://trailhead.salesforce.com/content/learn/modules/sell-smarter-with-pipeline-inspection/understand-deal-health-with-insights-and-scores].
- **Theory of Constraints** (TOC Institute, crediting Goldratt): IDENTIFY the system's constraint; EXPLOIT it; SUBORDINATE everything else to it; ELEVATE it; then stop inertia becoming the constraint and go back to step 1 [Verified: https://www.tocinstitute.org/five-focusing-steps.html]. In a pipeline, this means fixing the one stage that limits output, then looking again (Judgement).

### 3.2 The usual sequence, put together

Judgement, assembled from the sources above. Each step names the Pipedrive report that supports it.

1. **Fix the window and the pipeline.** One pipeline per funnel report. Decide whether you are reading a cohort (deals created in the window, closed) or a period (deals that entered stages in the window); see §6.2.
2. **Find the lowest stage-to-stage conversion** (funnel conversion, by number of deals). Pipedrive shows the share of deals that *reached* each stage, so step conversion is the ratio of adjacent columns. Early stages naturally convert lower than late ones; a stage stands out when it is low against its neighbours or against the same stage in another period, rep or pipeline.
3. **Find the stage where deals wait longest** (deal duration, view by stage). Compare each stage's average with the others, and hover to see how many deals make up each average.
4. **Count the stuck deals now** (pipeline view: red rotting tiles, yellow "no activities" and red "overdue" indicators). A stage's typical duration from step 3 is a sensible basis for its rotting threshold. Pipedrive sets the days per stage but does not suggest them (Judgement).
5. **Compare the same stage across reps and pipelines** (win/loss conversion by owner; duration by user; one funnel report per pipeline).
   - The stage is weak for everyone: points to stage design, the offer, or the buyer side.
   - The stage is weak for one rep: points to skill, workload or habits.
   - The stage is weak in one pipeline: points to that segment or product.
6. **Read the lost reasons at the weak stage** (deal performance filtered by lost reason) to see why deals drop there.
7. **Size it with velocity** (§2): estimate what lifting that stage's conversion, or cutting its days, does to revenue per day.

Using the **median or a percentile** (for example, flag deals past the 75th or 90th percentile of that stage's time) instead of the average is a common analyst choice. Pipedrive's reports give only averages [Verified: duration article mentions only averages]. NIST: "Extreme values in the tails distort the mean. However, these extreme values do not distort the median"; "for data with extreme values in the tails, the median provides a better estimate of location than does the mean" [Verified: https://www.itl.nist.gov/div898/handbook/eda/section3/eda351.htm]. Time in stage usually has a long tail of a few very slow deals, so the median is the safer typical value (Judgement). Getting medians out of Pipedrive needs an export or the API (§1.3).

---

## 4. Separating process-caused stalls from waits on the buyer

No Pipedrive, HubSpot or Salesforce page I read gives a method for this. The building blocks:

- **Lean** separates work time from elapsed time. Processing time is "the time a product actually is being worked on ... and the time an order actually is being processed"; production lead time is "the time required for a product to move all the way through a process ... from start to finish"; "Typically, processing time is a small fraction of production lead time." [Verified: https://www.lean.org/lexicon-terms/cycle-time/] Applied to a stage, its days are partly the seller's work, partly queue on the seller's side and partly the buyer's own process (Judgement).
- **Buyer-side waits are named in sales methodology.** MEDDICC: "The Paper Process is the series of steps that follow the Decision Process, detailing how you will go from decision to signature." "Even after your champion and Economic Buyer have agreed to buy your solution, the deal can stall in legal review, security sign-offs, vendor questionnaires, or Master Service Agreement (MSA) negotiations." [Verified: https://www.meddicc.com/paper-process; MEDDICC sells training on the method]
- Gartner's research that B2B buyers spend about 17% of their buying time meeting potential suppliers, and loop back through buying steps, would support "most cycle time is the buyer's" [Search-only: Gartner pages returned 403 and a redirect; figures seen only in search summaries].
- **Pipedrive's rotting cannot tell the two apart on its own.** It reacts to the deal's last update and "disregards the next activity date" [Verified: rotting article]. A deal parked correctly while the buyer's legal team reviews, with a follow-up booked, still goes red. A deal with no next step goes red too. The activity indicators (yellow "No activities added", red "Overdue activity") add the missing piece [Verified: pipeline view article].

**Working test (Judgement):** for each stuck deal, ask *who owns the next step and is it scheduled?*

| Signal on the deal | Likely cause | Within the seller's control? |
| --- | --- | --- |
| No next activity (yellow), or overdue activity (red) | Seller-side: follow-up dropped | Yes |
| Next step is the seller's (send proposal, book demo), not done | Seller-side: queue or capacity | Yes |
| Next step booked, waiting on a named buyer action (legal review, budget approval, board meeting, tender date) | Buyer-side wait | Partly: the seller can map the buyer's steps early and keep contact, not shorten them |
| Deals bunch in one stage for every rep, entry criteria loose | Process: stage gate unclear, or the stage measures something the seller doesn't control | Yes for ops: redefine the stage or its exit criteria |
| Deals lost at one stage with the same lost reason (price, timing, no decision) | Offer or market, or poor qualification earlier | Qualification yes; price and product usually no |

The deal's flow or changelog (§1.3), its notes and the lost reason supply the evidence for each row.

---

## 5. Fixes usually within a rep's or ops person's control

From Pipedrive's own pages unless marked:

- **Stage exit criteria:** "The best way to determine when you should be pushing a deal through your pipeline is by establishing which activities need to be completed, or conditions need to be met, at each stage." [Verified: https://www.pipedrive.com/en/blog/sales-pipeline-management]
- **Clean out stale deals:** find the ones that have sat longer than average, decide keep or remove, make one last phone or email touch, and "Consider keeping those with potential and adding those without to a list for future outreach." [Verified: same]
- **A next activity on every deal:** the pipeline view flags deals with "No activities added" and sorts by next activity date [Verified: pipeline view article].
- **Per-stage rotting thresholds,** so stuck deals show up in the pipeline view [Verified: rotting article].
- **Follow-up automation, faster qualification, sales enablement tools** (shorter cycle); **ideal customer profile, better qualification, training** (higher win rate) [Verified: https://pipedrive.com/en/blog/sales-velocity].
- **Standard lost reasons:** a list set by a Deals admin "for other users to choose from", instead of the default free text, so lost reasons can be counted [Verified: https://support.pipedrive.com/article/lost-reasons].
- **Usually outside a rep's control** (Judgement): price, product, the buyer's legal, procurement and budget calendars, and how many leads marketing supplies.

---

## 6. Caveats

### 6.1 Small samples (~123 deals)

- With about 123 deals across several stages, each stage holds a few dozen deals, and each rep's slice of a stage fewer. Wilson 95% intervals, computed for this file with the NIST-recommended Wilson method:

| Deals advancing / deals in stage | Rate | 95% interval |
| --- | --- | --- |
| 62 / 123 | 50% | 42–59% |
| 20 / 40 | 50% | 35–65% |
| 12 / 30 | 40% | 25–58% |
| 18 / 30 | 60% | 42–75% |
| 6 / 15 | 40% | 20–64% |
| 9 / 15 | 60% | 36–80% |

- NIST: if the sample "is very small, symmetical [sic] confidence limits that are approximated using the normal distribution may not be accurate enough". It recommends Wilson's interval, whose "worth does not strongly depend upon the value of n and/or p" [Verified: https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm].
- **Judgement:** at 30 deals a stage, 40% and 60% overlap, so only large gaps rank stages or reps. Gaps that persist across periods, or that appear in both conversion and duration, are stronger evidence.

### 6.2 Cohort versus period conversion

- Pipedrive's two stage reports use different bases:
  - The conversion funnel is a **cohort** report: deals *created* this year that are won or lost.
  - The progress report is a **period** report: deals that *entered* a stage this year, whenever they were created.

  [Verified: conversion and progress articles]
- HubSpot shows the same split: "All" reports deals that "have ever moved through all the selected stages" and calculates conversion between them; "Any" includes records that "entered one selected stage during the date range, regardless of creation date" [Verified: https://knowledge.hubspot.com/reports/create-custom-funnel-reports, updated 2025-11-19].
- **Judgement:**
  - A cohort answers "of the deals we started, how many got through". A period count answers "how much moved through each stage this quarter". They can disagree in the same quarter.
  - A recent cohort is incomplete: its slow deals are still open.

### 6.3 Survivorship in open deals

- Conversion and duration both default to **won or lost** deals [Verified: articles]. Open deals, the stuck ones above all, are left out.
- **Judgement:** a this-year cohort filtered to closed deals over-represents deals that closed fast. The average time in stage looks short, and the stage where deals sit open does not show as a bottleneck at all.
  - Adding open deals is possible ("the graph will show the average time in the stage"), but an open deal's time in its current stage is unfinished.
  - HubSpot's "Latest time" and "Cumulative time" properties stay empty while a deal sits in the stage [Verified: https://knowledge.hubspot.com/properties/stage-calculated-properties, updated 2026-07-15].
  - In statistics this is right-censoring: "the times of failure to the right (i.e., larger than T) are missing" [Verified: https://itl.nist.gov/div898/handbook/apr/section1/apr131.htm].
  - The practical fix is to read the duration report next to a count of open deals by stage and their age (rotting tiles, or `stage_change_time` from the API).

### 6.4 Other measurement quirks in Pipedrive

- Skipped stages count as "entered" in the progress report [Verified: progress article].
- A deal won early counts as completing every stage, in both conversion and duration [Verified: conversion and duration articles]. Both make later stages look better than they were (Judgement).
- Time spent in deleted stages is dropped from duration [Verified: duration article]. A pipeline redesigned mid-year distorts duration (Judgement).
- Duration per stage is "divided by the total number of deals" [Verified: duration article]. **Unverified:** whether that divisor is all deals in the report or only deals that entered the stage. The hover count of "deals contributing to each stage's average" suggests the second.
- Rotting depends on CRM updates. A rep who logs everything shows fewer rotten deals than one who doesn't, at equal real progress (Judgement). Rep-to-rep rotting counts partly measure CRM hygiene.

---

## Recall prompts for the job seeker

Judgement. Questions that follow the method above, for the walkthrough. Each answer becomes a Fact only after the job seeker confirms it.

1. Which pipeline or pipelines, which date window, and roughly how many deals (the ~123 figure: created, closed, or open)?
2. Which stage had the lowest step-to-step conversion? From what to what, roughly?
3. Which stage held deals longest in the duration report? Average days, against the others?
4. Was rotting switched on? With how many days, for which stages? About how many deals were red or had no next activity?
5. What did comparing reps or pipelines show? Was the weak stage weak for everyone or for one rep or pipeline?
6. For the stuck deals: whose move was it, the seller's or the buyer's (legal, budget, tender dates, site timelines)?
7. What was changed?
   - exit criteria
   - next-activity rule
   - rotting thresholds
   - follow-up automation
   - qualification
   - lost-reason list
   - cleaning stale deals
8. What was left alone as outside your control, and why?
9. What moved afterwards (conversion, days, count of stuck deals, win rate), and over how many deals? Or is the result not known?
10. Did you compute pipeline velocity, or just watch its inputs?

---

## Unverified, collected

- **Gartner buyer-time figures** (about 17% of buying time with suppliers; looping): search summaries only. Gartner pages returned 403 or redirected.
- **Origin of the velocity formula:** not found at any primary source.
- **"Sales velocity = average time to win a deal"** on a Pipedrive feature page: search summary only; not on the pages opened.
- **Same-named stages not grouped across pipelines** in Insights: search summary of community posts only.
- **Divisor of Pipedrive's per-stage duration average** (all deals, or deals that entered the stage): wording ambiguous.
- **Whether Insights offers medians or percentiles:** the articles mention only averages. Not confirmed as absent from the product.
- **The method in §3.2 and §4** is my assembly from the sources, not a sequence any vendor publishes.
- **Rotting thresholds set from stage duration:** advice seen only on a third-party how-to page (temperstack.com), not Pipedrive's.
- **What the job seeker actually found:** not known; nothing here assumes it. `portfolio/portfolio.db` was not queried.

## Sources

Read 2026-10-08.

Pipedrive Knowledge Base (first-party; last updated 2026-09-03 unless noted):
- Insights report types: https://support.pipedrive.com/en/article/insights-report-types
- Insights reports, deal conversion: https://support.pipedrive.com/en/article/insights-reports-deal-conversion
- Insights reports, deal duration: https://support.pipedrive.com/en/article/insights-reports-deal-duration
- Insights reports, deal progress: https://support.pipedrive.com/en/article/insights-reports-deal-progress
- Insights reports, deal performance: https://support.pipedrive.com/en/article/insights-reports-deal-performance
- The Rotting feature: https://support.pipedrive.com/en/article/the-rotting-feature
- How are deals ordered in the pipeline view: https://support.pipedrive.com/en/article/how-are-deals-ordered-in-the-pipeline-view
- Deal detail view: https://support.pipedrive.com/en/article/deal-detail-view
- Lost reasons (updated 2026-09-23): https://support.pipedrive.com/article/lost-reasons

Pipedrive API (first-party OpenAPI specs, downloaded 2026-10-08):
- v1: https://developers.pipedrive.com/docs/api/v1/openapi.yaml
- v2: https://developers.pipedrive.com/docs/api/v1/openapi-v2.yaml

Pipedrive blog and feature pages (first-party; vendor marketing):
- Sean Evers, "Sales pipeline metrics" (2026-09-30): https://www.pipedrive.com/en/blog/sales-pipeline-metrics
- Syed Ali Nemath, "Demystifying sales velocity" (2026-06-23, updated 2026-09-23): https://pipedrive.com/en/blog/sales-velocity
- Spencer Smith, "Sales pipeline management" (2026-09-23): https://www.pipedrive.com/en/blog/sales-pipeline-management
- Feature pages: https://www.pipedrive.com/en/features/sales-insights ; https://www.pipedrive.com/en/features/insights-and-reports ; https://www.pipedrive.com/en/features/sales-reporting ; https://www.pipedrive.com/en/features/sales-pipeline-report

Other CRM vendors (first-party for their own products):
- Salesforce, Erin Hueffner, "Sales velocity" (2024-03-12): https://www.salesforce.com/blog/sales-velocity/
- Salesforce Trailhead, Understand Deal Health with Insights and Scores: https://trailhead.salesforce.com/content/learn/modules/sell-smarter-with-pipeline-inspection/understand-deal-health-with-insights-and-scores
- HubSpot, Create sales reports with the sales analytics tool (2026-06-18): https://knowledge.hubspot.com/reports/create-sales-reports-with-the-sales-reports-analytics-tool
- HubSpot, Create custom funnel reports (2025-11-19): https://knowledge.hubspot.com/reports/create-custom-funnel-reports
- HubSpot, Stage calculated properties (2026-07-15): https://knowledge.hubspot.com/properties/stage-calculated-properties

Methods and statistics:
- TOC Institute, The Five Focusing Steps (POOGI): https://www.tocinstitute.org/five-focusing-steps.html
- Lean Enterprise Institute, Lexicon: Cycle Time: https://www.lean.org/lexicon-terms/cycle-time/
- MEDDICC, Paper Process: https://www.meddicc.com/paper-process (training vendor that owns the method)
- NIST/SEMATECH e-Handbook of Statistical Methods, 7.2.4.1 Confidence intervals: https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm ; 1.3.5.1 Measures of location: https://www.itl.nist.gov/div898/handbook/eda/section3/eda351.htm ; 8.1.3.1 Censoring: https://itl.nist.gov/div898/handbook/apr/section1/apr131.htm

Search-only or not reachable:
- Gartner, B2B buying journey: https://www.gartner.com/en/sales/insights/b2b-buying-journey (403)
- Pipedrive Community, Deal Progress vs Deal Duration thread: https://community.pipedrive.com/discussion/17183/pipedrive-reports-when-should-i-use-deal-progress-and-deal-duration (redirects to community home)
- temperstack.com, configure deal rotting: https://www.temperstack.com/learn/pipedrive/configure-deal-rotting/ (Secondary, search summary only)
