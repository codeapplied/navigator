# Research: complete and solid bullets from limited data, the terms for them, and visual polish for a one-page Resume

Asked 2026-10-29. The job seeker's words: "research on how to beautify, how to put things in resume with the existing data or limited data as complete bullet and solid bullet. i am not able to use right terminology." Clarified: "beautify" means how bullets read (wording, rhythm, one strong structure) and how the page looks (fonts, bold, spacing, alignment). "Complete and solid" means every bullet shows what was done, how, and what came of it, even when the result has no number.

## How to read the tags

Every claim carries one tag.

- **Verified (excerpt)**: I fetched the page with the fetch tool this session (2026-10-29). The tool returns the parts of the page it judges relevant, not a guaranteed full page, and stamps each page with a cache date that is often earlier than today. "Verified" here means "the quoted words are on that fetched text", not "I read every line of the page". The cache date is in the source list.
- **Search-only**: seen only in a search engine's excerpt of the page. Held to a lower bar.
- **Secondary**: a blog, magazine, coach, vendor or a page relaying someone else's words.
- **Measured**: I measured it this session on `data/resumes/current/Navaneeth-Joypal-Resume-I.pdf` (with `pdftotext -bbox-layout`, `pdffonts`) or read it in `resume/template.tex`.
- **Repo rule**: an adopted rule in `.claude/skills/yaarjoy-navi-write/` (wording.md, quality-bar.md, SKILL.md). Binding, not up for re-research.
- **Inference**: my reasoning from the above, not stated by any source.

