# Master reference: which verb leads, causal joins, and shared credit in a Resume Bullet

Researched 2026-09-30. Scope: conflicts 3 (build-first vs result-first) and 4 (shared credit) from the feedback-vs-rules list, plus feedback F-EL6, for Bullets EL1, EL2, EL5, EL6, EL7 of `resume/build/gtm-engineering-base-india-v4n/`. Nothing in a rule, skill, draft or DB was edited.

Evidence tags follow the header of `docs/research/resume-bullet-wording-hedges-order-outcomes.md`:

- **[cited: URL]**: I fetched the page this session and the point is on it. Where the fetch tool returned a summary rather than raw text, I say so.
- **[cited: URL, search-only]**: the page would not load; the claim is a search tool's summary only.
- **[inference]**: my reasoning from cited facts.
- **[unverified]**: could not be confirmed either way.
- **[model: name, opinion]**: a pal-mcp model's view. Models do not browse; never evidence.

Vendor and resume-builder blogs are **(secondary, commercially motivated)**. Facts were read from `builder_fact`, `builder_fact_number` and `builder_claim_limit` only, after `portfolio/portfolio.md`.

---

## Verdicts

| # | Question | Verdict |
|---|---|---|
| 3a | Is "build verb when the tool is a screened keyword" supported? | **Not supported as written.** The keyword half has no mechanism: no ATS documentation found weights a keyword by its position in a Bullet, and the tool name stays searchable wherever it sits. The ownership half (a built system is the credential) is supported by the postings, and survives as a "by building ..." clause. |
| 3b | Should result-first be the default? | **Yes, for a Bullet whose outcome Facts are all `solo`, exact and documented, and where a Fact records the build produced them** (EL1). **No** where the number is recalled or approximate (EL2), or where nothing records that the system caused it (EL7). |
| 3c | When is "by building" / "resulting in" honest? | When a Fact links the action to the outcome. Fact 233 does for EL1. No Fact does for EL7's 3-4 bids, and no Fact does for EL6's purchase order. |
| 4a | Is the ban on opening with "Contributed to" well founded? | **Yes for the opener; the ban is inference, not a sourced finding.** Career services tell writers to open on their own action. No source names "Contributed to" outright. |
| 4b | Is "supporting" the right tag for a `contributed` outcome? | **Revise.** "Supporting" names help given to a person or team, not a share of an outcome. It is the weakest of the honest options, and the reviewer's objection to it holds. |
| EL1 | Feedback | **Feedback holds**, with one wording correction (the tool is a Claude Code build that combines Clay and Hunter, not a waterfall "in Clay and Hunter"). |
| EL2 | Feedback | **Rule holds on the verb; feedback holds on the link between the choice and its benefit.** "Reduced" overclaims: the 1-2 weeks is a counterfactual. |
| EL5 | Feedback | **Partly holds.** An opener on "Supported" breaks the rule for good reason. But "supporting" as the tag should give way to the Fact's own verb, "led to", with a scope beneficiary. |
| EL6 | Feedback | **Rule holds.** Leading with the purchase order, or joining handoff and order in one "through", would overclaim; the actor changes at the handoff. |
| EL7 | Feedback | **Partly holds.** The outcome is not buried by the rule but by a trailing label, and the reviewer's rewrite gives the system a verb ("advanced") it did not perform. |

