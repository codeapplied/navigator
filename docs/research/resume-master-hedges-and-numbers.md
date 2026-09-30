# Master reference: hedges, recall labels and number density on a one-page GTM / RevOps Resume

Written 2026-09-30 for conflicts 1 (hedges and recall labels) and 8 (number density, restated stats) in `C:\Users\navaneeth\AppData\Local\Temp\resume-feedback-research\context.md`. No rule, skill, draft or DB row was edited.

Evidence tags, as in the header of `docs/research/resume-bullet-wording-hedges-order-outcomes.md`:

- **[cited: URL]**: I fetched the page (or an abstract from OpenAlex) on 2026-09-30 and the quote is there.
- **[cited: URL, search-only]**: only a search tool's summary of the page; lower bar.
- **[inference]**: my reasoning from cited facts.
- **[unverified]**: could not be confirmed either way.
- Vendor and resume-builder blogs are **(secondary, commercially motivated)**.
- `[model: <name>, opinion]`: a pal-mcp model's output. Models do not browse; this is never evidence.

Read first: `.claude/skills/yaarjoy-navi-write/wording.md` ("Endings, hedges and joins", "Diagnostic, not a target"), `SKILL.md` ("Number provenance", "Precision hedges"), `resume/verify.ts` (lines 80-103, how the rules are enforced), `portfolio/portfolio.md`. Numbers below come from `builder_fact` and `builder_fact_number` (read-only, 2026-09-30).

---

## Verdicts

1. **Hedge word directly before an `approx` number: the rule holds.** Nothing found argues against it, and university and coach guidance agree on the form. What the sources do not do is test hedges on a resume; that stays unverified.
2. **Recall label as "estimated" (not a trailing "(recalled)"): the rule holds, with three scope fixes.** The reviewer's own rewrites of EL2 and EL5 keep "estimated", so the feedback does not actually ask for it to go. The fixes: mark once per Bullet at the head of the recalled figures; let "estimated" cover both sides of a comparison, so "roughly" is not added beside it; and keep "estimated" on exact-but-recalled counts only until the job seeker says whether the counts are floors ("at least 3").
3. **Stacked hedges: feedback partly holds.** There is no study of stacking on a resume [unverified]. But hedges attached to data statements are the location the one closest experiment found costly (Durik et al. 2008). So: one hedge word per figure, never two on the same figure, and a diagnostic (not a target) flag at 3+ hedge words in one Bullet. The v4n page has 8 hedge words (3 "about", 2 "estimated", 3 "roughly"); the proposals below take it to 6.
4. **Count plus percentage (EL3): the percentage adds signal; the feedback is right about the phrasing.** "About 30% of all organizations" is not a restatement of 1,500; it is the denominator. Shorten to "about 30% of the total". Keep the percentage.
5. **Two truth catches that matter more than any hedge:** the reviewer's EL2 rewrite says "reduced ... to 3 hours from roughly 1-2 weeks". Fact 247 records a build time and a would-have-taken guess, not a before-and-after; "reduced" overstates. And the current EL2 says the workflow "took" 3 hours, which reads as run time; Fact 247 says building it took about 3 hours.
6. **Correction to earlier research:** `resume-links-and-status-labels.md` §4.1 attributed "approximately 50 / over 75" to UCLA and Vanderbilt. On direct fetch today neither page says it. UC San Diego's resume guide does. Section "Sources" below.
7. **Model opinions were thin.** The two required consensus models failed (Gemini 3.1 Pro quota 429; GPT-5.2 through OpenRouter, 402 no credits). See "Model opinions".

---

## What the earlier research established, and what was inference

