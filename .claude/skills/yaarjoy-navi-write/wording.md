# Wording

How a Sent Document's sentences read, whether they're Bullets or
paragraphs. Whether a claim is *allowed* is the Honesty rules in `SKILL.md`.
This file governs whether it *reads well*. It's a living reference: change
it only when asked, or when you have a specific reason to think it's stale.
Re-deriving it per Document risks two Documents following contradictory
advice.

## Diagnostic, not a target

Every rule here catches a real failure mode: a hedgy verb that undersells, an
unquantified result that gets skimmed, a run-on line. None of it is a score
to push higher once a sentence already reads naturally, honestly and
specifically. When a rule and natural readability pull apart, readability wins
unless the rule catches a concrete failure.

## The Bullet formula: XYZ

**"Accomplished [X], as measured by [Y], by doing [Z]"**: the result, the
number that measures it, and the action that produced it. ("Increased sales
by 25% by launching a new B2B channel.") PAR (Project → Activity → Result) is
the same three ingredients in another order. Which verb leads is the rule
below.

- Open with an action verb from the bank below.
- 1–3 lines (H4, #1071).
- No first-person pronouns (a Resume; letters and messages are first person).
- Active voice: "shipped projects ahead of schedule".
- State what changed, not what the role covered.
- Vary the opening verb across one Entry's Bullets.

## Which verb leads

Both formulas open with an action verb. Choose by the outcome's Facts:
- **Build first (default)**: the job seeker's action and its tools lead,
  and the outcome follows in the same clause or the next, so the Bullet
  ends on it ("Built a waterfall enrichment in Clay, Hunter and Claude Code
  that turned 7,670 projects into 634 contacts"). Recruiters skim each
  Bullet's opening words for the work done (the job seeker, 2026-11-13,
  adopting ApplyBuddy's review of the #765 drafts).
- **Result first**: only when the result is the story and every outcome
  Fact is `solo` with an exact, documented number that a Fact ties to the
  action. Open with the outcome verb (Converted, Removed, Cut) and put the
  build in a "by" clause in the same sentence.
- **Shared outcome**: when any outcome Fact is `collaborated` or
  `contributed`, the job seeker's own action leads. The outcome follows in
  a plain clause using the Fact's own verb ("which led to", "drew") and
  names who held or closed it ("for the sales team"). "Contributing to" is
  the second choice. "Supporting" takes a person or team as its object
  ("supporting the reps"), never an outcome. Never open on "Contributed
  to", "Supported", "Helped" or "Assisted", and never put a sole-credit
  verb (Generated, Booked, Drove, Closed) over a shared outcome Fact.

Before a Bullet is final, list each outcome Fact's `ownership` and its
number's `precision` and `basis`, and for each verb in a series ask
whether it is true of the subject on its own. The outcome stays in the
Bullet either way (Quality bar R3). Source:
`docs/research/resume-master-bullet-order-and-credit.md`, adopted with
Base Resume v4o, approved by the job seeker on 2026-10-06 (issue #68). It
replaces W2 from `docs/research/resume-bullet-wording-hedges-order-outcomes.md`.
Reverses #68's result-first default (2026-11-13): build first is the
default; the shared-outcome rule stands.

## Endings, hedges and joins

From `docs/research/resume-links-and-status-labels.md`, confirmed by the
job seeker on 2026-09-30. Readers stress what ends a sentence, so a Bullet
ends on its result or the evidence for it.
- **Hedges go before the number** ("about 1,500", "about 3 hours",
  "roughly 1-2 weeks"), never as a tag after the claim. A Resume never says
  "estimated" or "recalled" (Quality bar H6, #1043).
- **Brackets**: at most one pair per Bullet, and only for a gloss ("the CRM
  (Pipedrive)"). Scale and evidence go into the sentence: "across 45 runs
  with no logged errors".
- **Joins claim a cause.** "By…", "resulting in" and a participle ("…,
  completing…") say one thing produced the other: use them only when a
  Fact records it. Otherwise "; …" or "which ended in…". Every verb in a
  series must be true of its subject: the tender system didn't write bids.
- **Qualifiers sit beside what they limit**, never parked at the end after
  a semicolon. A team-size qualifier that limits a run of numbers leads the
  sentence, so it covers the verb and every number after it ("With 1 other
  intern, prospected 150 new B2B accounts…, setting 22 meetings…").
  Source: `docs/research/resume-master-disclosures.md`, conflict 5,
  approved with v4o on 2026-10-06.
- **Funnels run in the order they happened**: 150 prospects, 22 meetings,
  13 sample requests, 2 orders.
- **A percentage names its base** when a Fact records it ("about 30% of
  all organizations").
- **Characters**: numerals for every count ("2 interns"), a hyphen for
  ranges, no em dashes.

## Truth qualifiers

Moved unchanged from the Quality bar (#1045): they guard what a claim
says, not how the page reads. From `docs/research/resume-density-and-white-space.md`,
confirmed by the job seeker on 2026-09-28 (#63).

- **D1. Qualifier test.** A phrase is a *truth qualifier* when deleting it
  widens the claim's scope, role, certainty or precision ("about", "as one
  of two interns", "with the director's confirmation"). Delete it and reread
  against the Fact: if the Bullet now claims more, it stays, in every build.
- **D4. Cut a Bullet, not a qualifier.** When space is short, drop the
  weakest whole Bullet before shortening any Bullet past D1.

## Spelling

Every Sent Document uses US spelling, a Resume in both market versions:
Analyzed, Organized, prioritized. The job seeker, 2026-09-29 (issue #68,
W5), and on extending it past Resumes: "yes, US spelling applies beyond
Resumes".

## Wording a Requirement translation

Lead with the category the posting would recognize ("CRM", "data enrichment"),
and keep the literal tool or method in the same sentence's specifics. The
category frames the claim and the real name stays. Give each Fact the
translation sweeps in its own Bullet by default. Fold two into one Bullet's
"how" clause only when they show the same competency from the same angle,
and would otherwise read as one point split across lines.

## Capability-level wording

A noun may name the parent activity of a done Fact (the level above the
task: "CRM data quality" for a dedup Fact) in the Summary's role noun or
things built, in a Bullet's object, or in a Skills label, when all four hold:

1. A cited Fact is a plain example of that activity, so a reader who asks
   for one can be given it.
2. The noun is no job title and trips no Claim limit.
3. The sentence keeps its context ("for a 4-person B2B sales team"): the
   same task words name different work elsewhere.
4. It is no technical-sales term (demo, discovery, proof of concept, RFP,
   technical win) unless a Fact shows that task.

A neighbouring function (RevOps systems, marketing-ops data) may be named on
the Resume when the cited Facts cover that function's scope. Without that
cover it is named only in a Cover letter, LinkedIn About, Outreach message or
Form answer, as the same work in another setting, with its limit stated: "I
built the CRM data cleanup for a sales team; the same work applies to <their
function>, though I haven't owned <the part I haven't done>."

Source: `docs/research/resume-summary-adjacent-capability.md` (the adjacency
ladder, sections 1 and 4); the job seeker, 2026-10-30 ("D1-D5 yes", D1-D5
being that research file's decisions, not the Truth qualifiers D1 and D4 above).
Reversed for the Resume by #773: the job seeker, 2026-11-05, "4 U1" (#771)
and "yes to all".

## Coherence

- **Within one Entry**: each Bullet covers a distinct skill or competency
  (leadership beside analysis), not one accomplishment restated with a new
  verb. Order them by the Job's stated priorities, or by this file's verb
  categories when there's no Job. Your own sense of what sounds impressive
  doesn't set the order.
- **Across the whole Resume**: read all the surviving Bullets together. They
  should spread across technical, ownership/leadership, collaboration,
  analytical and communication, rather than repeating one note in
  different Entries. This is a coherence check, not a quota. Every Bullet
  still rests on a real Fact.

## Solo work

State what was done, and let the verb carry the ownership. Every Document,
Sent or Private, leaves out that the work was done alone: no "solo", "alone",
"single-handedly", "independently", "sole", "by myself" or "on my own", even
when the cited Fact's `ownership` is `solo`. `verify` reports it as
`solo-wording`. The job seeker, 2026-09-28: "i dont want my resume or
anywhere in futre writing globe about myself saying i did it solo".

## Quantifying the result

In order of preference:
1. a money figure
2. a percentage or scale of change
3. a raw scope figure (team size, dataset size, span), even with no
   before/after

When no real metric exists, state the real scope, or name the deliverable
itself as the result. Always give a real count where you'd reach for "various",
"multiple" or "several".

## Character-signaling entries

A Leadership & Activities entry admitted for its trait
or recognition (`resume.md`, hold-back paths) is one line: the activity, the
role, and one clause glossing what the program is. Its credibility comes from
the activity's own reputation, and a forced metric reads as padding. An entry
that genuinely answers a Requirement still gets full XYZ.

## Action verb bank

Pick the category that matches the skill actually shown.

**Management:** Administered, Analyzed, Assigned, Chaired, Consolidated, Contracted, Coordinated, Delegated, Developed, Directed, Evaluated, Executed, Organized, Oversaw, Planned, Prioritized, Produced, Recommended, Reorganized, Reviewed, Scheduled, Supervised

**Financial:** Administered, Allocated, Analyzed, Appraised, Audited, Balanced, Budgeted, Calculated, Computed, Developed, Managed, Planned, Projected, Researched

**Communication:** Addressed, Arbitrated, Arranged, Authored, Co-authored, Collaborated, Corresponded, Developed, Directed, Drafted, Enlisted, Formulated, Influenced, Interpreted, Lectured, Mediated, Moderated, Negotiated, Persuaded, Promoted, Proposed, Publicized, Reconciled, Recruited, Spoke, Translated, Wrote

**Research:** Clarified, Collected, Critiqued, Diagnosed, Evaluated, Examined, Extracted, Identified, Inspected, Inspired, Interpreted, Interviewed, Investigated, Organized, Reviewed, Summarized, Surveyed, Systemized

*Diagnosed, Examined, Inspected and Investigated claim hands-on or
experimental work: use them where that happened. For literature review and
synthesis, use Critiqued, Extracted, Interpreted, Reviewed, Summarized,
Authored or Synthesized.*

**Technical:** Assembled, Automated, Built, Calculated, Computed, Designed, Devised, Engineered, Fabricated, Maintained, Operated, Pinpointed, Programmed, Remodeled, Repaired, Solved

**Teaching:** Adapted, Advised, Clarified, Coached, Communicated, Conducted, Coordinated, Developed, Enabled, Encouraged, Evaluated, Explained, Facilitated, Guided, Informed, Instructed, Lectured, Persuaded, Set goals, Stimulated, Taught, Trained

**Creative:** Acted, Conceptualized, Created, Customized, Designed, Developed, Directed, Established, Fashioned, Illustrated, Instituted, Integrated, Performed, Planned, Proved, Revised, Revitalized, Set up, Shaped, Streamlined, Structured, Tabulated, Validated

**Helping:** Assessed, Assisted, Clarified, Coached, Counseled, Demonstrated, Diagnosed, Educated, Facilitated, Familiarized, Guided, Inspired, Motivated, Participated, Provided, Referred, Rehabilitated, Reinforced, Represented, Supported, Taught, Trained, Verified

**Detail/Clerical:** Approved, Arranged, Catalogued, Classified, Collected, Compiled, Dispatched, Executed, Filed, Generated, Implemented, Inspected, Monitored, Operated, Ordered, Organized, Prepared, Processed, Purchased, Recorded, Retrieved, Screened, Specified, Systematized

**Accomplishment (result-forward):** Accelerated, Achieved, Attained, Completed, Conceived, Convinced, Discovered, Doubled, Effected, Eliminated, Expanded, Expedited, Founded, Improved, Increased, Initiated, Innovated, Introduced, Invented, Launched, Mastered, Originated, Overcame, Overhauled, Pioneered, Reduced, Resolved, Revitalized, Spearheaded, Strengthened, Transformed, Upgraded

**Modern/senior-leaning:** Orchestrated, Mobilized, Mentored, Optimized, Enhanced, Partnered, Liaised, Aligned, Conveyed, Advocated. These skew senior: use them on later, responsibility-heavy Experiences. "Synergized" reads as a cliché to recruiters; pick another.

The sole-credit verbs in this bank (Spearheaded, Negotiated and others) still
answer to the ownership ceiling in `SKILL.md`.

## Before a sentence is final

- Opens with an action verb (a Bullet), build or outcome as above, and
  ends on its result.
- US spelling.
- Active voice, and specific: a real count, never "various".
- Quantified where a real metric exists, and never invented.
- 1–3 lines (H4, #1071).
- Its verb and its point aren't repeated by another Bullet in the Entry.
- Its ownership matches what the cited Fact's `ownership` says, or, for a
  line resting on Line evidence, the record's `ownership` (#815).

## Sources

Trimmed from `/f/resume/STANDARDS.md` (wayfinder issue #45: MIT CAPD,
Dice.com, the Google XYZ formula, Oxford Careers Service). Translation
wording: Gick & Holyoak (1983), Levashina & Campion (2007), Neffke & Henning
(2013); see ADR 0001. Character-signaling: Roulin & Bangerter (2013), Rivera
(2012); see ADR 0002. Outlier recognition: Jared Redick via Monster.com; see
ADR 0003. Whole-Resume coherence: no weighted rubric was found in research,
so it stays a coherence check rather than a score.
