# Quality bar

Whether a Resume reads strong to a reader (#1046 D2, D10). Whether a claim is *allowed*
is the Honesty rules in `SKILL.md`; how a sentence reads is
[wording.md](wording.md). This file judges the whole page, and binds
Resumes only.

The bar serves one goal (#1037 D2): a reader should see someone who owns a
revenue system end to end, whose scope is growing faster than their tenure,
and who you'd be glad to have hired a level up. The Resume names no rung
(D3); each Fit check decides which rung to apply for.

Each rule is checked by the **reviewer** (the `yaarjoy-navi-resume-review`
agent, which reads the PDF cold, as a recruiter would) or by the
**writer** (you, holding the Portfolio). Only a rule that a cold read of the
page alone can judge names the reviewer; every other rule is the writer's or
`verify`'s. Where a rule says a Fact must say so, a line resting on Line
evidence needs its record to say so instead (#815). The rules that govern how
a Draft is built, not how the page reads, are in [resume.md](resume.md),
Build rules (#1039).

## Adding a rule

A rule comes from one of two sources, named on its `Source` line:
- **A critique the job seeker confirmed.** When they criticise a draft, read
  the critique back as a proposed rule. It joins this file only on their
  confirmation, quoted in their own words.
- **Cited research** in `docs/research/`, by file and rule id.

## Summary

**U1. The Resume opens with a Summary of at most two lines of what the job
seeker brings.** In this order: a role noun phrase built from function terms
that target postings use ("GTM engineering and CRM operations builder"),
never a coined phrase alone, and short sentences with the role-fit terms
first; the degrees as its descriptor ("with an IIT Madras B.Tech/M.Tech and
an IIM Udaipur MBA"); then the scope the work grew to: what was owned, for
whom, how much (the systems the Bullets below cover), then one headline result, the
strongest outcome Fact on the page, so the opener answers "so what". The
earlier work is told by its own Entries. It names no employer, market or
tool. It states value, so it carries no goal ("Seeking a ___ role"), no
seniority label ("Entry-level") and no rung (#1037 D3).
- Checked by: writer (present, at most 2 lines, the order above, role-fit
  terms first, one headline result from a Bullet's own Fact, no employer,
  market or tool name, value rather than goal; GTM engineering named
  as the discipline, never "GTM Engineer" as a title, per Claim limits 39
  and 40; RevOps, sales ops or another function named only when its Facts
  cover that function's scope; each number from a confirmed Fact; the role
  noun's function term appears in postings of at least two target families,
  from the repo's posting scans; a cold reader can name, from the Summary
  alone, what joins the engineering degree, the MBA and the GTM role, and the
  Summary carries no prose bridge, "career changer" label or objective). The
  *why* of each move belongs in the Cover letter and Story card.
- Source: `docs/research/resume-summary-skills-sections.md` §1 (keep a
  Summary, written as value, not an objective), adopted in issue #68's
  Section shape on 2026-09-29; `docs/research/resume-summary-structure.md`,
  confirmed by the job seeker on 2026-09-30;
  `docs/research/resume-master-summary-and-keywords.md` (the role noun),
  approved with the Base Resume on 2026-10-06. The two added checks are
  B2 and B6 from `docs/research/resume-dimensions-and-storytelling.md`,
  folded into U1, agreed by the job seeker on 2026-10-08 ("agree"). Scope
  in place of reprinted results, and no employer, market or tool names: the
  job seeker, 2026-10-12, Base Resume v5 review (issue #130), ticking R1
  "Summary adds scope and never reprints a Bullet's numbers" and R2 "No
  employer, market or tool names in the Summary". Two lines and no earlier
  work: the job seeker, 2026-10-28, issue #157 ("Lead with identity plus two
  proof points, then stop"; "update the rule"), reversing the 3-4 lines and
  earlier work of issues #64 and #130. The direct opening, role-fit terms
  first in short sentences, is the old C2 (#130, 2026-10-12), merged here.
  **Loosened 2026-11-30** (#1037 D4, "Loosen U1 and D5, keep C1 and W2"):
  #157's "two things built, then stop" cap is gone, so the Summary may show
  the scope the work grew to; the two-line limit stays (#1035).
  **Changed 2026-11-30** (#1043, the Weekday roast: "Your summary is vague and
  jargon-heavy ... doesn't tell me what you actually accomplished"): one headline
  result now opens the Summary's scope, reversing #130 R1 ("Summary adds scope
  and never reprints a Bullet's numbers", 2026-10-12). The job seeker: "even if
  its my decision, readdress and change it. My decisions are old and might be
  expired."

**U3. A Profile line says what the job seeker can do, in their own kept
words.** After the Fact-cited Summary sentence, one sentence may draw on
Profile statements (CONTEXT.md) the job seeker kept on a Read-back: "can
do" or "focused on" wording ("Focused on signal-driven outbound and on
finding where a funnel leaks"). It carries no past-tense event, number,
ownership verb ("own", "led", "accountable for"), solo wording or
experience claim ("experienced", "years", "track record"): what happened,
and how much, stays in the Bullets. Every Claim limit binds it. Its room comes out of U1's two lines, fixed before the Summary is written:
the Fact-cited sentence shortens to make space, never the reverse (the job
seeker, 2026-11-29: "number of lines for summary should be
pre-constrained").
- Checked by: `verify` (`summary-lines`: more than two printed lines;
  `profile-not-confirmed`, `profile-wording`,
  `profile-out-of-place` for a cite anywhere else, and every pattern Claim
  limit), reviewer (the line adds what the Bullets can't say, and repeats
  none of them)
- Source: #1035 D1, the job seeker's "Go" on 2026-11-29 ("these should be
  used as part of my profile"), reversing ADR 0004's Self-assessment line
  for this wording only.

**U2. A finished role reads as finished.** The Summary tells ended work in
the past tense, and the work it names reads as done, so a reader dates each
role by the Entry's own dates. Sequence words that cast the last role as the
present one ("Earlier:", "Currently", "now") are rewritten.
- Checked by: reviewer (no Summary phrase reads the last role as ongoing)
- Source: the job seeker, 2026-10-28, Base Resume v5 review (issue #157):
  "the summary should not sound like this is an ongoing role", confirmed as
  a rule ("yes to the rule").

## Outcomes

**O1. Each bullet says what changed or what was produced, not what the role
covered.** A bullet with no outcome Fact behind it is a **missing result**:
the writer mines the Facts it already holds for the result first (quotes,
status, counts), and asks the job seeker for what is still missing in the
same reply that finds it, all questions in one message. The job seeker's
answer backs the line and is saved as a confirmed Fact that turn (as #1010 D23
saves a can-use-today Tool), so "no confirmed Fact" is never where the work
stops. A missing result is never passed as done, and a result nobody stated is
never printed.
- Checked by: writer (flags a bullet with no outcome Fact, then asks in the
  same reply and resolves it)
- Source: the job seeker, 2026-09-28, critique (a) "tasks, not results",
  confirmed as this rule. **Changed 2026-11-30** (#1043): "dont rely on the
  confirmed facts (i should not find this reason again, change this solve the
  problem i am facing here)", after the Weekday roast flagged three bullets
  with no result.

**O2. Every figure is countable and named against its base.** Each number
says what it counts out of ("61 of 132 threads", "about 30% of all
organizations"), and the line names what it counts before the number ("132
threads ...; 61 of them"). A line may end on adoption (P2 rung 2) only when the
adoption is counted against its base ("used in N of N reviews", from a
Fact); a bare "used by the CEO" ends instead on the countable change it
led to, drops to rung 3–5, or is deleted. A recalled figure is never
dropped for being an estimate: the writer makes it meaningful. It prints
as a plain figure with its precision hedge ("about", "~", "+"), never the
word "estimated" or "recalled", says what it counts, and stands against its
base or baseline, so a reader sees why it matters ("built in about 3 hours,
against about 1–2 weeks by hand"). The basis (recalled) stays in the Fact and
the log. When the Facts lack that base or baseline, the writer asks the job
seeker for it before the build; the figure stays out only by the job seeker's
choice.
- Checked by: writer (a number with no base, a bare ending on "used", an
  estimate with no base or baseline; each `recalled` figure has its precision
  hedge and its base or baseline, and no "estimated" or "recalled" word)
- Source: the job seeker, 2026-10-12, Base Resume v5 review (issue #130),
  ticking R3 "No line ends on adoption alone (used); use the countable
  change or delete the claim" and R4 "Every number names its base (61 of
  132)". The counted-adoption exception: `docs/research/resume-rules-evidence-audit.md`
  (O2 vs P2, no outcome evidence either way; adopted for consistency), the
  job seeker, 2026-10-29 ("yes"). Estimates: the job seeker, 2026-10-29,
  reversing #130's R5 ("No recalled figure that needs estimated; verify it
  or delete it"): "The estimates might mean something. And hiding or
  ignoring them doesnt make any sense. Use them. The estimates need to mean
  something and make complete sense", then "I am saying to make it
  meaningful", confirmed on the wording ("R1 yes"). Naming what a number
  counts before the number was C4 (#130, 2026-10-12), merged here (#1037 D8).
  **Changed 2026-11-30** (#1043, the Weekday roast: "\"Estimated\" also sounds
  unprofessional and uncertain"): the word "estimated" leaves the page,
  reversing 2026-10-29's "an estimated" wording. The job seeker: "\"recalled
  figure\" do you think the resume should sound like this is recalled figure.
  change it. i dont want hear this again."

**O3. The verb matches the result already in the sentence.** "Deduplicated
the CRM" over "Administered the CRM" when the line counts duplicates
removed; "Drew replies on 61 of 132" over "Corresponded with". The
ownership rules in [wording.md](wording.md) still decide who the verb
credits.
- Checked by: reviewer
- Source: the job seeker, 2026-10-12, Base Resume v5 review (issue #130),
  ticking R7 "The verb matches the result already in the sentence".

**O4. Month and year on every date**, Education included ("Jul 2024 - Apr
2026"), read from `builder_experience`. An entry whose month isn't on
record keeps its year and goes on the recall list.
- Checked by: writer (one date system across the page)
- Source: the job seeker, 2026-10-12, Base Resume v5 review (issue #130),
  ticking R6 "Month and year on every date, education included".

## Line checks

A critique of one line is a check on **every** line: run each line check
across the whole page, not only where the reader flagged it. The job
seeker, 2026-10-12: "when i mentioned 'Why this matters' part of my
comments. it doesnt just apply to the bullet i meantioned. it applies to
the whole resume." Saved on "yes, save C1-C8" (Base Resume v5 review,
issue #130); C2, C4 and C8 merged into U1, O2 and C3 (#1037 D8, 2026-11-30).
Checked by: writer, every line.

- **C1. Distinct evidence.** No two lines show the same work; overlapping
  lines are merged or split by what each one proves.
- **C3. Action, then scope, then result**, with the method in its own
  clause and never buried mid-phrase ("Audited all 222 CRM fields ...
  removed about 1,500 duplicates"; "Ranked title keywords with a Python
  correlation analysis ..., and used the list across each product line's
  titles").
- **C5. Cause, then what followed**, in one tight sequence ("timed to
  buying signals ...; the outreach led to 3 demo sessions").
- **C6. Technical work apart from findings**: the build or data pull in
  one clause or sentence, what it found in the next.
- **C7. Outcome verbs that show the job seeker's part** while a shared
  result stays shared ("set 22 meetings; prospects placed 2 orders"), under
  the ownership rules in [wording.md](wording.md).

## Potential

From `docs/research/resume-signals-of-potential.md`, "What this means for the
rules". Each rule was confirmed by the job seeker on 2026-10-08 (issue #83),
by "agree" to the wording below.

**P1. Potential is shown, never claimed, anywhere on the page.** No "fast
learner", "quick to ramp", "high-potential", "aspiring" or "eager to learn" in
the Summary or a Bullet; the Fact behind the trait (time to build, tool
learned and used, scope taken) carries it. S5 keeps bare trait words on
non-work entries; P1 keeps potential words on the whole page.
- Checked by: writer (flags any self-description of learning, potential or
  drive with no Fact-backed anchor in the same sentence)
- Source: research P1; the job seeker, 2026-10-08, kept P1, S5 and B5's flag
  as separate rules, each with its own word list ("agree"). B5 is parked.

**P2. Outcome ladder for incomplete outcomes.** Each Bullet states the
highest rung its Facts support: (1) measured change, (2) adoption or use,
(3) scale produced or processed, (4) speed or replacement against a baseline,
(5) the deliverable and its status. An intended effect appears only as a
purpose clause ("to ..."), never as a result. Rungs 2–5 satisfy O1; D1
qualifiers stay at every rung.
- Checked by: writer (names the rung per Bullet in the build report; below
  rung 2, adds the recall question that could lift it; flags a result
  phrased past its Fact)
- Source: research P2; the job seeker, 2026-10-08 ("agree").

**P3. Show at least one potential signal per Experience where a Fact
supports it:** speed with a baseline, a tool learned and used, scope beyond
the title (who asked, who used it), or a self-initiated build. "Self-initiated"
and "beyond the title" need a Fact saying so; otherwise they are unconfirmed
and go to the recall session, not the page.
- Checked by: writer (tags each Experience's Bullets with the signal shown,
  or reports "none supported" with the question to ask)
- Source: research P3; the job seeker, 2026-10-08 ("agree").

**P5. A self-initiated project counts as a potential signal only with a
public link to the work itself.** The Projects line names what was built, that
it was the job seeker's own initiative (if a Fact says so), and a working
public link to each piece of work, not only to a profile. One entry may carry
several links.
- Checked by: `verify` (a Projects entry has a resolvable link to
  the job seeker's own public work)
- Source: research P5; the job seeker, 2026-10-08, chose one entry with one
  link per project ("agree"). This settles the open Projects-link question.

## Tools

**T1. Bullets name the concept; tools live in Skills.** A Bullet says what
the work was in terms any company recognises: a CRM, its pipelines and
stages, lead enrichment, outbound sequencing, workflow automation, an
internal system connecting separate tools, a charger-agnostic SaaS platform.
It never names a CRM or sales-tool vendor or product (Pipedrive, Clay,
Hunter, HubSpot, an employer's own product such as HIEV). A programming
language or general tool that is the method of the work (Python, SQL, an API,
Claude Code) may be named once in the Bullet it is the method of, so the
Skills line's entry is shown at work, not only listed. The vendors actually
used print in the Skills line (K1), where keyword screening still finds them.
This applies to every Bullet, a Requirement translation included.
- Checked by: reviewer
- Source: the job seeker, 2026-11-18, on the Kameleoon review page (#1010
  D20): "pipedrive is a crm and mentioning pipedrive narrows it down. So work
  on that. rather than show that i know how crm works, whats stages, whats
  pipelines and other things which will add value."; "again, pipedrive is
  narrowing down. Since not all companies use pipedrive. But all the CRM are
  same to an extent."; "unless the company i am applying is a ev charger
  company they dont understand the context. example: hiev"; then "A" over
  naming a tool only when the Job's posting names it. Reverses T1 of
  2026-09-28 (d2bb1ad: "names the tool actually used ... in the same
  Bullet"). The cost was put to the job seeker and accepted: about 65% of
  keyword matches come from Bullets (the sources cited under K1), so a Job
  that names these tools may match less. **Narrowed 2026-11-30** (#1043, the
  Weekday roast: "you list \"Python\" and \"Claude Code\" but your experience
  doesn't show projects or results using these"): languages and general tools
  may name themselves in the Bullet they are the method of; CRM and
  sales-tool vendors stay in Skills, for the 2026-11-18 reason above.

## Verbs

**V1. Each Bullet of an Entry opens with its own verb.** Within one Entry no two
Bullets start with the same verb (Built, Ran, Designed...), so each line reads as
distinct work on a skim. The writer settles it before any Draft is shown, on every
build or rebuild, without being asked; the verb still has to fit the Fact
(ownership verbs, `solo` wording).
- Checked by: `verify` (`repeated-verb`)
- Source: the job seeker, 2026-11-18, on ApplyBuddy's suggested edits (#1010
  D21): "i thought your taking care of working on opening verbs as nearby lines.
  why is this coming back again?" and "in future when resume rebuilding and
  improving resume comes into picture, i want you to take care of repeated verbs
  issue automatically. I dont want this to be repeated again and again"

## Skills

**K1. A Skill prints when own work backs it; a Tool when a Bullet on the
same page shows it.** Each Skill links to one profile skill
(`builder_skill_profile`), and its evidence sits in one of three tiers:

| Tier | Evidence | Where it shows |
|---|---|---|
| a, own work | an outcome reading: a work file, a graded course project with its file, or a confirmed Fact | the Skills line, and any Bullet |
| a′, a Profile statement | a capability the job seeker kept on a Read-back (#1035 D1) | the Skills line only, never a Bullet; Skills, not Tools |
| b, an episode | a confirmed Fact of one checkable moment (what, where, audience, result) | a Bullet or the Summary, through the episode |
| c, background only | a degree, a programme or a role alone | matching and the Gap report only, marked *background only* |

A whole-person ability (ESCO's thinking, social interaction, or attitudes
and values groups: empathy, street smarts, persuasion, leading a team) shows
through Bullets and the Summary, never as a Skills word. A profile skill the
job seeker named a trade skill (`profile_skill.trade_skill`, such as
prospect new customers) prints as tier a. A Tool needs a Bullet on the page
citing a Fact it is linked to in `builder_skill`; the Bullet need not name it
(RocketReach and HubSpot under a lead-enrichment Bullet; T1). The Summary doesn't count for a Tool. A Tool in the Selection's `keeps`
(resume.md, Build the Selection) needs its confirmed Fact but no Bullet.
A Tool the job seeker says they can use today prints on that word alone, no
Bullet: their word is saved as a confirmed Fact and the Tool's
`skill.proficiency` is `can use today` (#1010 D23). The Skills line says
what they can do; Bullets, what they did. When a Job names a Tool no Fact
mentions, ask whether they can use it before calling it a Gap. Put a Job's must-have Skills
into a Bullet too, since screening reads Bullets first.
- Checked by: `verify` (`skill-not-backed`: no profile skill, or tier c;
  `skill-whole-person`; `skill-not-shown`: no Bullet cites a Tool's Fact;
  `profile-out-of-place`: a Profile cite on a Tool),
  writer (each Skill's tier and evidence:
  `bun scripts/portfolio/profile.ts trace <content.json>`)
- Source: issue #756, the job seeker: "Proven (implied) Skills print
  without a Read-back; the job seeker can strike any" (#748, 2026-11-04),
  then "B", "B+, Facts" and "three tiers, course projects yes"
  (2026-11-05). "Proven (implied) Skills print" reads as tiers a and b;
  tier c, background only, never prints (#773, "yes to all", 2026-11-05).
  Tiers: `docs/research/resume-implied-skills.md`. A Tool
  only in the Skills line ranks lower, and about 65% of keyword matches come
  from Bullets (HireFlow 2026-08-13, resumer.help 2026-06-13, cited in
  #756). Reverses #68 S3 for Skills, where a Skill needed a Bullet on the
  same page. The Tool rule: the
  job seeker, 2026-10-07: "a skill which is actually mentioned in the resume
  may or may not be part of the bullet points, but it needs to be there
  because [of] the bucket which I'm using as a lead enrichment tool. So
  this goes with other buckets, like CRM, Azure etc." (fillers removed)
  The can-use-today Tool: the job seeker, 2026-11-18 (#1010 D23), "i want
  you the resume which i am targeting role for. not with if i have
  experience or not", then "D23 yes; can use today: Apollo, Apify, n8n,
  Zapier, HubSpot workflows"; reverses #756's "a Tool needs a Bullet" for
  these. Bullets and numbers stay on confirmed Facts.

**K2. Skills lines are grouped by broad function.** Each line holds one
function's Skills, then the Tools used for them ("Sales & CRM: Data
enrichment, CRM data hygiene, ..., Pipedrive, Clay"), so a reader sees what
work each tool did. A task name such as CRM may sit beside a broader word
("Sales & CRM"), never as the whole label ("CRM", "Lead enrichment"). No two
labels share a word: each names its own area, so a reader never sees the same
category twice.
- Checked by: reviewer
- Source: the job seeker, 2026-10-07, choosing to group Tools: "the
  category doesnt need to be at granualar level like CRM, lead enrichment",
  and on a reviewer's flag against "Sales & CRM tools": "Sales & CRM Tools
  is workable". Skills and Tools share a line: the job seeker's own layout,
  2026-10-07 ("Sales & CRM - Data enrichment, CRM Data hygiene, lead scoring
  and routing, pipedrive, clay, hunter, ..."). No shared label word was K3
  (the job seeker, 2026-10-07: "the skills are repeated. the category is
  repeated. should not happen."), merged here (#1037 D8).

## Density

From `docs/research/resume-density-and-white-space.md`, "What this means for
the rules" (1). Confirmed by the job seeker on 2026-09-28.

**D1. Qualifier test.** A phrase is a *truth qualifier* when deleting it
widens the claim's scope, role, certainty or precision ("about", "as one of
two interns", "with the director's confirmation"). Delete it and reread
against the Fact: if the bullet now claims more, it stays, in every build.
- Checked by: writer

**D2. List test.** A list of three or more parallel attributes, sub-steps or
tools that passes D1 is a *detail list*. Keep at most the one item the Base
Resume's Requirement list (SKILL.md step 2) names; the rest belong to
Skills or Tools, or the Story card. An item in the Selection's `keeps` stays in
its list.
- Checked by: writer (flags lists of three or more, applying D1 before
  cutting)

**D3. Specifics stay.** Every bullet keeps at least one checkable anchor: a
number, a scale, a result or a named tool.
- Checked by: reviewer

**D5. No crowded bullet.** Each Bullet carries one idea and runs on one
printed line. A Bullet that will not fit splits by idea, or drops its
secondary number; a D1 qualifier never goes (Build rules D4). There is no
count band: the number of Bullets follows C1, since every Bullet proves
something no other Bullet proves, so an Entry shows the whole scope it held
(#1037 D2).
- Checked by: `verify` (`bullet-lines`: a Bullet over one printed line),
  reviewer (a Bullet carrying two ideas: flag)
- Source: `docs/research/resume-solid-bullets-and-polish.md` (1-2 lines per
  Bullet); the job seeker, 2026-10-29: "Yes and the bullet shouldnt be
  crowded", then "yes" to the wording. **Loosened 2026-11-30** (#1037 D4,
  "Loosen U1 and D5, keep C1 and W2"): the 2026-10-29 band of about 3-5
  Bullets for the latest role and 2-3 for a secondary one is gone; its
  evidence for any count was Folk (`docs/research/resume-rules-evidence-audit.md`).
  **Tightened 2026-11-30** (#1043, the Weekday roast: "Many bullets are overly
  long and could be split for clarity"): the 2-line limit becomes one line,
  checked by `verify`. The job seeker: "if the roast results say bullets too
  long. that means earlier decisions needs to change. for example, in this
  context d5 says within 2 lines. But change it".

## Space

From the same research file, "What this means for the rules" (2).
Confirmed by the job seeker on 2026-09-28.

**W1. Readability floors, not a fill percentage.** Margins at least 0.5in,
type at least 10pt, no text block over 6 lines, a visible gap between
Sections. No target share of white space: the old 40–50% rule traced to no
source.
- Checked by: reviewer

**W2. Content earns space by passing a bar.** An item goes into leftover
space only if (a) it answers a Requirement on the Base Resume's Requirement
list (SKILL.md step 2) or is an Outlier recognition
(ADR 0003), and (b) it is at least as strong as the weakest item already on
the page. Otherwise the space stays white. An item in the Selection's
`keeps` passes both.
- Checked by: writer, naming for each backfill item the Requirement or
  recognition and the weaker item it beats

**W4. No school-era activities.** Class X and XII scores follow the market
(E1).
- Checked by: reviewer

## Non-work entries

From `docs/research/resume-tangible-and-intangible-signals.md`, "What this
means for the rules". Confirmed by the job seeker on 2026-09-28. A Resume
balances tangible signals (skills, tools, results) with intangible ones
(traits); these rules decide which Leadership & Activities entries (positions
of responsibility and achievements) carry the traits. They extend ADR 0002
and 0003.

**S1. Leading or being elected outranks topic relevance.** Between two
entries that clear ADR 0002, prefer the one led or elected over one merely
joined.
- Checked by: writer

**S2. A named deliverable is the floor.** An entry needs something delivered
(an event run, a device built, a scale) to earn a line; bare membership
stays in the Story card.
- Checked by: reviewer

**S3. Gloss what an outside reader wouldn't know,** in one clause, for every
non-work entry, recognitions included.
- Checked by: reviewer

**S5. No bare trait words.** "Leadership", "team player" and the like never
stand alone on an entry; the described action carries the trait.
- Checked by: reviewer

## Education by market

From `docs/research/resume-institution-rankings.md`, rules R1-R4, R6 and R8.
Confirmed by the job seeker on 2026-09-28. A Base Resume is built for one
`market`, `india` or `international`, and the two versions differ only here.

**E1. Education by market.** *India:* names only, "Indian Institute of
Technology Madras" and "Indian Institute of Management Udaipur", with no rank
or accreditation. *International:* full name, country and one gloss from an
official body: IIT Madras `ranked #1 in India (Govt. of India NIRF,
2019–2025)`, IIM Udaipur `AACSB-accredited`; the range must include the
degree year and match the latest NIRF edition (recheck nirfindia.org once
NIRF 2026 is out), and each gloss cites its ranking or accreditation Fact.
*Both:* no entrance-exam scores (CAT percentile, JEE rank), and an institution
gloss goes on its degree line.
- Checked by: reviewer (shape and market), writer (Fact and edition)
- Source: three rules merged (#1037 D8, 2026-11-30, "Yes to all merges and
  moves") from E1 India names only, E2 International gloss (both the job
  seeker, 2026-09-28) and E3 no entrance-exam scores: the job seeker,
  2026-11-29, #1035, after a recruiter roast called them too detailed:
  "remove both, cat percentile and jee rank". Reverses the scores line
  below. Earlier: research R6 (own standing before institution rank),
  overridden in placement by the job seeker, 2026-09-28:
  "CAT2023:96.8percentile & JEEAdvanced2016:AllIndiaRank175 moved from the
  line we fixed earlier. i dont want that. let that be in its original
  position"

**E2. Official bodies only.** Never an aggregator, a media ranking, an
institution's own superlative, or an edition that doesn't cover the degree
year (was E4).
- Checked by: writer

## One Base Resume

From `docs/research/resume-dimensions-and-storytelling.md`, "What this means
for the rules", and ADR 0006. Each rule was confirmed by the job seeker on
2026-10-08 (issue #83) by "agree" to the wording below. B3 and B7 moved to
[resume.md](resume.md), Build rules (#1037 D8). B5 is parked until the job
seeker defines "Relationships & well-being"; B2 and B6 are checks inside U1;
B4 was dropped (strongest result stays first).

**B1. The Base Resume goes unchanged to every title.** The Fit check shows
how much of a posting's core is a Gap. A Fact is never reworded to close a
Gap, and a posting that is mostly Gap is still sent the Base when the job
seeker decides to apply.
- Checked by: writer (the Fit check names each Requirement as on the base,
  left off the base, or a Gap)
- Source: research B1, reworded: the job seeker decided on 2026-10-08 that a
  mostly-Gap posting still gets the Base, so "flag edge postings" became
  "show the Gaps"; agreed 2026-10-08 ("agree"). Sales Engineer postings were
  the example then; the job seeker, 2026-11-30 (#1037 D9): "sales engineeer
  shouldnt be included. thats completely different job." The Base aims at
  GTM engineering / RevOps and Founder's Office / BizOps only.
