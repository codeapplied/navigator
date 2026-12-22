# Wording

How a Sent Document's sentences read, whether they're Bullets or
paragraphs. What a claim says rests on the Scenario method in `SKILL.md` (#1134).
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
by 25% by launching a new B2B channel.") XYZ has a measure and a method but
no slot for the situation; PAR (Project → Activity → Result) has a project
slot but no measure (#1166, correcting "the same three ingredients"). A
Bullet takes the measure from XYZ and, when the reader can't infer it, the
situation from PAR as a clause in the middle, never as the lead.

- Open with the action verb, from the bank below (#1166, reversing #1134 D2's "no verb rule"; the job seeker, 2026-12-17: "verb-first").
- 1–2 lines preferred, 3 at most (H4, #1071; `verify` still enforces the 3).
- No first-person pronouns (a Resume; letters and messages are first person).
- No semicolons or colons inside a Bullet. A link word ("turning", "so", "by") joins the action to its result.
- Active voice: "shipped projects ahead of schedule".
- State what changed, not what the role covered. Where no change is recorded, state what was made and who uses it, and claim no outcome (#1166).
- One main result per Bullet; a second result is another Bullet or is cut.
- The situation folds into the middle: "Built a contact-finding pipeline … turning 7,670 projects nobody was calling into 634 CRM contacts", not "Sales had a project list and no one to call; I built …".

## Results on the page, stories for the interview (#1241)

The job seeker, 2026-12-22: "some stories are meant to be left for interviews. not everything should be in resume. the resume will show the achievements and then whoever reads the resume will get the story when they ask how, what did i do, why it happened". A Bullet states the achievement and its measure, and the how and why wait for the interview. This narrows the Z of XYZ to one short clause (it does not reverse #1166). It binds every change to a Resume, not only the one that asked.
- **Keep**: the result, its scale or measure, and any truth qualifier (D1).
- **Leave off**: lists of examples in brackets, the steps taken, a tool's inner detail, and the reason it happened. A reader who wants them asks.
- **A result outranks a scope figure**: "caught 145 wrong websites of 437" over "checked 437 websites". When the Portfolio holds the result, print it.
- **Before cutting a detail**, check it is not the only proof of a claim in the top line. If it is, keep one clause of it.
- **Each detail cut is kept for the interview**: add it to that Experience's Story card (a Private Document, `SKILL.md`, Kinds), so the job seeker can tell it. Tell the job seeker which details went where.
- A Cover letter or Form answer may tell one story. The Resume does not.

## Which verb leads

Every Bullet opens on its action verb (#1166, reversing #1134 D2's "no fixed
pattern and no verb rule"; the job seeker, 2026-12-17: "verb-first"). Claude
still picks which verb per Bullet (#1134 D2 holds for that choice, retiring
#1010 D21's repeated-verb rule and the build-first, result-first and
shared-outcome order). The job seeker, 2026-12-07: "You will decide the verb
where the sentence will be meaningful ... Nothing should be narrowed down and
constrained for mediocre results." What stays is craft, not a gate: recruiters
skim a Bullet's opening words for the work done, a Bullet ends on its result or
the evidence for it (Quality bar R3), and every verb in a series is true of its
subject. A shared outcome names who held or closed it. Two Bullets of one Entry
may share a context when their actions differ (D4).

## Endings, hedges and joins

From `docs/research/resume-links-and-status-labels.md`, confirmed by the
job seeker on 2026-09-30. Readers stress what ends a sentence, so a Bullet
ends on its result or the evidence for it.
- **No hedge words** (#1166, reversing the 2026-09-30 "hedges go before the
  number"; the job seeker, 2026-12-17). A Resume never prints "about",
  "approximately", "roughly", "at least", "over", "nearly", "more than",
  "under", "~", "estimated" or "recalled". An estimated figure is rounded to the
  nearest round number and printed plain ("3 hours", "1,500"); where a plain
  figure would claim too much, use another construction (a ratio, "1,500 of
  5,100"). "500+" and ranges ("1-2 weeks") are allowed. The Fact keeps its
  `approx` precision; the rounding happens when the line is printed.
- **Vague quantifiers and soft claims** (#1166; `docs/research/resume-vague-outcome-statements.md`;
  the job seeker, 2026-12-17, "similarly not just this scenario"). "some", "several",
  "various", "many", "multiple", "a number of" and "a few" are hedge words where a count is
  known or can be looked up: write the count, or change what the line claims.
  "Some of which were acted on" is out. Name the owner of a result (a person, role, team or
  the candidate, never "the company"). When adoption is unknown, state what was counted and
  who received it, and claim no outcome; when it is known, give the pair and its source
  ("Recommended 6 fixes; the team shipped 3"). "helped", "supported" and "assisted" only for
  true support work, with the candidate's own named piece beside them.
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
- **A percentage names its base** when a Fact records it ("30% of
  all organizations").
- **Characters**: numerals for every count ("2 interns"), a hyphen for
  ranges, no em dashes.

## Truth qualifiers

Moved unchanged from the Quality bar (#1045): they guard what a claim
says, not how the page reads. From `docs/research/resume-density-and-white-space.md`,
confirmed by the job seeker on 2026-09-28 (#63).

- **D1. Qualifier test.** A phrase is a *truth qualifier* when deleting it
  widens the claim's scope, role, certainty or precision ("as one
  of two interns", "with the director's confirmation"). Delete it and reread
  against the picked scenario: if the Bullet now claims more, it stays, in every build.
  Hedge words are not qualifiers any more (see "No hedge words", #1166).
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

## Two readers: plain words, the field term beside them (#1230)

A Resume is read top to bottom by a recruiter, a founder and an expert, and
none of them may stop at a word. This is standing: every rebuild follows it,
not only one (widens #1046 D8, "for this rebuild"). It changes words, never
Facts, numbers or claims (#1230 D2). The job seeker, 2026-12-21: "after reading
the resume ... they can understand completely from top to bottom ... even the
recruiters, even the business organization, even the CEOs", and "I pointed out
on the choice of words. vocabulary. sentence construction."

- **A term a non-expert would not know** keeps its name, with a plain gloss
  beside it at first use, when the posting lists it (#1184 keeps the field's
  vocabulary: "if I know how to spell apple, dont you think I know how to spell
  ball"). When the posting does not list it, plain words replace it. The gloss
  is the one allowed bracket pair of the Bullet, or a short apposition.
  "Sorted leads by fit and BANT (budget, authority, need, timing)", not "scored
  leads on BANT".
- **No noun strings.** Three nouns in a row ("full-cost floor model", "error
  class validation rule") become a verb and its object: "worked out the lowest
  price that covers all costs".
- **No hidden verbs.** "Did an audit of" is "audited"; "did the enrichment" is
  what the enrichment did.
- **No reference to something not on the page.** "The flags", "the output", "the
  providers" and "those leads" name nothing a reader has seen: say what they
  were ("each mistake the sales director flagged", "4 data tools").
- **Say what the thing does** before what it is called: "a tool that finds public
  tenders (buying notices)", not "a tender discovery system".
- **Sentences**: real verbs, one idea per sentence, a second short sentence
  beats a long chain of "that" and "with" clauses.
- **Check**: read the Bullet as someone outside the field. Where they would
  stop, replace or gloss; where an expert would wince at the plain word, keep
  the field term beside it.

## Sounding serious in every message and document (#1232)

For every message and Document, not the Resume alone: an email, a LinkedIn
note, a reply, a Form answer, a Cover letter. A reader decides "serious or
casual" from the words. The job seeker, 2026-12-22: "You need to make the
person who reads it that i am a serious person. Serious meaning, to work with
me- in the sense if i give my word that i will do, i will get it done sorta."
Rules 1 to 10 were adopted on "Adopt rules 1-10" (#1232 D1). They change
wording only, never a Fact or a claim. Evidence and the full table of cases:
`docs/research/writing-register-by-case.md`.

**Judge each case; the ten are defaults.** The job seeker, 2026-12-22: "its
everywhere on case to case bases", and "you will be me but an advanced version,
an expert of me. You will not be exactly like me." Claude writes as an expert
would for this reader, and does not look up a flat rule. Before writing, answer
four questions, then pick the register (Halliday: who, what, which channel;
Brown and Levinson: the more power the reader holds and the bigger the ask,
the more careful the words):
1. **Who reads it, and what do they hold over the job seeker?** A stranger, a
   hiring manager and a friend get different registers.
2. **How big is the ask?** A small ask lets the words be lighter; a big one
   needs plain words and an easy no.
3. **Which channel?** Writing hides tone (Kruger 2005), so seriousness rides on
   checkable content (a date, a number, a named action). A call or a video can
   carry more warmth.
4. **What does the reader do next with it?** Plan around a promise, decide on a
   claim, or simply reply. Write for that.

A default bends when the case gives a reason, and the reason is stated in one
line to the job seeker with the draft ("their posts are playful and the ask is
small, so one light line stays"). A default is dropped only when it works
against the goal above: the reader believes the job seeker keeps their word.

Evidence tags: **Verified** (the source was fetched and its words read),
**Search-only** (seen in a search excerpt, not fetched), **Secondary** (a blog,
coach or career-office opinion), **Inference** (reasoning from the sources, no
study found). Almost every study measured ratings by students or online raters,
never a reply, interview or hire. Rules 1, 3, 5, 6 and 10 rest on inference or
opinion, and the one-day limit in rule 2 is inference too; no study tested
them. Treat them as a plain default, not as proven.

| # | Default | Evidence |
|---|---|---|
| 1 | A commitment names the action, the owner, a date with time zone, and a condition when one exists: "I will send the file by Friday 5 pm IST. If the data is late, I will tell you by Thursday." | Inference. No study found on a dated promise against "I'll try"; blogs only (Secondary). The condition is not a hedge: the hedge ban above ("No hedge words", under Endings, hedges and joins) is about numbers on a Resume |
| 2 | Reply within one working day. When the full answer needs longer: "received, full answer by <date>" | Kalman and Rafaeli 2011, Verified (abstract): managers rated candidates by reply delay of 1 day, 2 weeks or silence. The one-day limit is Inference (a 24-hour norm, Search-only) |
| 3 | Name the reader. Lead with the point | Wesleyan career centre, Verified, on "Dear Sir/Madam"; other offices Search-only; offices disagree on formality. Leading with the point is Inference |
| 4 | Own a mistake in three parts: what went wrong, what was done about it, what happens next and when. One "sorry" at most | Kim et al. 2004, Verified (abstract): trust repaired better when a competence lapse was apologised for. Scenario study, students. The three parts are Inference (Lewicki 2016, Search-only) |
| 5 | State a limit as a fact ("I have not used X in production"), never as a hedge | Hedges and hesitations lowered credibility ratings in mock courts and student samples (Erickson, Hosman, Holtgraves; Search-only). None tested a job message. The honesty rule is the job seeker's |
| 6 | Warmth is one plain sentence with a reason | Inference, from Kruger 2005 (below) and Kumar and Epley 2018 (Search-only): the reader does not hear tone, so warmth is carried in words |
| 7 | No exclamation marks, emoji, sarcasm or jokes in a first contact, an application, or a message to someone who decides. Bends for a reader whose own posts are playful and whose ask is small: one light line, shown to the job seeker first (the outreach skill's Voice list); never sarcasm | Smileys lowered rated competence in a 2023 preregistered exact replication, N = 847 (Verified); Kruger et al. 2005 (Verified): over email people predicted 89.3% tone accuracy and got 62.8%. Mixed evidence on a single mark; none tested a stranger or a hiring reader |
| 8 | No "kindly revert", "do the needful", "at the earliest" or "Dear Sir/Madam" | Cambridge Dictionary labels "revert" (reply) Indian English and "do the needful" UK old-fashioned or Indian English (Verified). How a US or Canadian reader reacts is Secondary blogs. "Dear Sir/Madam": Wesleyan (Verified). These are correct Indian English; the rule is about the reader |
| 9 | No trait claimed in words ("reliable", "serious", "dependable"); the evidence shows it | Waung 2016, as reported in `docs/research/resume-seriousness-and-register.md`, not re-fetched: top-intensity self-promotion read as manipulative (Secondary) |
| 10 | Read it aloud once in a flat voice and ask what a stranger would read there | Kruger 2005 (Verified) shows the problem. The aloud fix is from a BPS digest (Secondary) |

- **A condition is not a hedge.** "If the data is late, I will tell you by
  Thursday" is rule 1 and stays. "Maybe", "I might" and "I'll try" in place of
  a date are the failure.
- **Dashes are decided per document** (#1232 D3). The Resume ban on em dashes
  (Endings, hedges and joins, above) stays; a message may use them where the job seeker's own
  writing does (`portfolio/voice.md` measures 1.59 to 3.22 dashes per 100
  words).
- **Not adopted** (#1232 D1): a length cap on first-contact email, and a check
  for AI-sounding drafts.
- **Where it sits**: `voice.md` holds only what the job seeker's own words
  measure (#1105 D2), so these research-based rules live here.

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
cover it is named on the Resume only at level 2 of The four levels below;
otherwise only in a Cover letter, LinkedIn About, Outreach message or
Form answer, as the same work in another setting, with its limit stated: "I
built the CRM data cleanup for a sales team; the same work applies to <their
function>, though I haven't owned <the part I haven't done>."

Source: `docs/research/resume-summary-adjacent-capability.md` (the adjacency
ladder, sections 1 and 4); the job seeker, 2026-10-30 ("D1-D5 yes", D1-D5
being that research file's decisions, not the Truth qualifiers D1 and D4 above).
Reversed for the Resume by #773: the job seeker, 2026-11-05, "4 U1" (#771)
and "yes to all"; widened again at level 2 in The four levels below.

## The four levels: how far a word may reach

The unit is the capability the work proves, not the sentence the job seeker
said. Stories hold the day-to-day work; the field's vocabulary for it is
Claude's to bring (the job seeker, 2026-12-19: "if I know how to spell
apple, dont you think I know how to spell ball").

| Level | Reach | Example | Rule |
|---|---|---|---|
| 1 Done | the field's word for work a Fact states | "response-time expectation" | use it |
| 2 Same family | a paraphrase, a neighbour of that work, or the same practice in another tool | "reps work with the CRM from chat" = "update records from chat"; HubSpot workflows to "Marketing automation (HubSpot)" | use it, the category word with the real tool beside it |
| 3 Capability | what the job seeker can do by transfer, in their word ("Can use X today": Facts 494, 544, 583, 584) | warehouse SQL | print after one Read-back batch |
| 4 New claim | a new action, a larger scope or seniority, a number or outcome, a tool claimed as used, an ownership word above the Fact's | "led", "improved accuracy 20%", "ran Marketo" | print only when the job seeker says it is true |

Judge a line by meaning: the interviewer's first three probes about it are
answered by work the Facts show. Levels 1 and 2 need no question. Level 3
is drafted as inferred Facts (#1116, the fill in `inferred_note`), read back
in one batch. Level 4 is asked. Level 2 keeps conditions 2 to 4 of
Capability-level wording. Each level 2 or 3 line has two truthful sentences
the job seeker can say in an interview (a defence card,
`docs/research/resume-capability-and-intent.md`, section 5).

Source: the job seeker, 2026-12-19 ("yes, that's it. add the rule").
Reverses #773 in part: a neighbouring function or tool family may be named
on the Resume at level 2 without Facts covering its scope.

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
  still rests on a picked scenario or a Fact on record.

## Solo work

State what was done, and let the verb carry the ownership. Every Document,
Sent or Private, leaves out that the work was done alone: no "solo", "alone",
"single-handedly", "independently", "sole", "by myself" or "on my own", even
when the work was in fact solo. The job seeker, 2026-09-28: "i dont want my resume or
anywhere in futre writing globe about myself saying i did it solo".

## Quantifying the result

In order of preference (#1166, reversing the order that put a money figure first;
the job seeker, 2026-12-17, "2: change"):
1. a measured change against a baseline, counted from system data (duplicate
   rate, reply rate, time per task before and after)
2. adoption: someone now uses it, or it is still in use
3. a money or pipeline figure, only when its cost input or its CRM link is a
   recorded Fact
4. a raw scope figure (team size, dataset size, span), even with no
   before/after

When no real metric exists, state the real scope, or name the deliverable
itself and who uses it as the result (#1166). Always give a real count where
you'd reach for "various", "multiple" or "several". A figure estimated from
assumptions (a decomposed estimate) prints as the picked scenario holds it,
rounded plain.

## Character-signaling entries

A Leadership & Activities entry admitted for its trait
or recognition (`resume.md`, hold-back paths) is one line: the activity, the
role, and one clause glossing what the program is. Its credibility comes from
the activity's own reputation, and a forced metric reads as padding. An entry
that genuinely answers a Requirement still gets full XYZ. The same exception
covers any Bullet, in any Section, that has no recorded result: it states what
was made and who uses it, with no forced metric (#1166).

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

## Learning from an outside review

For a report from ApplyBuddy, Weekday or any reader. The job seeker,
2026-12-22: "The bullet and suggested bullet should not be taken as it is. I
want you to analyse and find the reasoning, so that you will save the
learning." The report is a **symptom**; the deliverable is the cause, stated
so it applies to every Bullet.

1. **Compare** each original with its rewrite and the reason given. Name what
   the change did for the reader, in words that fit any Bullet.
2. **Test the rewrite as a claim**: its new verbs and joins against the Facts
   and Claim limits. A checker cannot see them: on 2026-12-22 one wrote
   "Applied the settings in the dual-degree thesis" for a literature-only
   thesis (Claim limit 33).
3. **Sweep** the whole Resume for the same cause, unflagged lines included.
4. **Write our own line** from the cause and the Facts, and show it to the job
   seeker beside the original.
5. **Save the cause**: add it below, or add the date to its row when it is
   already there. A cause seen again means a rule here is being missed, so name
   that rule.

Done when every suggestion has a cause, a verdict (take, adapt, decline) with
its reason, and a row or a date below. The score is a side reading: 88, 88 and
87 over three ApplyBuddy reviews while the text changed a lot.

| Cause | What to do in any Bullet | Seen |
|---|---|---|
| Two achievements share one Bullet, so it runs long and neither lands | Over 35 words is the prompt to look (ApplyBuddy's limit, a signal and not a gate). Give each achievement its own Bullet or cut the weaker; trimming words leaves the cause in place | 2026-12-22 |
| A number stands without its noun or its meaning ("19 logged", "at 31%") | Say what is counted and what the figure is a share of, in the same clause: "9 of the 19 tenders logged became CRM deals" | 2026-12-22 |
| The outcome sits in a separate sentence from the action that led to it | Join them while the line stays one idea (else keep the short second sentence, Two readers). Use "which ended in" when no Fact records the cause (Endings, hedges and joins) | 2026-12-22 |
| An aside splits the verb from its result | Gloss in a word or two in line ("a PLA plastic lattice"), and drop what the Entry's heading already says | 2026-12-22 |
| The same tool or word is listed twice in Skills | Read each Skills line for repeats, inside brackets too | 2026-12-22 |
| A result has no size | Look for the figure in the Portfolio, then ask the job seeker once. With none on record, print the outcome plain and record that here: scraper cost (#1065 D1) | 2026-12-02, 2026-12-22 |

## Before a sentence is final

- Opens with the action verb (a Bullet) and ends on its result, or on what
  was made and who uses it.
- US spelling.
- Active voice, and specific: a real count, never "various".
- Quantified where a real metric exists, and never invented.
- No hedge words, no semicolons or colons.
- 1–2 lines preferred, 3 at most (H4, #1071).
- Its point isn't repeated by another Bullet in the Entry, unless the action differs.

## Sources

Trimmed from `/f/resume/STANDARDS.md` (wayfinder issue #45: MIT CAPD,
Dice.com, the Google XYZ formula, Oxford Careers Service). Translation
wording: Gick & Holyoak (1983), Levashina & Campion (2007), Neffke & Henning
(2013); see ADR 0001. Character-signaling: Roulin & Bangerter (2013), Rivera
(2012); see ADR 0002. Outlier recognition: Jared Redick via Monster.com; see
ADR 0003. Whole-Resume coherence: no weighted rubric was found in research,
so it stays a coherence check rather than a score.