- **Established (cited):** Oba & Berger 2026, personal-perspective and higher-likelihood hedges read as more confident (Wharton coverage; I re-read the phys.org write-up today). Peña-Marín & Wu 2019, an imprecise estimate later shown wrong keeps more trust than a precise one (abstract, OpenAlex). Gopen & Swan end-stress (a trailing "(recalled)" takes the stress position).
- **Inference, not evidence:** "Hedges go before the number, never a tag" rests on Gopen & Swan applied to bullets. No source addresses a provenance tag on a resume either way (`resume-links-and-status-labels.md` §4.4, `resume-review-tools-and-wording.md` finding 9). "Estimated" as the recall form was chosen on 2026-09-30 by the job seeker after that research, as a house honesty rule.
- **Search-only and now partly disproved:** the UCLA and Vanderbilt attributions (see verdict 6).
- **Not reached:** Jane Miller on percentage bases; no source says "always name the base" (`resume-links-and-status-labels.md` §9.2). It remains an inference from clarity, and stays one here.

---

## Conflict 1: hedges and recall labels

### Current rule and its source

- `wording.md` "Endings, hedges and joins": "Hedges go before the number ("about 1,500", "an estimated 3 hours", "roughly 1-2 weeks"), never as a tag after the claim."
- `SKILL.md` "Precision hedges": an `approx` number takes about / roughly / around / nearly / estimated / ~ right before it; a hedge before a range covers both ends; a `recalled` basis "needs the claim to say so": "estimated" right before the first recalled number, never a trailing tag.
- `verify.ts`: `approx` numbers must have a hedge word immediately before the number (or before the near end of a range). A Bullet whose matched numbers are all `recalled` must contain "recalled", "from memory" or "estimated" anywhere in the claim (line 82, 156). So the check is looser than the rule text: it does not check "before the first recalled number".
- Origin: commit be66405 (2026-09-30), from `resume-links-and-status-labels.md` §3-4 and W1 of `resume-bullet-wording-hedges-order-outcomes.md`.

### Feedback and its why

- Earlier cold read: "(recalled)" reads as an internal note; "about", "roughly", "estimated" accumulate and weaken the claims.
- Tool round: EL2 rewrite "reduced the estimated enrichment workflow time to 3 hours from roughly 1-2 weeks manually"; EL5 rewrite "contributing to an estimated 3 demo sessions and 3 deal-stage opportunities"; EL7 "advanced roughly 3-4 opportunities". The job seeker's stated worry is whether KPIs are "measured and narrated properly".
- The "(recalled)" complaint is already resolved by be66405. The remaining live complaint is accumulation.

### Mechanism: what the reader does

A hedge word carries two separate signals, and the rule treats them as one.

1. **Precision** ("about", "roughly", a range): how granular the number is. Readers infer this from the number itself: finer granularity is read as more precise and more trustworthy, unless they doubt the writer is being cooperative [cited: Zhang & Schwarz 2012, abstract via OpenAlex]. A round number such as 1,500 or 300,000 already says "approximate" to a cooperative reader, so "about" in front of it mostly serves the honesty audit, not the reader [inference].
2. **Provenance** ("estimated", "recalled"): how the writer knows. A recruiter scanning for scale and results reads "estimated" as "this is the candidate's own figure". That is true of all resume numbers, so the word carries less news than it would in a report, but it does no harm to a candidate who will be asked about it [inference].

"Estimated 3 demo sessions" is the odd case: the number is exact in the Fact (`precision exact`, `basis recalled`), so the word answers a memory question with a precision word. The reader takes it as "3, give or take". That is a small under-statement of what the candidate remembers, but it is the safe direction.

Where the hedge sits also matters for the reader. The closest experiment found that hedges placed on data statements, not interpretation, produced negative views of the source and argument, more so among readers with scientific training; colloquial hedges on interpretation also hurt [cited: Durik, Britt, Reynolds & Storey 2008, abstract via OpenAlex]. It is an editorial-persuasion study, not a resume study, and I could not confirm which words the authors classed as "colloquial" vs "professional" [unverified]. A GTM hiring manager is a reader who checks numbers, so the direction of that finding is the one to respect.

### Evidence