Proposed replacement rule text for `wording.md` "Which verb leads" is in [Proposed rule text](#proposed-rule-text).

---

## What the current rules rest on

Read from `wording.md` ("The Bullet formula", "Which verb leads", "Endings, hedges and joins") and `SKILL.md` "Ownership ceiling".

| Rule | Source it cites | What that source established | What was inferred |
|---|---|---|---|
| Build verb leads when the tool is a screened keyword, or owning the system is the point; outcome verb only when all outcome Facts are `solo` | `resume-bullet-wording-hedges-order-outcomes.md` W2, job seeker confirmation 2026-09-29 | Bock's XYZ opens on the outcome verb. MIT's PAR opens on the activity. The two disagree and no study adjudicates. NN/g's F-pattern favors information-carrying words first (web reading, not resumes). GTM postings ask for ownership of built workflows | That the tool is a "screened keyword" and so belongs in the first words [inference, W2 finding 7]. The same file says only that the F-pattern makes first words matter, and that keyword weighting by any ATS is unverified (`gtm-engineer-requirements.md` G2) |
| Shared outcome: own action leads, then "supporting" or "contributing to"; never open on "Contributed to", "Helped", "Assisted" | `resume-links-and-status-labels.md` §12, confirmed 2026-09-30 | Penn, Wentworth and Yale tell writers to avoid helping verbs and to open on what they did. Penn's rewrite puts "supporting program manager" after an own-action verb | That "Contributed to" fails for the same reason as "helped" (§12.1, marked inference). That "supporting 3 opportunities claims help, not cause" (§12.6, inference) |
| Joins claim a cause; use only when a Fact records it | `resume-links-and-status-labels.md` §8.4 and §11 | Purdue OWL and Grammar Monster: verbs in a series share a subject (search-only) | The attribution risk (§11.3, inference) |
| Ownership ceiling: no sole-credit verb over a `collaborated` or `contributed` Fact | `SKILL.md` | A house rule, not a research finding | n/a |

One gap in the earlier research matters here. Prior research warned that "assisted", "supported" and "exposure to" "read as a tool operator" to GTM screeners (`gtm-engineer-requirements.md` §2.2 Tone, marked Judgement). The same house rules then prescribe "supporting" for every shared outcome. The two sit in tension.

---

## Conflict 3: which verb leads

### Current rule and feedback

- Rule: build verb when the tool is a screened keyword or owning the system is the point. Outcome verb only when every outcome Fact is `solo`.
- Feedback F-EL1 (round 2): "Converted 7,670 ... into 634 ... for a 4-person sales team by building a lead-enrichment waterfall in Clay and Hunter." Why it matters: "Recruiters skim the first bullet of the most recent role for scale and results; leading with the conversion makes the value immediately visible while keeping the tools and audience searchable."
- Feedback F-EL7: the outcome "is buried after several implementation details". F-EL2: connect the implementation choice to the operational benefit. F-G1: "a few bullets could lead with the business result before the implementation detail."

### Mechanism

Three separate mechanisms are in play. Each has a different evidence base.

**1. Skim reading.** The F-pattern says users read the first two words of a line much more than later ones, and NN/g advises starting bullet points with information-carrying words [cited: https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content-discovered/ (232 users, web pages; fetch tool returned a summary with the quoted advice)]. It says nothing about which ingredient (result or method) should be the information-carrying word [inference]. The Ladders eye-tracking study found recruiters spend an average 7.4 seconds on the first screen, and resumes with "bulleted accomplishments" and clear sections did well; long sentences and clutter did poorly [cited: https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-7-seconds/541582/ (fetch summary)]. The original Ladders PDF returned 403 [unverified against the source]. Limits of the study: the report does not state how many recruiters took part, which positions or resume lengths were used, or whether they knew they were timed [cited: https://spectacletalentpartners.com/is-the-6-second-resume-scan-a-myth/ (fetch summary; an agency's critique, secondary)].

**The reviewer's stated reason is not supported by what I could read.** "Recruiters skim the first bullet of the most recent role for scale and results" is more specific than the Ladders summary. The summary says recruiters look at current title and company and the previous one, then dates, then education [cited: https://www.hrdive.com/... , search summary of Ladders]; it does not say they read the first Bullet [unverified]. That is the review tool's claim, and I could not trace it to a source.

**2. ATS keyword matching.** Recruiter-typed keyword search over parsed text is documented as the mechanism in Lever and Greenhouse, with stemming in Lever. Lever does not score or rank a resume against the job description; the recruiter does [cited: https://www.jobscan.co/blog/lever-ats/ (fetch summary; a resume-tool vendor, secondary, commercially motivated)]. Greenhouse "does not reject anyone automatically"; recruiters "search and filter the candidate database, then open the resumes of the people who surface"; the same page says nothing about keyword weighting or position [cited: https://www.jobscan.co/blog/greenhouse-ats-what-job-seekers-need-to-know/ (fetch summary, secondary)]. Other pages claim keyword position matters ("some systems weight keywords by section") but cite no vendor documentation [cited: search-only, secondary, unverified: https://www.jobscan.co/blog/ats-resume/ and others]. I found no ATS vendor documentation that weights a keyword by its place within a Bullet [unverified either way; the repo's own research reached the same result in `resume-summary-skills-sections.md` §2.5 and `gtm-engineer-requirements.md` open uncertainties].

So the rule's premise, that the tool name must sit in the first words to be matched, has no found mechanism. A boolean or stemmed search on parsed text finds "Clay" in the eighth word of a Bullet as readily as in the second [inference]. The one place position could matter is a semantic ranker (Greenhouse's newer AI ordering), and no documentation says how it weights place [unverified].

**3. GTM-engineering hiring.** The postings sampled in `gtm-engineer-requirements.md` §2.2 ask for two things at once: "a track record of owning end-to-end AI and automation workflows, not just contributing to or consuming them" (Baseten), and a tie to business outcomes, with "focusing purely on technical implementation without connecting to business outcomes" named as a red flag (Clay's own hiring guidance) [cited, already Verified in that file]. Clay's public hiring guide I re-fetched this session recommends hiring through a business-problem question, a systems sketch and a build challenge rather than through resume signals [cited: https://www.clay.com/blog/gtm-engineering (fetch summary)]. It gives no rule for Bullet order. Search snippets from GTM-hiring blogs say "hire for shipped systems, not tool logos" [cited: search-only: https://www.clay.com/blog/gtm-engineering and others, secondary]. Read together [inference]: the reader wants the system and the result, and a Bullet that says "Converted A into B by building C in Clay" gives both in one line. The ownership signal sits in "by building", not in the first word.

**What the formula sources say.** Bock's XYZ opens on the accomplishment verb ("Improved portfolio performance by 12% ... by refining cost of capital calculations") [cited: https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume (fetch summary)]. University career services almost all put the action first and the result last: Yale "Action + Project + Result", Penn, USF, Santa Clara, Oregon, Iowa, Alabama (Yale [cited: https://ocs.yale.edu/resources/writing-impactful-resume-bullets/]; the others [cited: search-only or see `resume-links-and-status-labels.md` §12.5]). Those formulas put an *action verb* first, which "Converted" is; they do not require the method verb. No source compares result-first with build-first Bullets in a controlled test (`resume-bullet-wording-hedges-order-outcomes.md` W2 finding 5; re-searched this session, nothing new found) [unverified either way].

### Model opinions

- [model: nemotron (NVIDIA), opinion] Result-first should be the default; keyword position does not affect a term-presence search; build-first is a fallback where no solo quantifiable result exists. It proposed EL2 and EL6 wordings that add claims the Facts do not hold ("in Clay and Hunter" for the time saving; "Scored and routed a municipality lead"), which I reject.
- [model: nemotron, opinion, assigned the "against" stance in consensus] Concurred with the proposal anyway, added no counter-evidence. Treat as no opposition, not as a check.
- [model: openai/gpt-5-nano, opinion] Kept the house rule and added a rider for collaborative outcomes; the reasoning was thin and misread the brief.
- Not obtained: no Gemini Pro or GPT-5.x answer. `gemini-3.1-pro-preview` returned 429 (free-tier quota is 0), `gemini-3.8-flash` returned 503 twice, `gemini-2.5-*` returned 404, and OpenRouter returned 402 for `openai/gpt-5.2` and `openai/gpt-5-mini` (credit balance). The consensus therefore rests on two lightweight models from two providers (NVIDIA, OpenAI) and one of them agreed with both sides. A retry once credits or quota return would strengthen this section.

### Verdict: revise the rule

The keyword premise fails on the evidence found; the ownership premise stands and moves into the "by" clause. For EL1 the reviewer is right. Reasoning [inference]: the outcome is `solo`, exact and documented (Fact 233), a Fact records the cause, and a 7,670-to-634 figure is the most skimmable number on the page. The tool names stay in the Bullet and stay matched.

Boundaries of the default, all from the Facts:

- The number must be exact and documented. A recalled or approximate number stated first becomes the headline and carries its hedge into the stress position (EL2, EL7).
- A Fact must record that the action produced the outcome (Fact 233 does: "Engineered a 3-stage pipeline that converted 7,670 ... into 634 contacts").
- All outcome Facts `solo`. If any is `contributed`, the shared-outcome rule (Conflict 4) governs.

### Joins that claim a cause

A join is honest when a confirmed Fact states the link, in words the Bullet can reuse. Test per join: name the Fact that says it.

| Join | Bullet | Fact that records it | Honest? |
|---|---|---|---|
| "converted ... by building a waterfall" | EL1 | 233 (pipeline converted 7,670 into 634, `solo`, exact, documented); 248 (self-made tool, `solo`) | Yes |
| "the outreach ... led to 3 demo sessions" | EL5 | 288 (`contributed`: "drew replies and led to 3 demo sessions") | Yes as to cause, because the Fact says it. The `contributed` ownership limits the verb (no "drove", "generated", "booked" as if alone), not the join |
| "which ended in a purchase order" | EL6 | 346 (`contributed`: "handed it to the right sales rep; it ended in a purchase order") | Yes, as "ended in", which is the Fact's own phrase. "Through handoff to a purchase order" is not (see EL6) |
| "roughly 3-4 reached bid submission" after a semicolon | EL7 | 23 (`not_applicable`, approximate). No Fact ties it to the tracker; Fact 22 says bid documents stayed manual | Only as a separate clause. "Resulting in", "advancing" or "by building" would claim a cause no Fact records |

---

## Conflict 4: shared credit

### Current rule and feedback

- Rule: when any outcome Fact is `collaborated` or `contributed`, the job seeker's own action leads and the outcome follows with "supporting" or "contributing to". Never open on "Contributed to", "Helped", "Assisted".
- Feedback F-EL5: the draft "uses 'supporting' rather than a direct result statement". Round 1: "Supported 3 demo sessions and 3 deal-stage opportunities by running outbound sequences ..." Why it matters: "Recruiters scan for pipeline influence first; leading with demos and deal-stage opportunities makes the commercial contribution more visible without overstating ownership." Also F-G1: distinguish the direct contribution from team or company outcomes.

### Ownership of the outcome Facts in the affected Bullets

Read from `builder_fact` / `builder_fact_number`, 2026-09-30.

| Bullet | Fact | Ownership | Kind | Number, precision, basis |
|---|---|---|---|---|
| EL1 | 233 pipeline converted 7,670 into 634 contacts and 309 leads | solo | outcome | 7,670, 634, 309 exact, documented ("company work files, not held") |
| EL1 | 239, 248, 5 (setup, self-made Claude Code tool combining Clay, Hunter, web search; pushed to Pipedrive) | solo | action | none |
| EL2 | 247 built the workflow in about 3 hours; by hand "maybe one to two weeks" | solo | (unclassified) | 3 hours, 1 and 2 weeks: approximate, **recalled** |
| EL2 | 282 matched the model to the task to cut cost | solo | action | none (no cost figure) |
| EL5 | 254, 255, 252 (ran the outreach, set it up, timed by signals) | solo | action | none |
| EL5 | 291 sent 100 emails per rep every two weeks, for 2 reps | solo | scope | 100 and 2: exact, **recalled** |
| EL5 | **288** outreach "drew replies and led to 3 demo sessions, attended by the founder, the sales team and upper management" | **contributed** | outcome | 3, exact, **recalled** |
| EL5 | **292** "The outreach booked meetings, and 3 of the opportunities reached the deal stage" | **contributed** | outcome | 3, exact, **recalled** |
| EL6 | 242 scored inbound leads with Claude Code; 257 set up routing | solo | action | none |
| EL6 | **346** first point of contact for an inbound municipality lead, nurtured it, handed it to the right sales rep; "it ended in a purchase order" | **contributed** | outcome | none recorded |
| EL7 | 10, 19, 20, 21, 339 (own the build, one month, daily schedule, replaced manual entry, 7 scrapers) | solo | mixed | 1 month exact |
| EL7 | 337 45 runs on 25 days, none logging an error, 21 tenders stored | solo | outcome | exact, documented (local export copy) |
| EL7 | 24 portals monitored (6 from late July) | not_applicable | (unclassified) | 6 exact, documented |
| EL7 | **23** roughly 3-4 tenders progressed to a bid submission | **not_applicable** | (unclassified) | 3 and 4 approximate; basis not recorded |
| EL7 | 22 "Writing the bid documents stayed a manual task, not done by the tracker" | solo | (unclassified) | none. Does not say who wrote or submitted them |

So the `contributed` outcomes are 288, 292 (EL5) and 346 (EL6). EL7's bid count is neither `solo` nor `contributed`: its ownership is `not_applicable`, and no Fact says who submitted the bids or that the tracker's tenders were the ones submitted.

### Mechanism

The reader needs two things from a shared outcome: that it happened, and how much of it was the writer's. A tag such as "supporting" answers the second question in a vague way and de-emphasizes the first. A plain statement of the outcome with a scope qualifier answers both; it leaves the size of the share to the reader and does not claim more than the Fact's own verb [inference].

### Evidence

- **Career services put the writer's own action first.** Yale: "Choose an action verb that describes what YOU did and what YOUR contribution was (NOT your TEAM!)" [cited: https://ocs.yale.edu/resources/writing-impactful-resume-bullets/]. Penn: avoid "assisted, worked with, helped, responsible for" [cited: https://careerservices.upenn.edu/channels/resume/, via `resume-links-and-status-labels.md` §12.1]. Wentworth: "Helping verbs weaken credibility. Instead, take ownership of your actions" [cited via same]. None of these lists names "Contributed to" [same file, §12.1].
- **Penn's worked example.** "Planned and implemented 4 neighborhood public outreach projects with a total attendance of 150 people, supporting program manager in all aspects of project development" [cited: Penn, same]. "Supporting" here takes a *person* as its object: the writer states what they did, then who they supported. The house rule applies "supporting" to an *outcome* ("supporting an estimated 3 demo sessions"). That is a different construction than the one the source models [inference]. In the source the shared credit is the relationship to a colleague; in EL5 it is a claim about a result.
- **Bock's own XYZ example** uses a trailing "contributing to" for a team outcome: "... resulting in 25-point increase in brand recall, 12% improvement in net promoter score, and contributing to 18% year-over-year sales improvement" [cited: https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume (fetch summary)]. So the phrase is acceptable in Google's formula when it comes after the writer's own claims and marks one outcome as partly theirs.
- **The Muse's advice** on a partial contribution: use "Assisted" rather than claim ownership ("Assisted with 26% social media growth ... by designing a more compelling customer-facing cover photo"), and avoid wording such as "Ran comprehensive social media campaign" when you contributed one element; test each bullet by asking whether you would be comfortable defending it in an interview and whether your boss would vouch for it [cited: https://www.themuse.com/advice/heres-the-legit-way-to-list-company-accomplishments-on-your-resume-without-lying (fetch summary; a media site)]. This opens on a helping verb, contrary to Penn and Wentworth, and contrary to this repo's rule. It shows the disagreement between sources, not a settled practice.
- **Executive-communication view:** CNBC (2023) quotes experts saying "helped", "supported" and "assisted" "give the sense that you were just there" [cited: https://www.cnbc.com/2023/05/02/action-verbs-to-avoid-using-on-your-resume.html, search-only, via `resume-links-and-status-labels.md` §12.4].
- **GTM screeners specifically.** "Assisted", "supported" and "exposure to" read as a tool operator; "not just contributing to or consuming them" [cited: `gtm-engineer-requirements.md` §2.2, Verified for the quotes, Judgement for the reading]. This is the strongest local evidence against tagging every shared outcome with "supporting".
- **No study** compares "supporting", "contributing to", "helped generate" and a scope-qualified plain statement on recruiter perception or on downstream verification [unverified; nothing found].

### The options, compared

For EL5 with Facts 288 and 292 (`contributed`, recalled numbers).

| Form | Reads as | Under-sells / over-sells | Honesty risk against the Facts | Verdict |
|---|---|---|---|---|
| "..., supporting an estimated 3 demo sessions" | Writer assisted the sessions [inference] | Under-sells: the Fact says the outreach drew replies and "led to" the sessions; "supporting" retreats from that | None | Weakest honest option; keep only when the Fact is vague about cause |
| "..., contributing to an estimated 3 demo sessions" | Writer was one cause among others | Neutral; slightly under-sells | None | Acceptable; Bock's example uses it |
| "Supported 3 demo sessions ... by running ..." (opener) | Helping verb first | Under-sells the action, leads on the shared claim | The "by" join is recorded (288); the opener breaks the rule for a reason career services give | Reject |
| "..., helping generate ..." | A helper | Under-sells (CNBC) | None | Reject |
| "..., which led to an estimated 3 demo sessions for the sales team" (plain, Fact's own verb, beneficiary named) | The outreach caused the sessions; the team held them | Fair: it uses 288's own verb and places others' role in the beneficiary | Low. It does not claim the writer ran, closed or drove the sessions | **Recommended** |
| "Generated / Booked / Drove 3 demo sessions" | Sole cause | Over-sells | Fails the ownership ceiling: the founder, reps and management attended; the Fact is `contributed` | Reject |

An honesty check the plain form needs [inference]: the number is `recalled`, so it keeps its hedge ("an estimated 3"); the beneficiary phrase must not imply the writer *booked* the meetings alone, and 292's verb ("booked meetings") is the outreach's, not the writer's.

### Is the ban on opening with "Contributed to" well founded?

For the opener: **yes, on career-services guidance and on plain reading**, but the exact ban is the repo's own inference. The verb "Contributed" names a share of the work, not an action, and Yale, Penn and Wentworth all say to open with what *you* did. None of them names "Contributed to" (`resume-links-and-status-labels.md` §12.1). It is not banned mid-Bullet: Bock uses it there. The rule should keep the ban on openers and stop presenting "supporting/contributing to" as the required tag.

### Model opinions

- [model: nemotron, opinion] State the outcome plainly with a scope qualifier such as "for 2 reps" or "by the sales team"; avoid "supporting" as a tag. It also suggested "Scored and routed a municipality lead ... supporting the sales team's close" for EL6, which is wrong: the Fact says the writer was first contact and handed the lead over; scoring and routing are separate Facts.
- [model: openai/gpt-5-nano, opinion, adversarial audit] Flagged "who closed it" in a draft EL6 line as unsupported (the Fact says only that the lead "ended in a purchase order"), and flagged that "enabling the sales team to submit 3-4 bids" claims a cause for EL7. Both flags match my own reading of Facts 346 and 23. It also proposed "Led outbound sequencing", which breaks the ownership ceiling, and "contributing to a purchase-order close", which is acceptable but weaker than the Fact's phrase.

### Verdict: revise the rule

Keep the opener ban. Replace "supporting or contributing to" as the required tag with a ranked set: the Fact's own verb plus a beneficiary or scope qualifier first, "contributing to" second, "supporting" only with a person or team as its object.

---

## Bullet by Bullet

Wordings are proposals, not edits. Hedge wording ("estimated", "about") and the "(public rebuild)" label belong to other conflicts; I keep the current hedges here so this file changes one thing at a time, and I leave out the label because it sits in the stress position (`resume-links-and-status-labels.md` §3.5) and the link field can carry it.

### EL1

- Current: "Built a lead-enrichment waterfall in Clay and Hunter that converted 7,670 Canadian EV-market records into 634 decision-maker contacts for a 4-person sales team (public rebuild)"
- Facts: 233 (`solo` outcome, exact, documented), 239 (`solo`), 248 (`solo`), 5 (`solo`), 3 (`not_applicable`, 4 people).
- Verdict: **feedback holds.** All outcome Facts are `solo`, the numbers are exact and documented, and 233 records the cause. Result-first meets the skim reading and keeps every tool in the sentence.
- Check on "in Clay and Hunter": Fact 248 describes a self-made tool built with Claude Code that "works like waterfall enrichment, combining data from Clay, Hunter, web search and other sources", and 239 says most of the work was in Hunter and Clay. "A waterfall in Clay" reads as Clay's own table feature. "That combines" fits the Fact. It is a small point for the job seeker to confirm (see open questions).
- Proposed: **"Converted 7,670 Canadian EV-market records into 634 decision-maker contacts for a 4-person sales team by building a lead-enrichment waterfall that combines Clay and Hunter"**
- Facts cited: 233, 239, 248, 5, 3. Numerals: 7,670 and 634 exact. Requirement translation: "lead-enrichment waterfall", Clay and Hunter stay literal.

### EL2

- Current: "Built GTM tooling with AI agents (Claude Code), matching the model to each task to control cost; the enrichment workflow took an estimated 3 hours against roughly 1-2 weeks by hand"
- Facts: 247 (`solo`; 3 hours and 1-2 weeks are approximate, recalled; "by hand ... would have taken maybe one to two weeks" is a counterfactual), 282 (`solo`).
- Verdict: **the rule holds on the verb; the feedback's why holds.** The reviewer wants the implementation choice tied to a benefit. Two problems in the reviewer's wording: "reduced the estimated enrichment workflow time to 3 hours from roughly 1-2 weeks" reads as a before-and-after on the same task, which the Fact does not record; and result-first would lead with a recalled, approximate figure, which is the weakest number in the Bullet. Fact 282 gives no cost figure, so "to control cost" states intent, not a benefit. Build-first stays.
- Proposed: **"Built the enrichment workflow with AI agents (Claude Code) in an estimated 3 hours, against roughly 1-2 weeks by hand, matching the model to each task to control cost"**
- The benefit now sits next to the build it belongs to. Facts cited: 247, 282. "GTM tooling" is dropped for "the enrichment workflow", which is the Fact's own noun and a searchable phrase; that is a rewording, and the job seeker may prefer to keep "GTM tooling" for the keyword.

### EL5

- Current: "Ran outbound sequencing (Pipedrive campaigns, Outlook) from 2 reps' mailboxes at 100 emails per rep every two weeks, timed on buying signals like new tenders, supporting an estimated 3 demo sessions and 3 deal-stage opportunities"
- Facts: 254, 255, 252 (`solo` actions); 291 (`solo` scope, recalled); **288, 292 (`contributed`, recalled)**.
- Verdict: **partly holds.** Opening with the result, or with "Supported", would break the ownership ceiling and, on the evidence above, the opener guidance; the rule holds there. But "supporting" as the tag is the weakest honest option and does not reflect 288, which says the outreach "led to" the sessions. Change the tag, not the order.
- Proposed: **"Ran outbound sequencing (Pipedrive campaigns, Outlook) from 2 reps' mailboxes at 100 emails per rep every two weeks, timed on buying signals like new tenders, which led to an estimated 3 demo sessions and 3 deal-stage opportunities for the sales team"**
- Facts cited: 254, 255, 291, 252, 288, 292. "Led to" is Fact 288's own verb. "For the sales team" says who held the sessions (288: attended by the founder, the sales team and upper management) without claiming the writer ran them. The outcome sits in the stress position. If the job seeker prefers the explicit share, the second choice is "..., contributing to an estimated 3 demo sessions and 3 deal-stage opportunities for the sales team".
- Do not use: "Generated", "Booked", "Drove" or "Closed" as the verb over 288 or 292; "3 opportunities reached the deal stage" was the reps' and management's progression.

### EL6

- Current: "Scored inbound leads by fit with Claude Code and routed them to reps by pipeline and region; nurtured a municipality lead from first contact to handoff, which ended in a purchase order"
- Facts: 242, 257 (`solo`); **346 (`contributed`)**.
- Feedback F-EL6: "nurtured a municipality lead from first contact through handoff to a purchase order", to "show the full lifecycle from qualification to commercial outcome".
- Verdict: **rule holds; the reviewer's compression overclaims.** Fact 346 says the writer was first contact, nurtured the lead and *handed it to a rep*, and that "it ended in a purchase order". "Through handoff to a purchase order" runs the writer's actions into the order as if one continuous line, and hides that the actor changed at the handoff. The current "to handoff, which ended in a purchase order" keeps the actor change visible and ends on the result. The reviewer's want (a visible lifecycle) is met better by keeping "first contact" and "handoff" as the writer's two actions.
- Leading with the purchase order would put one contributed outcome (n=1, no value recorded; claim limit 5 also bars any dollar value) at the top. A single order is a strong fact but a thin base for the headline.
- Proposed, small change: **"Scored inbound leads by fit with Claude Code and routed them to reps by pipeline and region; was first contact for a municipality lead, nurtured it and handed it to a rep, and it ended in a purchase order"**
- The change from the current text: it shows the writer as first contact and names the rep, as the Fact does, so a reader sees who took over. Facts cited: 242, 257, 346. Also a repeat of the repo's own point that "nurtured" is the writer's verb only up to the handoff. Fact 346 gives no figure for the order, so none is added.

### EL7

- Current: "Built a Python tender-discovery system in one month that scanned up to 6 procurement portals daily across 45 runs without a logged error, feeding fit-filtered tenders into the CRM (Pipedrive); roughly 3-4 reached bid submission, a public rebuild"
- Facts: 10, 19, 20, 21, 339 (`solo`); 337 (`solo` outcome, exact, documented); 24 (`not_applicable`); **23 (`not_applicable`, approximate, no basis recorded)**.
- Feedback F-EL7: the outcome "is buried after several implementation details"; separate the system's scale from its business output. Reviewer's rewrite: "... fed fit-filtered tenders into Pipedrive, and advanced roughly 3-4 opportunities to bid submission."
- Verdict: **partly holds.** The reviewer is right that the trailing label ("a public rebuild") pushes the result out of the stress position, and that scale and output should be two clear claims. The rewrite fails on the verb series: "fed ... and advanced" gives the system, or the writer, a verb (advancing bids) that no Fact records. Fact 22 says bid documents stayed manual; no Fact says who wrote or submitted the bids, or that the tracker's tenders were the ones submitted (`resume-links-and-status-labels.md` §11.3 makes this same point about this Bullet). The 3-4 figure is approximate and `not_applicable`, so it cannot lead. The semicolon keeps the actor change visible and is the honest join.
- Proposed: **"Built a Python tender-discovery system in one month that scanned up to 6 procurement portals daily across 45 runs without a logged error and fed fit-filtered tenders into the CRM (Pipedrive); roughly 3-4 tenders reached bid submission"**
- Changes from the current text: "a public rebuild" is removed from the end (the link field and Claim limit 6 carry the disclosure; that is the topic of another conflict), the participle "feeding" becomes a coordinate verb that the system did perform, and "tenders" is added so the subject of "reached" is clear. Facts cited: 10, 24, 20, 21, 19, 337, 23, 339. The result now ends the Bullet.

---

## Proposed rule text

For `wording.md`, "Which verb leads". A replacement for the three bullets and the closing source line; the job seeker decides.

> **Which verb leads.** Both formulas open with an action verb. Choose by the outcome's Facts:
>
> - **Result first (default).** When every outcome Fact is `solo` with an exact, documented number, and a Fact records that the action produced it, open with the outcome verb (Converted, Removed, Cut) and put the build in a "by" clause in the same sentence. The tool and the system stay named there. The keyword is matched wherever it sits; the "by building" clause carries the ownership signal.
> - **Build first.** When the outcome number is recalled or approximate, when no Fact records that the system caused the outcome, or when the system itself is the point. Put the outcome in the same clause or the next, and end the Bullet on it.
> - **Shared outcome.** When any outcome Fact is `collaborated` or `contributed`, the job seeker's own action leads. Then state the outcome in a plain clause using the Fact's own verb ("which led to", "drew") and name who held or closed it ("for the sales team"). "Contributing to" is the second choice. "Supporting" takes a person or team as its object ("supporting the reps"), not an outcome. Never open on "Contributed to", "Supported", "Helped" or "Assisted", and never use a sole-credit verb (Generated, Booked, Drove, Closed) over a shared outcome Fact.
> - **Joins.** "By", "which led to", "resulting in" or a participle claim a cause. Name the Fact that states it. If none does, use a semicolon or "which ended in", so the change of actor shows.
>
> Test before a Bullet is final: (1) list each outcome Fact's `ownership` and number `precision`/`basis`; (2) for each join, name the Fact that records the link; (3) for each verb in a series, ask whether it is true of the subject on its own.

The source line would cite this file for the change and keep W2 and §12 as the origin of the parts that stay.

---

## Open questions for the job seeker

1. **EL1: how was the waterfall built?** Fact 248 says a self-made tool built with Claude Code that combines Clay, Hunter and web search; the Bullet says "in Clay and Hunter". Which is true: a waterfall running inside Clay tables, or a Claude Code tool that calls Clay and Hunter? The proposed wording says "combines"; if it ran inside Clay, "in Clay and Hunter" can stay.
2. **EL5: who ran the 3 demo sessions, and did the outreach produce them?** Fact 288 says the outreach "led to" them, attended by the founder, the sales team and upper management. Is "which led to ... for the sales team" a fair description of your share? If the outreach was one of several sources, "contributing to" is safer.
3. **EL7: who wrote and submitted the 3-4 bids, and did they come from the tracker's tenders?** Fact 22 says bid documents stayed manual; Fact 23 has no basis or owner. If the tracker's tenders were the ones submitted, a stronger join ("the tenders it surfaced ...") becomes possible only once a Fact records it.
4. **EL6: is there an order value or a date for the purchase order?** None is in Fact 346. A figure, if you can state it, would change how much weight the outcome can carry.
5. **EL2: keep "GTM tooling" or use "the enrichment workflow"?** The first is a broader label the reviewer left in; the second is the Fact's own noun.
6. **Reviewer claim to confirm.** "Recruiters skim the first bullet of the most recent role" came from the review tool. I could not trace it to a source. Do you want the Elocity Bullets reordered on the strength of it (a change of order, not of wording), or only reworded?

---

## Unverified, collected

- Any ATS vendor documentation that weights a keyword by its position in a Bullet. None found; secondary blogs assert it without sources.
- The Ladders study's own text on Bullet reading (PDF returned 403); the participant count and whether recruiters read the first Bullet of the latest role.
- Any controlled comparison of result-first with build-first Bullets, or of "supporting", "contributing to" and a plain scope-qualified outcome.
- Whether "Contributed to" as an opener is named as a weak verb by any career service (none of Penn, Wentworth, Yale, Harvard lists it).
- Second-model opinions from Gemini Pro or GPT-5.x, which failed on quota and credit.
- The Muse page's text: read through a fetch summary, not raw text.

## Sources

Fetched this session (fetch tool returned summaries unless noted):

- Bock, "My Personal Formula for a Better Resume", LinkedIn, 2014: https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume
- Nielsen Norman Group, F-shaped pattern: https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content-discovered/
- HR Dive on the Ladders 2018 eye-tracking study: https://www.hrdive.com/news/eye-tracking-study-shows-recruiters-look-at-resumes-for-7-seconds/541582/
- Spectacle Talent Partners, critique of the 6-second study (secondary): https://spectacletalentpartners.com/is-the-6-second-resume-scan-a-myth/
- Yale Office of Career Strategy, "Writing Impactful Resume Bullets": https://ocs.yale.edu/resources/writing-impactful-resume-bullets/
- The Muse, listing company accomplishments: https://www.themuse.com/advice/heres-the-legit-way-to-list-company-accomplishments-on-your-resume-without-lying
- Clay, GTM engineering hiring guide: https://www.clay.com/blog/gtm-engineering
- Jobscan on Lever (secondary, commercially motivated): https://www.jobscan.co/blog/lever-ats/
- Jobscan on Greenhouse (secondary, commercially motivated): https://www.jobscan.co/blog/greenhouse-ats-what-job-seekers-need-to-know/

Not loaded (403 or 401): Ladders PDF https://www.theladders.com/static/images/basicSite/pdfs/TheLadders-EyeTracking-StudyC2.pdf, Ladders page, Lever Help Center https://help.lever.co/hc/en-us/articles/20087317030685-Searching-the-database-for-candidates.

Reused from earlier repo research, not re-fetched: Penn, Wentworth, Harvard, USF, Santa Clara, CNBC, Gopen and Swan, Purdue OWL (`resume-links-and-status-labels.md` §3, §11, §12); MIT CAPD PAR (`resume-bullet-wording-hedges-order-outcomes.md` W2); GTM posting sample and Baseten/Fireworks/Clay quotes (`gtm-engineer-requirements.md` §2.2).

Repo files read: `.claude/skills/yaarjoy-navi-write/wording.md`, `.claude/skills/yaarjoy-navi-write/SKILL.md` (Ownership ceiling), `portfolio/portfolio.md`, `resume/build/gtm-engineering-base-india-v4n/gtm-engineering-base-india-v4n.json`, `builder_fact`, `builder_fact_number`, `builder_claim_limit`, `builder_claim_limit_fact` (read-only).