Two conflicts in the names, found while reading, are in section 1 (PAR means two different things; the Google XYZ formula is Bock's, not a Google rule book).

## Bottom line

1. A bullet is "complete" when a reader can answer three questions from it: what did you do, how (with what, for whom, on how much), and what came of it. MIT's own wording for PAR is exactly these three questions (Verified, excerpt). A number is one way to answer the third question, not the only way.
2. The repo already holds a ladder for results with no number (quality-bar P2: measured change, adoption, scale produced, speed or replacement against a baseline, deliverable and status). This file does not replace it. It adds the part around it: the terms, the way to fill the "how" and "what" slots from scope alone, a keep / merge / reframe / cut path for a bullet that has no result, and a self-check list.
3. Every technique below is sorted by one question: does it need a new Fact? Cutting filler, changing the verb to one the Fact supports, reordering clauses and naming scope already in the Fact need none. "The decision it enabled", "who used it", "what it replaced" and "before / after" each need a Fact that says so; without one they go to a recall question, never onto the page.
4. On looks, the template matches most of what the sources say (left-aligned, plain round bullets, common font, black text, one page). It differs on six checkable points (section 3): a 9pt contact line and section titles, a 117% line pitch, about 120-character lines, whole-line bold on entry headers, no space between bullets, and italic degree lines. None is a defect to fix on this file's say-so; each is a trade-off the job seeker can decide.

## What earlier research already settled (cited, not repeated)

- Result-first vs build-first order, hedges before numbers, unmeasured outcomes, draft deliverables: `resume-bullet-wording-hedges-order-outcomes.md` (W1-W4) and `resume-master-bullet-order-and-credit.md`, adopted as `wording.md` "Which verb leads".
- Hedges and number provenance: `resume-master-hedges-and-numbers.md`.
- Merging bullets without losing value: `resume-keeping-bullet-value.md`.
- Scope, scale, significance (Princeton) and context (UC Davis) as sanctioned ways to write an incomplete outcome; the preference-for-potential limit ("weak evidence draws closer reading"): `resume-signals-of-potential.md` section 1.2 and 3.1; adopted as quality-bar P1-P5.
- Margin, type and block-length floors; the 7.4-second recruiter scan: `resume-density-and-white-space.md` (adopted as quality-bar W1, D1-D5).
- Widows and last-line length: `resume-bullet-line-wrapping.md`.
- How a result with no figure is kept honest: `resume-outcome-feedback-methodology.md` and `resume-tangible-and-intangible-signals.md`.

---

## 1. Glossary: the terms, in plain words

"Where" says which tag the definition carries. Terms the job seeker will meet in feedback are in the first group.

### 1a. Writing a bullet

| Term | Plain meaning | Where / source |
|---|---|---|
| **Bullet** (one line item under a role) | One finished statement of one piece of work. Not a duty list; one idea. | Michigan: "use bullets, not paragraphs" (Verified, excerpt). NN/g: "one idea per paragraph" (Search-only; a web study, so applying it to a Resume is Inference). |
| **Action verb** | The first word: a past-tense verb that names what you did (Built, Audited, Converted), not a noun phrase or "Responsible for". Past tense for ended roles. | MIT checklist: "Did you start each phrase with an action verb? (Past tense verbs for previous roles...)" (Verified, excerpt). Harvard: "Using passive language instead of 'action' words" is mistake 3 of 5 (Verified, excerpt). |
| **Accomplishment statement / impact statement** | A bullet that says what changed or was produced, not what the job covered. "Impact statement" is a common label for the same thing; I found no university page that defines it separately. | UC Davis: formula "ACTION VERB + CONTEXT = RESULTS" (Verified, excerpt). "Impact statement": Folk. |
| **Job duty** | What the role asked of you. The thing a bullet should not be. UC Davis shows duty-to-statement rewrites. | UC Davis (Verified, excerpt). |
| **XYZ** | Bock's formula: "Accomplished [X] as measured by [Y] by doing [Z]". X = the result, Y = how it is measured (the number), Z = what you did. In his words: "start with an active verb, numerically measure what you accomplished, provide a baseline for comparison, and detail what you did". The "baseline" is the before-state that makes a number mean something. | Laszlo Bock, LinkedIn, 2014-09-29 (Verified, excerpt, cache 2026-05-13). It is one person's formula, not a Google standard; the "Google recruiters say" framing is Secondary (Inc. via UT Law PDF, search-only). |
| **PAR** | Two different expansions are in use. MIT: Project, Activity (action), Result. Wellesley: Problem, Action, Result. Same three slots; the first slot is the context in MIT and the problem in Wellesley. | MIT (Verified, excerpt); Wellesley (Search-only). Say which one you mean. |
| **CAR** | Context, Action, Result. PAR with the first slot named "context". | UTSA career center PDF (Search-only). |
| **STAR** | Situation, Task, Action, Result. Built for spoken interview answers; some career centers apply it to bullets ("S/T, A, R"). A Resume line has no room for four parts, so S and T collapse into the object and scope of the verb. | Interview use: MIT CAPD STAR page (Search-only, first lines only). Bullet use: Johns Hopkins Carey "Resume Power Bullets" (Search-only). The collapse of S and T into scope is Inference. |
| **Bullet Plus** | Michigan's model: Action Verb + What + How / Why / Impact. A basic bullet ("Directed actors in productions") gains one of three add-ons: how you did it, why, or the impact ("attracting audiences of 100+"). Useful because it shows that "how" or "why" alone completes a bullet when impact is missing. | Michigan University Career Center (Verified, excerpt, cache 2026-10-17). |
| **Scope** | How big or how wide the work was: how many records, people, teams, products, how long. The size of the task, not the size of the win. | Princeton: "Scope of your work by using strong verbs" (Verified, excerpt). Note Princeton's use: scope is carried by the verb; others (UC Davis "context", Stanford "size and scope") use it for the numbers around the verb. Inference: both work. |
| **Scale** | The quantity: "7,670 records", "150 accounts". Princeton: "Scale by using quantitative and qualitative terms". | Princeton (Verified, excerpt). |
| **Significance** | Why it mattered: the result explained. Princeton: "Significance of your work by explaining the result". | Princeton (Verified, excerpt). |
| **Quantification** | Putting a count, share or amount on the work. Repo order of preference: money, then percentage or change, then raw scope. | Repo rule (wording.md "Quantifying the result"). MIT: "include quantifiable metrics like the size of your department, event, budget, or data set" (Verified, excerpt). |
| **Baseline / before-and-after** | The starting state the number is compared with. "Cut from 3 days to 1" needs both ends. Bock: 12% means little until the reader knows 12% of what. | Bock (Verified, excerpt). |
| **"So what" test** | The reader's silent question after a clause: so what came of that? A bullet that ends on an activity fails it. Common coaching phrase; I found no primary source that defines it, but quality-bar O1 and O2 are the repo's versions of it ("ends on 'used'": delete or give the change). | Folk as a term; Repo rule for the test. |
| **Result / outcome / output** | Result = what changed. Output = what you produced (a report, a pipeline). The repo ladder treats a named deliverable as the lowest valid rung. | Repo rule (quality-bar P2). |
| **Truth qualifier** | A phrase whose deletion widens the claim ("about", "most", "with the director's confirmation"). It stays. | Repo rule (quality-bar D1). |
| **Hedge** | A word placed before an approximate number: about, roughly, an estimated. Goes before the number, never after the claim. | Repo rule (wording.md "Endings, hedges and joins"). |
| **Ownership ceiling** | The rule that a shared or contributed result cannot take a sole-credit verb (led, drove, closed...). | Repo rule (SKILL.md Honesty rules). |
| **Missing result** | A bullet with no outcome Fact behind it. Flagged, then either a Fact is found or a recall question is asked. | Repo rule (quality-bar O1). |

### 1b. How a sentence reads

| Term | Plain meaning | Where / source |
|---|---|---|
| **Parallel structure** | Items in a list start with the same kind of word and have the same tense, so the list reads as one rhythm. For bullets: every bullet opens with a past-tense verb. | Purdue OWL and the Australian Style Manual (both Search-only); NN/g bulleted-lists article: "Structure each list item the same way" (Search-only). General writing rules, not résumé studies; transfer to a Resume is Inference. The repo adds one limit: vary the opening verb within an Entry (wording.md). Parallel means same form, not same word. |
| **Front-loading** | Putting the most informative words first, because a scanning eye reads the first words of each line. NN/g eye-tracking found users see about two words of a list item. Stanford GSB gives the Resume version: "Make the most interesting fact at the beginning of the bullet". | NN/g (Search-only, web readers; applying it to a Resume page is Inference). Stanford GSB (Verified, excerpt, cache 2026-10-19). |
| **Rhythm** | How a bullet's clauses alternate and where it stops. Readers stress what ends a sentence, so a bullet ends on its result or the evidence for it. | Repo rule (wording.md "Endings, hedges and joins", from `resume-links-and-status-labels.md`). |
| **Filler** | Words that add no checkable fact: "various", "multiple", "several", "etc.", "responsible for", "helped to". MIT lists "various, multiple, several, etc." as masking keywords you could use. | MIT ATS page (Verified, excerpt). Repo: give a real count where you would write "various" (wording.md). |
| **Keyword** | A word from the job posting that a screening tool or a person searches for. Named tools stay in the bullet (Clay, Pipedrive). | MIT ATS page (Verified, excerpt). |
| **Joins that claim a cause** | "by", "resulting in", "-ing" phrases say one thing produced the other. Use them only when a Fact records the link; otherwise "; ..." or "which ended in...". | Repo rule (wording.md). |

### 1c. How the page looks

| Term | Plain meaning | Where / source |
|---|---|---|
| **Point size** | How big the type is. Print body text: 10-12 point. | Butterick (Verified, excerpt, cache 2026-10-11). |
| **Line spacing / leading** | Distance from one baseline to the next, as a share of the point size. Butterick: 120-145%. | Butterick (Verified, excerpt, cache 2026-10-28). |
| **Line length** | Width of the text block, counted in characters per line. Butterick: 45-90 including spaces. | Butterick (Search-only, three search excerpts agree). |
| **Margin** | Empty edge. MIT: "between 0.5 and 1.0 inches"; Stanford GSB: "Minimum 0.70". | MIT checklist; Stanford GSB (both Verified, excerpt). |
| **White space** | Empty area that lets blocks separate. Stanford GSB: "White space helps people scan." Harvard: "balancing white space". The repo dropped a fill percentage and uses floors instead. | Stanford GSB; Harvard (Verified, excerpt). Repo: quality-bar W1. |
| **Visual hierarchy** | The order in which the eye ranks things, set by size, weight, position and space. For a Resume: name, section titles, entry lines (employer, role, dates), then bullets. Butterick: three heading levels at most, two is better. | Butterick "Headings" (Verified, excerpt, cache 2026-10-01). The term itself is general design vocabulary: Folk. |
| **Emphasis (bold, italic, caps)** | Tools that mark importance. Butterick: bold or italic, never both, "as little as possible", because "if everything is emphasized, then nothing is emphasized". | Butterick "Bold or italic" (Verified, excerpt). |
| **Alignment (left-aligned, justified, centered)** | Left-aligned = straight left edge, ragged right. Stanford GSB: "Left-hand justified as U.S. recruiters scan from left to right". Butterick: centered text sparingly; fine for a name. | Stanford GSB; Butterick "Centered text" (Verified, excerpt). |
| **Hanging indent** | The bullet mark sits left and wrapped lines align under the text, not under the mark. | Measured in template.tex (`\hangindent=\bulindent`). Term: general typography. |
| **Widow / orphan (here: a short last line)** | A bullet that wraps by a word or two onto a second line. | Repo: `resume-bullet-line-wrapping.md`. |
| **ATS (applicant tracking system)** | Software that reads the Resume into fields and searches it. | MIT ATS page (Verified, excerpt). |

---

## 2. Complete bullets from limited data

### 2.1 The anatomy: three slots, each fillable without a number

| Slot | Question it answers | Fillable without a measured result by | Needs a new Fact? |
|---|---|---|---|
| **What** (verb + object) | What did you do? | A specific verb the Fact supports and a countable object ("Audited all 222 CRM fields"). | No, if the Fact has the count. |
| **How / with what / for whom** (method, tool, audience) | How, and for whom? | The tool or method, the team size, who received or used it. | Only for "who used it" if the bullet does not already say. |
| **What came of it** | So what? | Any rung of quality-bar P2, a status, or a plain non-causal "which ended in". | Yes for any rung above "deliverable and status". |

MIT's sample of this logic: "answer the following questions: 'What did you do?', 'Why did you do it?', and 'What was the outcome?'" (Verified, excerpt). Michigan's Bullet Plus fills the third slot with a how, a why or an impact, whichever is true (Verified, excerpt).

### 2.2 Techniques that strengthen a bullet without new data

The test column is the repo's honesty test, applied before the technique is used.

| Technique | What it does | Source | Honesty test | Illustration from the resume |
|---|---|---|---|---|
| **Name the scale in the object** | Replaces a duty noun with a counted object | UC Davis "context"; MIT "size of... data set" (Verified, excerpt) | Count must be in the Fact | "Audited all 222 CRM fields in Pipedrive" already does it |
| **Put the qualifier that limits a run of numbers first** | Scope leads; the reader sees the base before the number | Repo (wording.md: "With 1 other intern, prospected 150...") | Qualifier stays (D1) | Sketch D in 2.5 |
| **Choose the verb the result already supports** | Verb carries the change | Repo O3; MIT "Start each bullet with a strong action verb" (Verified, excerpt) | Ownership ceiling; no sole-credit verb over a shared result | "Handled 132 threads" vs "drew an external reply on 61" |
| **Order clauses: action, scope, result** | Reader sees the three slots in order | Repo C3, C8; Stanford GSB "most interesting fact at the beginning" (Verified, excerpt) | Do not reorder past a join that claims a cause | Bullet 1 of Elocity already does it |
| **State the funnel in the order it happened** | Reads as a story without adding a word | Repo (wording.md) | Numbers unchanged | Easy Flux bullet 1 |
| **Name what a number counts out of** | Makes a share checkable | Repo O2, C4 | Base is in the Fact | "61 of the 132 (46%)" |
| **Separate the build from the finding** | Two short clauses beat one tangle | Repo C6 | None | "Pulled 374 records...; found 107 of 295 sessions never started" |
| **Cut filler and doubled words** | More room for the part that proves | MIT ATS page on vague words (Verified, excerpt); Harvard "express not impress" (Verified, excerpt) | Do not cut a truth qualifier (D1) | "within reach" is a qualifier: it stays |
| **Merge two bullets that prove the same thing** | One strong bullet in place of a scope line and a method line | Repo C1; `resume-keeping-bullet-value.md` | The merged claim must be true of every part | Sketch C in 2.5 |
| **Use "to <purpose>" for an intended effect** | States why without claiming it happened | Repo P2: "An intended effect appears only as a purpose clause" | Purpose must be in the Fact | Any bullet with "to find..." |
| **Use "which ended in" for a later event** | Reports a later fact without claiming cause | Repo wording.md | Later event must be in a Fact | "it later ended in a purchase order" is the model |

Techniques that sound like these but need a new Fact (so they are recall questions, not edits):

| Technique | Why it needs a Fact | Question to ask the job seeker |
|---|---|---|
| **The decision it enabled** | Adds a claim that someone decided something because of the work | "Did anyone decide, change or approve something using this? Who, and what?" |
| **Who used it** | Adds a user | "Who opened or used it, and how often?" |
| **What it replaced** | Adds a before-state | "What did people do before this existed?" |
| **Before / after** | Adds a baseline (Bock's Y) | "What was the number or state before, even roughly, and what is it now?" |
| **A count for "some", "several", "most"** | Replaces a vague quantity | "How many? Out of how many?" |

Rule of thumb (Inference, from P2 and O1): if a technique makes the reader believe something the Fact does not say, it is not polish, it is a new claim.

### 2.3 What to do when a bullet has no result at all

A decision path, using only rules the repo already adopted (P2, O1, D3, D4, C1). The first yes decides.

1. **Does a Fact support any rung of the P2 ladder?** (measured change, adoption or use, scale produced, speed or replacement against a baseline, deliverable and status.) Write the highest rung. Done.
2. **Does another bullet in the same Entry show the same work (C1)?** Merge the scope-only bullet into it as a "with" or "by" clause, if the merged bullet still fits two lines. Done.
3. **Is there a recall question whose answer could lift the bullet?** Keep the bullet as a placeholder at the rung it has, and report the question (O1 says a missing result is never passed as done; P2 says the writer adds the recall question).
4. **Is the bullet the only proof of a posting keyword or a Requirement?** Reframe it as scope plus deliverable: the tool, the count, who received it. Keep it.
5. **Does the bullet show nothing a reader cannot get from the role title and the Skills line?** Cut it. D4: drop the weakest whole bullet before shortening any other past D1.

What each choice gives up:

| Choice | Gains | Gives up |
|---|---|---|
| Keep at lowest rung | Keeps a keyword and a count | A reader may flag "no result" (O1 reviewer) |
| Merge | One stronger bullet, one fewer line | Risk of a join that claims a cause; second line may overrun |
| Reframe as scope + deliverable | Honest, checkable | Reads as output, not outcome |
| Cut | Page space, nothing weak left | A keyword and a data point |

### 2.4 Presenting weak, partial or missing results honestly

The line to hold: say what is known, with the hedge in front of the number, and do not let the grammar claim more than the Fact. "Weak evidence draws closer reading" (a finding already recorded in `resume-signals-of-potential.md` section 1.2): a thin claim presented as a big one costs more than a plainly stated thin one.

| Situation | Honest pattern | Pattern to avoid | Basis |
|---|---|---|---|
| Result only partly known | State the known part and its status: "proposed 6 next steps; the team acted on [N] of them" with N from a Fact | "some of which the team acted on" with no count (vague quantity); "resulting in improvements" | Repo: real count instead of "some" (wording.md); `resume-bullet-wording-hedges-order-outcomes.md` W4 for the report case |
| Something happened afterward but you cannot show you caused it | "which ended in", "later", "; replies led to" only if a Fact says so | "resulting in", "driving" | Repo joins rule |
| Judged improvement with no figures kept | Say it was judged, by whom, from what: "judged to have improved from Amazon's page-ranking metrics" (the repo's claim limit on the Amazon listings) | A figure, or "boosted sales" | `resume-bullet-wording-hedges-order-outcomes.md` W3 |
| Work done, nothing measured | Name the deliverable and the count: "10+ listings by bulk upload" | Adjectives ("successful", "effective") | Repo wording.md: "name the deliverable itself as the result" |
| Shared outcome | Own action leads; result in a plain clause that names who held it; "which led to", "drew" | Sole-credit verb over a shared result | Repo "Shared outcome" |
| Approximate number | Hedge before the number; keep it exact if the Fact is exact | A rounded-up or unhedged number | Repo Precision hedges |
| Draft or unfinished | Say draft | Present as delivered and acted on | W4 |

### 2.5 Worked examples from the current resume

All sketches are illustrations. They use only words and facts the existing bullet already contains; the job seeker and the Honesty check decide whether any ships. "Check" names what must pass before use. Bullet text is from `Navaneeth-Joypal-Resume-I.pdf` as read 2026-10-29.

**A. Models that already work (keep as the pattern)**

- "Converted 7,670 Canadian EV-market records into 634 decision-maker contacts for a 4-person sales team by building a lead-enrichment waterfall in Clay and Hunter". Action (Converted), scale (two counts), audience (4-person team), method (by building ... in Clay and Hunter), tool names kept. Every slot is filled with a Fact-backed count. It is result-first because the repo rule allows it when the outcome Fact is solo and exact.
- "...handed one municipality lead to the right rep; it later ended in a purchase order". A later event reported with a non-causal join. This is the honest way to show an outcome you did not close.
- "Modeled the cost floor for 4 Amazon pack sizes, then set the live price from an A/B test with the director's confirmation". The qualifier ("with the director's confirmation") sits beside the claim it limits, and "then" keeps the order true.

**B. "...used them to find stuck deal stages, and fixed the bottlenecks within reach" (Pipedrive dashboards)**

- Weakness: the result slot is a vague phrase ("within reach") and the bullet lists three dashboard metrics in brackets. Quality-bar O2 also says no line ends on adoption alone, and "used them to find" is close to adoption.
- Sketch (illustration): "Built Pipedrive Insights dashboards for biweekly and monthly sales reviews, tracking funnel conversion by stage and lead-to-deal rate; used them to find stuck deal stages and fixed the bottlenecks within reach". Technique: keep the cadence and audience, keep one or two named metrics (D2 list test), keep the qualifier ("within reach" limits the claim, D1).
- Check: the metrics named are the ones in the existing bracket. Nothing is added.
- What would make it solid (recall questions, not edits): "Which stages were stuck? How many deals sat in them? What changed after you fixed what you could?" One answer lifts the bullet from adoption to a measured or baseline rung.

**C. "Wrote and published 10+ Amazon listings by bulk upload" plus "Ranked title keywords with a Python correlation analysis ..., and used the list across each product line's titles"**

- Weakness: the first is scope only (lowest rung), and both prove the same listings work (C1).
- Sketch (illustration, 203 characters, fits two lines at about 120 per line): "Wrote and published 10+ Amazon listings by bulk upload, with titles built from keywords ranked by a Python correlation analysis of scraped competitor listings against rating, reviews and Best Seller Rank". Technique: merge a scope bullet into its method bullet.
- Check: **needs a Fact** that the 10+ listings are the ones whose titles used the ranked list. The current second bullet says "each product line's titles", not "these listings". If no Fact says so, do not merge; keep two bullets.
- The no-figures status stays honest elsewhere: the repo claim limit allows "ranking and visibility were judged to have improved from Amazon's page-ranking metrics" and forbids any sales or rank figure (`resume-bullet-wording-hedges-order-outcomes.md` W3). If space allows a third clause, that is the status, not a number.

**D. "Handled 132 outreach, partnership and demo email threads with 65 contacts at 38 organizations; 61 of the 132 (46%) drew an external reply, and several became discovery calls"**

- Weakness: "Handled" is the weakest verb in the bullet (it names no action); "several" is a vague quantity (MIT: "Minimize the use of vague... 'several'", Verified, excerpt; repo: give a real count).
- Sketch (illustration, 160 characters): "Across 132 outreach, partnership and demo email threads with 65 contacts at 38 organizations, drew an external reply on 61 (46%); several became discovery calls". Technique: scope-first, then the result verb quality-bar O3 itself uses as its example ("Drew replies on 61 of 132").
- Check: ownership of "drew" (O3 allows it; the shared-outcome rule says the job seeker's own action leads when any outcome Fact is shared, so check the Fact's `ownership` before using it). I did not query the database for it.
- Recall question: how many of the "several" discovery calls? One number replaces the vague word.

**E. "...proposed 6 next steps, some of which the team acted on" (ElevenLabs analysis)**

- Weakness: honest, but "some" is vague, and the clause ends on someone else's action.
- Do not edit the words. The edit that helps is a number, and only the job seeker has it: "Which of the 6 were acted on, and how many?" If recalled, it goes in as "estimated" per the hedge rule (and quality-bar O2 says a recalled figure is verified or deleted). Until then the existing wording is the honest ceiling. `resume-bullet-wording-hedges-order-outcomes.md` W4 recorded an earlier Fact (the report reached the CTO as a draft; the results were not known then). The current "some acted on" wording may rest on a later Fact that I did not look up; check it before changing anything.

**F. "Built workflow automation and integrations around the CRM: automatic call follow-ups in Pipedrive, email sent from reps' mailboxes through the Pipedrive and Azure APIs, and Smart BCC email sync"**

- Weakness: a three-item list and no result. It is at the "deliverable" rung.
- Keep, reframe, or cut? It is the only bullet proving workflow automation and integration keywords, so cut is wrong (step 4 of 2.3). Sketch: none that stays inside the words. Recall questions: "Who used the follow-ups and the sync? How many calls or emails ran through them? What did the team do by hand before?" Each answer is a different rung.

**G. "Ran most outbound to the enriched contacts from reps' own mailboxes ..." (front-loading limit)**

- NN/g's first-two-words finding would favour "Ran outbound ...". But "most" is a truth qualifier (D1): deleting it widens the claim. So the first two words stay "Ran most". This is a case where the repo rule beats the style rule, and the bullet is still fine because the next words carry the content.

**H. Leadership: "Led Cultural Core ... and secured Red Bull as an in-kind sponsor"**

- "Led" and "secured" are sole-credit verbs under the ownership ceiling. I did not check the Facts' `ownership` values here. Do not use this line as a verb model until that check is done.

---

## 3. Visual polish for a one-page Resume

### 3.1 What the sources say

| Topic | Guidance | Source (tag) |
|---|---|---|
| **Font** | Easy-to-read, common font. MIT: "Arial, Calibri, or Times New Roman, etc." and for the ATS "Arial, Calibri, Cambria, Georgia, Helvetica, and Times New Roman" and "Avoid colorful, fancy, or stylized fonts". Stanford GSB: "Calibri or Arial". Butterick calls Calibri a "system font" and a flaw in his before-sample, preferring a professional font. A real conflict: the university pages favour common fonts for ATS safety; the typographer favours a non-default font. | MIT checklist and ATS page (Verified, excerpt); Stanford GSB (Verified, excerpt); Butterick "Résumés" (Verified, excerpt, cache 2026-09-22) |
| **Size** | MIT: "between 10 pt and 12 pt"; ATS page "at least 10pt or higher". Stanford GSB: "11 or 12 point" (an alumni page that allows two pages). Butterick: 10-12 point print. | MIT; Stanford GSB; Butterick (all Verified, excerpt) |
| **Line spacing** | Butterick: 120-145% of point size; Word "single" is about 117% and "too tight". He adds: "Line spacing affects the length of a document more than point size. If you need to fit a document onto a certain number of pages, try adjusting the line spacing first." | Butterick "Line spacing" (Verified, excerpt, cache 2026-10-28) |
| **Line length** | 45-90 characters per line, about 65 average; he lists "page margins too small; line length too big" as the first fault of his résumé before-sample. | Butterick "Line length" (Search-only); "Résumés" (Verified, excerpt) |
| **Margins** | MIT: 0.5-1.0 inch. Stanford GSB: "Minimum 0.70". Repo floor: at least 0.5in. | MIT; Stanford GSB (Verified, excerpt); repo W1 |
| **Bold** | Harvard: "Use consistent spacing, underlining, italics, bold, and capitalization for emphasis". Stanford GSB: "Use bold font to highlight either your company or your title, whichever will be more impactful". MIT: boldface and italics for "headers or positions", avoid underlining. Butterick: bold or italic "as little as possible". NN/g: bolding helps the eye focus, but every bolded word competes. | Harvard; Stanford GSB; MIT checklist (Verified, excerpt); Butterick (Verified, excerpt); NN/g (Search-only) |
| **Italic** | Stanford GSB: "Avoid additional formatting like lines, graphics, and italics - unless they help readability." | Stanford GSB (Verified, excerpt) |
| **Bullets** | "Standard bullet points, like traditional round bullet points" for the ATS. Butterick: bullets "big enough to be noticeable, but no bigger"; he likes hollow bullets for subtlety. | MIT toolkit page (Search-only); Butterick "Bulleted and numbered lists" (Verified, excerpt) |
| **Bullet length** | "keeping each statement to 1-2 lines" (MIT); Stanford GSB: "3-4 bullet points of no more than 2 lines each". A Secondary claim goes further: a bullet that spills a word or two onto a second line should be shortened to one line. Not adopted; see `resume-bullet-line-wrapping.md`. | MIT PAR page; Stanford GSB (Verified, excerpt); Inc. via UT Law PDF (Secondary, search-only) |
| **Spacing** | Harvard: "consistent spacing"; Stanford GSB: "White space helps people scan." Butterick (for paragraphs): "use 4-10 points of space between paragraphs" or an indent, not both. Applying that to bullets is Inference. | Harvard; Stanford GSB; Butterick "Summary of key rules" (Search-only) |
| **Alignment** | Left-aligned (Stanford GSB). Centered text sparingly; acceptable for a name or short title (Butterick). | Stanford GSB; Butterick (Verified, excerpt) |
| **Hierarchy** | At most three levels of heading, two is better; emphasise a heading with space above and below first; size increases "just a little"; a heading should not dominate the body. | Butterick "Headings" (Verified, excerpt, cache 2026-10-01); "Résumés" (Verified, excerpt) |
| **Consistency** | Harvard "Be consistent in format and content"; MIT "Are dates clear and consistent? Is format and punctuation consistent?"; Michigan "put job titles, organization names, dates, and locations in the same location each time". | Harvard; MIT; Michigan (Verified, excerpt) |
| **Length** | Both the university pages and the repo say one page for this stage. Butterick says "Avoid density with a second page", but adds "Students, this advice doesn't apply to you. You've only got one page of material." This is a real conflict in the sources; the repo decided one page (`resume-density-and-white-space.md`). | Butterick (Verified, excerpt); MIT checklist (Verified, excerpt) |
| **ATS parse** | Avoid tables, text boxes, columns, headers or footers carrying content, graphics; test by saving as plain text. Greenhouse's own help page lists "tables, headers, and footers", "columned layout", "graphics, photos, or word art" as parse failures. | MIT ATS page (Verified, excerpt); Greenhouse support, updated 2026-03-02 (Search-only; the only vendor page I looked at; Workday, Lever, Ashby not checked) |

### 3.2 What template.tex does now, against the above

Measured on `Navaneeth-Joypal-Resume-I.pdf` (1 page, letter) and read in `resume/template.tex`, 2026-10-29. "Matches" lines are listed so the differences are seen in proportion.

| Item | Template now | Sources say | Verdict |
|---|---|---|---|
| Font | Carlito (Calibri-metric clone), `pdffonts`: Carlito Regular, Bold, Italic embedded | MIT accepts Calibri; Stanford accepts Calibri; Butterick prefers a non-system font | Matches the university advice; differs from Butterick (a taste call, not a rule) |
| Body size | 10pt (`\documentclass[10pt]`); measured line box 9.96pt | MIT 10-12; ATS page "at least 10pt"; Stanford 11-12 | At the floor. Matches MIT; below Stanford's alumni page |
| Contact line and section titles | `\small`: measured section title height 8.97pt, i.e. 9pt | MIT: "at least 10pt or higher" (ATS page); repo W1: type at least 10pt | **Below the repo's own floor.** The template comments say the 9pt was a parser-spacing choice (`\ParserSpace`). A trade-off: ask the job seeker whether to take the 9pt up to 10pt and re-run the parse check |
| Line pitch | Measured 11.716pt between consecutive lines = 117% of 10pt (`\linespread{0.98}` on Carlito) | Butterick 120-145%; Word "single" 117% is "too tight" | **Slightly under Butterick's floor.** Raising to 120% (12.0pt) adds 0.28pt a line; across about 48 body lines that is about 13.6pt, a bit over one line of height (Inference, arithmetic from the measured pitch) |
| Line length | Bullet lines measure 116-129 characters in `pdftotext -layout` (includes indent and bullet), text width 7.5in | Butterick 45-90 | **Over Butterick's range by about a third.** It is the usual result of 0.5in margins; MIT allows 0.5-1.0in. Narrowing it costs lines the one-page rule does not have to spare without cuts |
| Margins | 0.5in | MIT 0.5-1.0; Stanford GSB at least 0.70; repo at least 0.5 | At MIT's and the repo's floor; below Stanford |
| Bullet mark | Standard solid round `\textbullet`, same size as text | MIT toolkit: standard round bullets; Butterick: subtle, hollow if you like | Matches the ATS advice; Butterick's preference is aesthetic |
| Bullet length | Mostly 2 lines. A few second lines are short (their right edge at 145-267pt against about 570pt for a full line) | MIT 1-2 lines; Stanford GSB max 2 lines | Matches; short last lines are in `resume-bullet-line-wrapping.md` |
| Space between bullets | 0pt; measured pitch is the same inside a bullet and between bullets (11.716pt). 4pt between entries | Harvard "consistent spacing"; Butterick 4-10pt between paragraphs, or an indent | **Bullets are told apart by the hanging indent only.** Adding 1.5pt after each of the 15 bullets would cost about 22pt, near two lines (Inference, arithmetic) |
| Bold | Whole entry line bold: `\textbf{org | title | dates}` | Stanford: bold company or title; Butterick: bold as little as possible; Butterick's own fault: "key information, the where and when, is buried" | **Bolds dates as well as names.** Changing it touches the item gaps that pdf.js and Xpdf parsers rely on (see the template comment on `\EntryHeader`); a re-parse check is needed |
| Italic | Degree line in `\itshape` | Stanford: avoid italics unless they help readability | Minor; one line per school |
| Section titles | Grey bar `gray 0.85`, small caps, 9pt, bold, full text width, rule under | Butterick: "Headings and gray boxes are too large relative to body text" (a fault in his sample) | The heading text is smaller than body (9 vs 10pt). Whether the full-width grey bar "dominates" is a visual call for the job seeker |
| Alignment | Left-aligned, ragged right, hyphenation off | Stanford: left-aligned; MIT ATS: broken words can miss keywords | Matches. Ragged edge is a stated price of no hyphenation |
| Name and contact | Centered, name `\Large` | Butterick: centered acceptable for a name | Matches |
| Colour | Black text, one grey fill | Inc. via UT Law: "black text... clean, simple, and consistent" (Secondary) | Matches |
| Length | 1 page, `Pages: 1` | University pages: 1 page; Butterick: use a second page | Conflict between sources; repo decision stands |
| Hierarchy tiers | Name, section bar, entry line, bullets | Butterick: three heading levels at most | Within the limit |
| Dates | Inline after the title between bars, not right-aligned | Many templates right-align dates | Deliberate, for parsers (template comment, measured 2026-09-29 and 2026-10-06) |

### 3.3 The six differences worth a decision, ranked by effort

1. Take the contact line and section titles from 9pt to 10pt (repo's own floor): small, needs a parse re-check.
2. Add 1.5-2pt between bullets: costs about two lines; an alternative is cutting the weakest bullet (D4).
3. Raise line pitch toward 120%: costs about one line.
4. Unbold the dates on entry lines: touches parser-sensitive spacing.
5. Narrow the text block (margins toward 0.7in): costs about 6% more lines (Inference: 0.4in of 7.5in).
6. Remove italic from the degree line: trivial, cosmetic.

I did not test any of these. Each changes the one-page fit. The repo's layout tests (`resume/layout.test.ts`) and the verify step are the way to check one.

---

## 4. A checklist to judge a bullet yourself

Read one bullet at a time. Say yes or no. Each item names where it comes from.

**A. Is it complete?** (MIT PAR; Michigan Bullet Plus; Bock)

1. Does it start with a past-tense verb that names what I did? (MIT checklist)
2. Does it say how, or with what, or for whom? (a tool, a method, a team size, a recipient) (Michigan; Stanford "size and scope")
3. Does it say what came of it, at some rung: a change, use, a count of what was produced, a speed against a baseline, or the deliverable and its status? (quality-bar P2)
4. If there is no number, is there a real count anyway (people, records, accounts, months)? (wording.md "Quantifying the result")
5. Does a number say what it counts out of? ("61 of 132") (O2)

**B. Is it solid?** (honesty, from SKILL.md and quality-bar)

6. Can I point to a Fact for every claim in it? If not, the missing part is a recall question.
7. Is every approximate number hedged right before it ("about", "an estimated")?
8. Is every join true? "By", "resulting in", "-ing" claim a cause. If I cannot prove the cause, use ";" or "which ended in".
9. Would deleting any phrase make the claim bigger? If yes, it stays (D1).
10. If anyone else shared the result, does my verb leave room for them? ("led", "drove", "closed", "secured" claim sole credit.)
11. Do I have a vague word where a count belongs: "some", "several", "most", "various"? Replace with a count, or leave it and ask.
12. Does it end on its result or its evidence, and not on "used" or a duty? (O2; wording.md endings)

**C. Does it read well?** (Harvard, Stanford, NN/g, Purdue)

13. Do the first two words carry the point? (Stanford; NN/g, a web finding applied to a page)
14. One idea, not two glued by "and"? If two, split or merge by what each proves (C1).
15. Do the verbs across the Entry differ, but in the same form? (parallel, past tense)
16. Is it 1-2 lines, with the last line not a one- or two-word fragment? (MIT; line-wrapping research)
17. Would a stranger who has never heard of the tool understand it? (Harvard: "express not impress")
18. Is there a filler word I can cut without changing the claim? (MIT: vague language)

**D. Does it look right on the page?** (Harvard, MIT, Butterick, Stanford)

19. Same position and style for every employer, title and date line? (Harvard; Michigan)
20. Bold on the one or two things I most want seen, not on everything? (Butterick)
21. Do all bullets use the same mark and indent? (Harvard)
22. Is there a clear gap between sections and between entries? (repo W1; Stanford "white space")
23. Does the PDF copy out as plain text in order, with no missing words? (MIT: test by saving as .txt)

**How to use it.** Score A and B first. A bullet that fails 3 or 6 is a recall question, not a rewrite job. A bullet that passes A and B but fails C is a polish job and needs no new Fact. D is for the whole page, once.

**The 10-second test (Inference, from the above).** Cover everything but the first four words and the last four. Can you tell what was done and whether anything came of it? If the last four are a tool name or "reviews", the bullet ends on an activity.

---

## 5. Open items for the job seeker

Recall questions raised above (none answered here; each needs a Fact before a word moves):

1. Pipedrive dashboards: which stages were stuck, how many deals, what changed after the fixes?
2. Email threads: how many of the "several" became discovery calls?
3. ElevenLabs next steps: how many of the 6 did the team act on?
4. CRM automation: who used the follow-ups and sync, and how many ran?
5. Amazon listings: are the 10+ listings the ones whose titles used the ranked keyword list?

Layout decisions for the job seeker (section 3.3): 9pt to 10pt on the contact line and section titles; space between bullets; line pitch; bold on dates; italic on degrees.

## 6. Gaps in this research

- No ATS vendor other than Greenhouse was checked; the other ATS claims rest on MIT, a university page.
- NN/g's eye-tracking is on web pages. I found no Resume-specific study of first-two-words reading; the transfer is Inference.
- Butterick's line-length range was read in search excerpts only; the point-size and line-spacing pages were fetched.
- No primary source defines "impact statement" or the "so what" test; they are labelled Folk.
- Full-page reads were not done: the fetch tool returns excerpts, and several pages returned only the parts the tool judged relevant. Where a rule matters (MIT's 1-2 lines, Stanford's 2 lines) the quoted words are on the fetched text.
- The Facts' `ownership` and `basis` values for the bullets in section 2.5 were not re-queried; the sketches rely on the earlier research files for them.
- Not tested: any layout change in 3.3.

## Sources

Dates are the fetch tool's cache date; today is 2026-10-29.

Verified (excerpt):
- MIT CAPD, "Resumes: Writing about your skills" (PAR, 1-2 lines, quantity), https://capd.mit.edu/resources/resumes-writing-about-your-skills/ (cache 2026-10-28).
- MIT CAPD, "Resume checklist and worksheet", https://capd.mit.edu/resources/resume-checklist/ (2026-10-16).
- MIT CAPD, "Make your resume ATS-friendly", https://capd.mit.edu/resources/make-your-resume-ats-friendly/ (2026-10-26).
- Harvard FAS Mignone Center, "Guide to Creating a Strong Resume", https://careerservices.fas.harvard.edu/resources/create-a-strong-resume/ (2026-10-28).
- UC Davis Career Center, "Accomplishment Statements", https://careercenter.ucdavis.edu/resumes-and-materials/resumes/accomplishment-statements (2026-10-26).
- Princeton Center for Career Development, "Accomplishment Statements", https://careerdevelopment.princeton.edu/advanced-degree-resume-guide/accomplishment-statements (2026-10-15).
- Stanford GSB, "Resumes & Cover Letters", https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes (2026-10-19). An alumni page; allows two pages.
- University of Michigan Career Center, "Resume Resources" (Bullet Plus), https://careercenter.umich.edu/article/resume-resources (2026-10-17).
- Laszlo Bock, "My Personal Formula for a Winning Resume", LinkedIn, 2014-09-29, https://www.linkedin.com/pulse/20140929001534-24454816-my-personal-formula-for-a-better-resume/ (cache 2026-05-13).
- Butterick's Practical Typography: Résumés https://practicaltypography.com/resumes.html (2026-09-22); Line spacing https://practicaltypography.com/line-spacing.html (2026-10-28); Point size https://practicaltypography.com/point-size.html (2026-10-11); Bold or italic https://practicaltypography.com/bold-or-italic.html (2026-10-13); Bulleted and numbered lists https://practicaltypography.com/bulleted-and-numbered-lists.html (2026-10-25); Centered text https://practicaltypography.com/centered-text.html (2026-10-02); Headings https://practicaltypography.com/headings.html (2026-10-01); Page margins https://practicaltypography.com/page-margins.html (2026-10-19).

Search-only (excerpt seen in a search result, page not fetched):
- Butterick, Line length https://practicaltypography.com/line-length.html; Summary of key rules https://practicaltypography.com/summary-of-key-rules.html; Typography in ten minutes https://practicaltypography.com/typography-in-ten-minutes.html.
- NN/g: First 2 Words https://www.nngroup.com/articles/first-2-words-a-signal-for-scanning (2009-04-06); F-shaped pattern https://www.nngroup.com/articles/f-shaped-pattern-reading-web-content-discovered (2006-04-17); Presenting bulleted lists https://www.nngroup.com/articles/presenting-bulleted-lists/ (2017-04-09); How People Read Online https://www.nngroup.com/articles/how-people-read-online (2020-04-05). Web readers, not Resumes.
- Purdue OWL, Parallel Structure, https://owl.purdue.edu/owl/general_writing/mechanics/parallel_structure.html; Australian Government Style Manual, "Parallel structure for lists", https://www.stylemanual.gov.au/style-manual-resources/government-writing-handbook/editors-tips/parallel-structure-lists (2024-12-19).
- MIT CAPD, "Career toolkit: Crafting an effective resume" (PAR; standard round bullets), https://capd.mit.edu/resources/career-toolkit-crafting-an-effective-resume/ (2025-01-06). MIT CAPD STAR page, https://capd.mit.edu/resources/the-star-method-for-behavioral-interviews.
- Johns Hopkins Carey, "Resume Power Bullets" (STAR applied to bullets), https://carey.jhu.edu/sites/default/files/2019-09/Resume_Power_Bullets.pdf (2017).
- UTSA, "How to Write Bullet Point Phrases" (CAR), https://careercenter.utsa.edu/resources/_documents/writing-resume-bullet-points.pdf (2023-11-02).
- Wellesley Career Education, "How to Write Effective Resume Bullets" (PAR as Problem-Action-Result), https://careereducation.wellesley.edu/resources/how-write-effective-resume-bullets.
- Greenhouse Support, "Unsuccessful resume parse", https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse (updated 2026-03-02).
- Harvard resume bullet template PDF, https://cdn-careerservices.fas.harvard.edu/wp-content/uploads/sites/161/2024/07/resume-bullets.pdf (2024-07-10).

Secondary:
- Inc. via UT Law PDF, "Google Recruiters Say Using the X-Y-Z Formula...", https://law.utexas.edu/wp-content/uploads/sites/44/2020/09/Google-Recruiters-Say-Using-the-X-Y-Z-Formula-on-Your-Resume-Will-Improve-Your-Odds-of-Getting-Hired-at-Google-_-Inc.com_.pdf (2020-09-22). Source of the "shorten a bullet that spills a word onto a second line" advice, and of "black text".
- Business Insider, Bock's formula, https://www.businessinsider.com/google-exec-gives-key-to-perfect-resume-2014-9 (2014-09-30). Auburn Harbert College blog on Bock, https://www.harbert.auburn.edu/blogs/school-of-accountancy/better-resume-formula.html.
- Wikipedia, Situation, task, action, result, https://en.wikipedia.org/wiki/Situation,_task,_action,_result.

Repo (read this session): `.claude/skills/yaarjoy-navi-write/SKILL.md` (Honesty rules), `wording.md`, `quality-bar.md`; `resume/template.tex`; `data/resumes/current/Navaneeth-Joypal-Resume-I.pdf`; and the research files named near the top.