| Claim | Source | Tag |
|---|---|---|
| Finer-granularity figures read as more precise and trustworthy; effect vanishes when the reader doubts the writer's cooperation | Zhang & Schwarz 2012, *J. Consumer Research* 39(2): "consumers consider estimates expressed in finer granularity more precise and have more confidence in their accuracy... This effect is eliminated when consumers doubt that the communicator complies with Gricean norms" | [cited: https://api.openalex.org/works/doi:10.1086/662612] |
| Too much precision reads as lack of competence to experts (negotiation); amateurs the reverse | Loschelder, Friese, Schaerer & Galinsky 2016, *Psychological Science*: "Anchor precision backfired because experts saw too much precision as reflecting a lack of competence" | [cited: https://api.openalex.org/works/doi:10.1177/0956797616666074]. Not a resume study; expert-reader analogy is [inference] |
| Precise figures read as more confident than round ones | Jerez-Fernandez, Angulo & Oppenheimer 2014, *Psychological Science*: "Show Me the Numbers" | [cited: https://doi.org/10.1177/0956797613504301, search-only]; abstract not retrievable |
| Imprecise estimates keep trust when wrong | Peña-Marín & Wu 2019 | [cited via `resume-density-and-white-space.md`, abstract] |
| Hedges on data statements lower evaluations of policy, source, argument | Durik et al. 2008 | [cited: https://api.openalex.org/works/doi:10.1177/0261927X08317947] |
| Disclosing limitations raised trust in scientists and journalists (N = 601) | Jensen 2008, *Human Communication Research* 34: "both scientists and journalists were viewed as more trustworthy when news coverage of cancer research was hedged" | [cited: https://jakobdjensen.com/wp-content/uploads/2016/02/2008_Jensen_Human-Com-Research.pdf, fetched, abstract read] |
| Personal-perspective hedges read as more confident than generic uncertainty; the paper does not discuss numeric approximators or multiple hedges | Oba & Berger 2026 via phys.org | [cited: https://phys.org/news/2026-07-hedging-communicator.html]. "Estimated" is an impersonal label, so which class it falls in is [unverified] |
| Estimates are acceptable on a resume: "approximately 50", "over 75" | UC San Diego Career Center resume guide: "It's okay not to have an exact number—think phrases like 'weekly', 'hour-long', 'approximately 50', 'over 75'" | [cited: https://career.ucsd.edu/resources/guides/resume.html] |
| "Use a range or estimate if exact numbers aren't available"; use numbers wherever you can | Indeed, "How to Use Numbers in a Resume" | [cited: https://www.indeed.com/career-advice/resumes-cover-letters/numbers-in-resume] (secondary, commercially motivated) |
| Be exact for small numbers, approximate for large ones; "over 8" is vague, round down after "over" | Alliance Careers | [cited: https://alliance-careers.com/approximation-vs-precision-on-your-resume/] (secondary, commercially motivated) |
| Estimate conservatively and be ready to explain how you got the number in an interview | Ivy Exec; Indeed; several coaching pages | [cited: https://ivyexec.com/career-advice/2010/estimating-on-your-resume/, search-only] (secondary) |
| Stacking several epistemic hedges on one claim makes it unreadable and hides how confident the author is | CASRAI academic-writing guide, about verbal hedges ("may perhaps be tentatively suggested"), not numeric approximators | [cited: https://casrai.org/guides/hedging-in-academic-writing, search-only]. Different phenomenon; [inference] to extend it |
| Nothing found labels a recalled resume figure "(recalled)" or "(est.)", for or against; nothing tests hedge count per Bullet or per page | Searches 2026-09-29 and 2026-09-30 | [unverified] in both directions |

Reading the evidence together [inference]:
- The direction of the research is that an honest, owned estimate does not cost credibility (Jensen, Peña-Marín & Wu, Oba & Berger), while hedges on data are the riskiest place for one (Durik). These do not conflict: an estimate that is clearly marked and defensible beats false precision (Loschelder: experts penalize over-precision), but each extra hedge word adds a little "doubt" surface.
- Nobody supports a count threshold. Any per-Bullet cap I propose is a diagnostic, in line with `wording.md` "Diagnostic, not a target".

### Which form for a recalled number

| Form | Verdict | Why |
|---|---|---|
| "an estimated 3 hours" | Best for `approx` + `recalled` | One word does both jobs (precision and provenance), sits before the number, keeps the Bullet ending on the result. |
| "~3 hours" | Fine for precision, does not satisfy the recall rule | Tilde is recognized shorthand, but I found no style guide that endorses it in prose [unverified]; it says nothing about provenance. |
| "3 hours (est.)" | Reject | A trailing tag, in the stress position (Gopen & Swan); "(est.)" is an abbreviation the coaching pages steer away from in favor of words [cited: search summary only]. |
| Drop the label, keep "about" | Possible only if the job seeker chooses to relax the recall rule | Matches what UCSD and Indeed model. It moves the caveat to the interview and to the Story card. Not a truth problem (the claim still matches the Fact), but it is a house-rule change and the job seeker's call. |
| Round or drop precision | Already the case for the `approx` figures; no further rounding is available for exact counts | Rounding 3 demos to "a few" loses the KPI. |
| Move to interview only | Same as "drop the label" | Cheapest on the page; leaves the page reading as documented. |

### Model opinions (all `[model: <name>, opinion]`, none are evidence)

- The required consensus run (`gemini-3.1-pro-preview` for, `openai/gpt-5.2` against) failed both calls: Gemini 429 free-tier quota, GPT-5.2 402 (OpenRouter credits exhausted). Further calls to `gemini-2.5-pro` (404, retired for new users), `gemini-3.8-flash` (daily quota after one answer), `openai/gpt-5-mini`, `openai/o4-mini`, `google/gemini-2.5-flash` (all 402) also failed. No OpenAI model was reachable. This is a gap; the run should be repeated when credits or quota return.
- `[model: gemini-3.8-flash, opinion]` (asked to argue against the rules): "estimated" on a small exact integer is not justified; use "~" or ranges or move the caveat to the interview; count plus percentage is padding, pick one; EL3 as "Deduplicated ~1,500 organizations (~30% of database)"; EL7 as "3-4" with the range doing the hedging. It stated it relied on editorial norms, not research. I disagree on EL3 (the percentage is the denominator) and on dropping "estimated" for EL5 (house rule).
- `[model: nemotron-3-super-120b-a12b, opinion]` (asked neutrally): more than one hedge per Bullet raises doubt; "estimated" on an exact integer "feels contradictory"; count plus percentage is useful only if the base matters. Its rewrites invented facts ("per month", "lead-scoring model", "per rep per cycle", "qualified bid submissions", "Generated") and are discarded. Asked to argue for the rules it repeated them without adding argument. Low reliability.
- Where the opinions agree with each other and my own reasoning: one hedge word per figure; a range is already an approximation. Where I reject them: dropping the recall marker without the job seeker's choice, and inventing outcomes.

### Verdict: rule holds, with a scope revision

Reasoning: the reader's side of the ledger is small either way (one word), and the only evidence that touches credibility (Jensen, Peña-Marín & Wu, Oba & Berger) favors marked, defensible estimates over unmarked ones. What is wrong is the scope: (a) "before the first recalled number" is not what `verify.ts` checks nor what EL5 does; (b) two hedge words on the same comparison (EL2) is more than the reader needs.

Proposed replacement for the two `wording.md` / `SKILL.md` lines (job seeker's decision; needs a matching `verify.ts` change, flagged below):

> **Hedges.** An `approx` figure takes one hedge word directly before it (about / roughly / around / nearly / estimated / ~); never two on one figure. A hedge before a range covers both ends. A recalled figure is marked by "estimated" before it. One "estimated" covers every recalled figure in the same clause, including both sides of a comparison ("an estimated 3 hours against 1-2 weeks by hand"), so no second hedge word is added. Do not repeat the marker in the next clause. Never a trailing tag. A figure whose Fact is `exact` and `documented` takes no hedge. If the job seeker confirms a recalled count is a floor, write "at least N" instead of "estimated N".
>
> **Diagnostic (not a target).** Count hedge words per Bullet and per page. Flag a Bullet with 3 or more, or a hedge on a documented exact figure, and ask whether the hedge tells the reader something the number does not already say.

`verify.ts` changes this needs (for a later decision, not made): let "estimated" earlier in a clause satisfy the range hedge for a following range; add "at least" as an accepted recall marker only if the Fact's `precision` is changed to `at_least` through a Read-back.

### Bullet-by-Bullet (Conflict 1)

Numbers table (from `builder_fact_number`, 2026-09-30):

| Bullet | Fact | Figure | precision | basis | note |
|---|---|---|---|---|---|
| S1 / EL3 | 234 | ~1,500 duplicate organizations | approx | documented | company work files, not held |
| S1 / EL3 | 234 | ~30% duplicate share | approx | documented | Fact 349: about 1,500 of about 5,100 (calculated) |
| EL3 | 234 | 500+ duplicate contacts | at_least | documented | |
| EL2 | 247 | 3 hours build time | approx | **recalled** | |
| EL2 | 247 | manual estimate 1 to 2 weeks | approx | **recalled** | the candidate's guess of a counterfactual |
| EL5 | 291 | 100 emails per rep per two weeks, 2 reps | exact | **recalled** | Fact ownership solo |
| EL5 | 288 | 3 demo sessions | exact | **recalled** | ownership contributed |
| EL5 | 292 | 3 deal-stage opportunities | exact | **recalled** | ownership contributed |
| EL7 | 23 | 3 to 4 tenders reached bid submission | approx | (empty in the view) | statement: "approximate, not a precise count" |
| EF1 | 109-112 | 150, 22, 13, 2 | exact | documented | own spreadsheets and call logs at the time |
| LD1 | 178 | ~INR 300,000 budget | approx | documented | budget document seen, no copy held |

**S1** (Facts 233, 239, 5, 234, 10, 21, 339). Verdict: rule holds. Keep "removed about 1,500 duplicate organizations from the CRM (Pipedrive)". One hedge, documented, defensible. The reviewer's S1 rewrite keeps "about 1,500" as well.

**EL2** (Facts 247, 282). Verdict: revise. Current: "...the enrichment workflow took an estimated 3 hours against roughly 1-2 weeks by hand".
- Problem 1 (truth and clarity): "took 3 hours" reads as run time. Fact 247: "Built the enrichment workflow in about 3 hours ... by hand, the same enrichment would have taken maybe one to two weeks."
- Problem 2 (hedge count): two hedge words for two recalled figures that are one comparison.
- Proposed: "Built GTM tooling with AI agents (Claude Code), matching the model to each task to control cost; the enrichment workflow took an estimated 3 hours to build, against 1-2 weeks to do by hand". One hedge word. Needs the `verify.ts` range change above; with today's verifier keep "roughly 1-2 weeks" (two hedge words, still compliant).
- Do not adopt the reviewer's "reduced the estimated enrichment workflow time to 3 hours from roughly 1-2 weeks manually": "reduced ... from" claims a prior process that shrank; the Fact is a build time against a guess of hand time; and "the estimated enrichment workflow time" attaches "estimated" to the wrong noun. This is a claim-truth issue, not a wording preference [inference from Fact 247].

**EL3** (Facts 262, 347, 234, 349). See conflict 8 below; the hedge-only verdict: two "about" for two approx figures is the minimum the Facts allow. Rule holds.

**EL5** (Facts 254, 255, 291, 252, 288, 292). Verdict: rule holds; one scope gap.
- Current: "...from 2 reps' mailboxes at 100 emails per rep every two weeks, ..., supporting an estimated 3 demo sessions and 3 deal-stage opportunities". "Estimated" sits before the outcomes and passes `verify.ts`, but the first recalled figure is 100 (and 2 reps, Fact 291). A strict reader of the rule text would say the marker is late.
- Reviewer's own rewrite also keeps "an estimated 3 demo sessions". So keep it.
- Option A (default): unchanged. One hedge word, on the outcomes, where a reader checks hardest.
- Option B: "at least 3 demo sessions and 3 deal-stage opportunities", only if the job seeker confirms they are sure of no fewer. It reads more confident than "estimated" and is one word. Needs a Read-back to set `precision at_least`, and the `verify.ts` marker change.
- Option C: leave the cadence unmarked when it is a quota the job seeker configured (a design parameter), and mark only what happened. Needs the job seeker's answer (Open questions).
- Ownership words ("supporting", "contributing to") belong to conflict 4; not changed here.

**EL7** (Facts 10, 24, 20, 21, 19, 337, 23, 339). Verdict: rule holds. "roughly 3-4" is one hedge word on one range; that is not stacking. Keep as is. Optional clarity: "roughly 3-4 tenders reached bid submission" (Fact 23 names the noun). The basis of Fact 23 is empty in the view: if the 3-4 came from the job seeker's memory, `verify.ts` would require "estimated"; the Fact should get a `basis` on the next Read-back. Outcome-first ordering is conflict 3's.

**EF1** (Facts 103, 105, 108-113). Verdict: no hedge needed, and none should be added. All four funnel numbers (150, 22, 13, 2) are `exact` and `documented` (own spreadsheets and call logs at the time). Adding "about" would widen doubt for no truth gain. Five numerals in one sentence is a funnel, and funnels are the one number-dense form recruiters read readily [inference]. Qualifier placement ("as one of 2 interns") is conflict 5's.

**LD1** (Facts 175, 177, 178, 181, 179). Verdict: rule holds. "on a roughly ₹300,000 budget": one hedge on the one approx figure (Fact 178, `~INR 3 lakh`). For the India version "roughly ₹3 lakh" is how that reader says it; "3 lakh" is in the Fact's statement, so provenance passes. Optional, the job seeker's taste.

---

## Conflict 8: number density and restated statistics

### Current rule and its source

- `wording.md`: "A percentage names its base when a Fact records it ("about 30% of all organizations")." Source: `resume-links-and-status-labels.md` §9, which says plainly that no fetched source states "always give the base" and that this is an inference about clarity [unverified as a rule].
- `SKILL.md` Number provenance: a percentage must be a Fact number, in a Fact's statement, or a floor-rounded share of two of the Facts' numbers. Fact 234 records 30 as `approx`; Fact 349 records the base (about 5,100 organizations before cleanup).
- `wording.md`: no em dashes; numerals for every count.

### Feedback and its why

- Cold read: "about 30% of all" repeats the 1,500. Tool: F-EL3 "removed about 1,500 duplicate organizations, about 30% of the total, and 500+ duplicate contacts"; flagged "repeated approximations"; why: "identify the system, action, and scale in one pass".

### Mechanism

A count without a denominator does not tell a reader the scale of the problem. 1,500 duplicate organizations could be a tidy-up of a huge CRM or a wrecked small one. "About 30% of the total" says roughly a third of the records were duplicates. That is new information (the base), not a restatement, and it is the same purpose as Bock's "baseline for comparison" in XYZ [cited: https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume, read 2026-09-29 in `resume-bullet-wording-hedges-order-outcomes.md`]. Gigerenzer and Hoffrage's work on natural frequencies fits the same shape: a count set against its whole preserves the base that a bare percentage or a bare count hides [cited: search summary of Gigerenzer 2011 and Frontiers 2015, search-only; medical-risk setting, not resumes, so [inference] to apply].

What the reviewer correctly sees is the phrasing cost: "organizations" and "about" are each written twice in one clause. That costs words and reads as approximation piled on approximation. It is a wording problem, not a reason to drop the denominator.

No study of counts plus percentages on a resume was found. The claim in a search summary that "combining percentages and absolute numbers" hurts came from unnamed resume-builder blogs and is [unverified] (secondary, commercially motivated). Indeed's page, fetched, does not warn against it either way [cited: https://www.indeed.com/career-advice/resumes-cover-letters/numbers-in-resume].

Across the page, the Summary restates EL1 and EL3 figures (7,670 to 634; about 1,500). That is standard for a Summary that heads the evidence below it, and the reviewer's own S1 rewrite keeps both. Not a defect [inference; `resume-summary-structure.md` was searched for a restatement rule and none was found].

### Model opinions

- `[model: gemini-3.8-flash, opinion]`: padding, keep one anchor. `[model: nemotron-3-super-120b-a12b, opinion]`: useful when the base is defined and meaningful, padding otherwise. Split, unevidenced. My call rests on the denominator argument above.

### Verdict: revise the rule (feedback right on phrasing, rule right on substance)

Proposed replacement for the `wording.md` line:

> **A percentage names its base** when a Fact records it, and is kept next to the count it came from, because the count alone gives no scale. Name the base once: "about 1,500 duplicate organizations, about 30% of the total". Do not restate the noun or add a second qualifier that the sentence already carries. A percentage that only repeats the count with no new denominator (both share the same base) is cut.

Caution recorded, not adopted: "nearly 30%" would be more accurate than "about 30%" (1,500 / 5,100 is 29.4%) but the Fact records only "about 30%", and both inputs are approximate, so a direction is not supported.

### Bullet-by-Bullet (Conflict 8)

**EL3** (Facts 262, 347, 234, 349). Current: "Administered the CRM (Pipedrive): audited all 222 fields and built a custom deduplication pipeline that removed about 1,500 duplicate organizations, about 30% of all organizations, and 500+ duplicate contacts, a public rebuild [URL]".
- Proposed number clause: "...removed about 1,500 duplicate organizations, about 30% of the total, and 500+ duplicate contacts". Fact 234 statement: "Eliminated about 1,500 duplicate organizations (about 30%) and 500+ duplicate contacts out of about 10,000 in Pipedrive." The 10,000 is contacts, so "of the total" must sit right after "organizations" so the base is not read as contacts. Brackets are avoided because the Bullet already spends its one pair on "(Pipedrive)".
- Two approximators and one "+" is the minimum the Facts allow: dropping either "about" breaks `approx` honesty. The saving is words, not hedges.
- Not recommended: percentage-only ("cleared duplicates from about 30% of organizations") drops the 1,500 that a recruiter can picture; count-only drops the scale.
- The "a public rebuild [URL]" ending is conflict 2's.

**S1**. Count only, no percentage: right for a Summary. Keep.

**EL2, EL5, EL7, EF1, LD1**: no restated statistic. EF1's four figures are a funnel, each different (150, 22, 13, 2), not repeats.

---

## Open questions for the job seeker

1. **EL5:** are 3 demo sessions and 3 deal-stage opportunities floors ("at least 3", nothing fewer)? If yes, "at least 3" beats "estimated 3" and needs a Read-back to set `precision at_least`.
2. **EL5:** is "100 emails per rep every two weeks" a quota you configured, or a volume you remember having happened? It is `recalled` in Fact 291 but sits before the "estimated" in the Bullet.
3. **EL7:** did the "3-4 tenders reached bid submission" come from a record or from memory? Fact 23 has no basis. If memory, the Bullet needs "estimated".
4. **EL2:** confirm that 3 hours was the time to build the workflow, not a run time (Fact 247 says build). And do you want "reduced ... from" dropped for the reason above?
5. **Rules:** may I propose the scope revision above (one "estimated" covers a clause and both sides of a comparison; hedge count as a diagnostic; "of the total" phrasing) together with the matching `verify.ts` change?
6. **Recall marker:** the wider option (drop "estimated" and keep the recall status in the Story card and interview notes) is supported by UCSD and Indeed models but is a change to your own honesty rule. Do you want it left closed?
7. **Model runs:** OpenRouter has no credits and the Gemini free tier is exhausted. Do you want a second-opinion run repeated once that is restored? The current model opinions are weak.

## Unverified, collected

- Any effect of hedge count per Bullet or per page on recruiter judgment of a resume.
- Whether "estimated" reads as a personal-perspective (confidence-raising) or a generic uncertainty hedge, in Oba & Berger's classification.
- Which hedge words Durik et al. classed as colloquial vs professional.
- Jerez-Fernandez et al. 2014's abstract (search summary only).
- Any style guide endorsing "~" in prose; any source using "(est.)" or "(recalled)" on a resume.
- Jane Miller / Chicago guidance that a percentage must name its base.
- Whether a count-plus-percentage reads as padding to recruiters: no study; blog claims unnamed.

## Sources

- Zhang & Schwarz (2012), How and Why 1 Year Differs from 365 Days, *J. Consumer Research* 39(2): abstract via https://api.openalex.org/works/doi:10.1086/662612 ; PDF https://dornsife.usc.edu/norbert-schwarz/wp-content/uploads/sites/231/2023/11/12_jcr_zhang___schwarz_granularity.pdf (binary, not readable by fetch).
- Loschelder, Friese, Schaerer & Galinsky (2016), The Too-Much-Precision Effect, *Psychological Science*: abstract via https://api.openalex.org/works/doi:10.1177/0956797616666074
- Jerez-Fernandez, Angulo & Oppenheimer (2014), Show Me the Numbers, *Psychological Science*: https://doi.org/10.1177/0956797613504301 (search-only)
- Durik, Britt, Reynolds & Storey (2008), The Effects of Hedges in Persuasive Arguments, *J. Language and Social Psychology* 27(3): abstract via https://api.openalex.org/works/doi:10.1177/0261927X08317947
- Jensen (2008), Scientific Uncertainty in News Coverage of Cancer Research, *Human Communication Research* 34: https://jakobdjensen.com/wp-content/uploads/2016/02/2008_Jensen_Human-Com-Research.pdf
- Oba & Berger (2026), Effectively communicating uncertainty, *J. Consumer Psychology*: https://myscp.onlinelibrary.wiley.com/doi/10.1002/jcpy.70026 (403 on direct fetch); read via https://phys.org/news/2026-07-hedging-communicator.html
- Peña-Marín & Wu (2019), *J. Consumer Psychology*, doi:10.1002/jcpy.1117 (abstract, via `resume-density-and-white-space.md`)
- UC San Diego Career Center, resume guide: https://career.ucsd.edu/resources/guides/resume.html
- Indeed, How to Use Numbers in a Resume: https://www.indeed.com/career-advice/resumes-cover-letters/numbers-in-resume (secondary)
- Alliance Careers, Approximation vs. Precision on Your Resume: https://alliance-careers.com/approximation-vs-precision-on-your-resume/ (secondary)
- Ivy Exec, Estimating on your resume: https://ivyexec.com/career-advice/2010/estimating-on-your-resume/ (search-only, secondary)
- CASRAI, Hedging in academic writing: https://casrai.org/guides/hedging-in-academic-writing (search-only)
- Gigerenzer natural frequencies: https://pure.mpg.de/rest/items/item_2099208_9/component/file_3562683/content and https://www.frontiersin.org/articles/10.3389/fpsyg.2015.00642/full (search-only)
- Bock, XYZ formula: https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume (via earlier research)
- Not supporting the claim previously attributed to them: https://career.ucla.edu/resources/how-to-include-numbers-on-your-resume/ (page only links to The Balance) and https://medschool.vanderbilt.edu/career-development/2025/12/15/quantifying-your-resume/ (no estimate guidance in the page as fetched 2026-09-30)
- Repo: `.claude/skills/yaarjoy-navi-write/wording.md`, `SKILL.md`, `resume/verify.ts`, `docs/research/resume-bullet-wording-hedges-order-outcomes.md`, `resume-links-and-status-labels.md`, `resume-density-and-white-space.md`, `resume-review-tools-and-wording.md`, `portfolio/portfolio.db` (`builder_fact`, `builder_fact_number`).
