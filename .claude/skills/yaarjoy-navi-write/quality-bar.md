# Quality bar

Whether a Resume would be rejected for its page (#1045, #1046 D2). Whether a
claim is *allowed* is the Honesty rules in `SKILL.md`; how a sentence reads
is [wording.md](wording.md). This file binds Resumes only.

The job seeker, 2026-11-30: "I want the resume to be unrejectable basically."
So only two kinds of rule remain (#1045 D1, sort approved 2026-12-01, Q-1045-1
"yes, as posted"):

- **Hard core**: `verify` or the parse check catches it, and failing it is a
  reason to reject. A finding is fixed before any Draft is shown. The prose
  Claim limits print as one summary line; `verify --limits` lists them (#1073).
- **Standard reading**: the three rules with interview or hire evidence
  (`docs/research/resume-first-screen-reading.md`). The cold reviewer
  (`yaarjoy-navi-resume-review`) judges these and nothing else; the writer
  applies them too.

Everything else is a **suggestion**: advice the writer may use, which no
reviewer or `verify` reads and which never blocks a Draft. A Fact must back
every line whichever rules apply (`SKILL.md`, Honesty).

## Adding a rule

A new rule joins only by the same test: a `verify` or parse-check finding
whose failure is a reason to reject, or a page-level rule with interview,
shortlist or hire evidence cited in `docs/research/`. A critique the job
seeker confirms that meets neither becomes a suggestion, quoted in their
words.

## Hard core

| # | Rule | Check | Added by |
|---|---|---|---|
| H1 | One page | `page-count` | spec decision 5 (commit 258a694) |
| H2 | Every parser reads every Section | parse check (`resume/parse-check.ts`) | commit 540fff7 |
| H3 | Layout floors: margins of 0.5in, Section bars on the margins, no stray blank line above a rule | `layout-edge`, `layout-gap` | #63 (was W1's floors) |
| H4 | No long block: the Summary, Profile line included, at most 2 printed lines; a Bullet at most 3 | `summary-lines`, `bullet-lines` | #157, #1035 (was U1, U3's length); #63, #1043 (was D5); #1071 (Bullet 2 to 3) |
| H5 | Every link opens | `link-not-linkable` | #83 (was P5) |
| H6 | No "estimated" or "recalled" word: a recalled figure prints with its precision hedge only | `recalled-word` | #1043 (was O2's word half) |
| H7 | A Skill or a Tool prints when a confirmed Fact is linked to it; a Tool also on the job seeker's "can use today" | `skill-not-linked`, `skill-not-backed`, `skill-whole-person`, `profile-out-of-place` | #756, #773, #1010 D23 (was K1), #1056, #1066 |
| H8 | No two Bullets of one Entry open with the same verb | `repeated-verb` | #1010 D21 (was V1) |

**H4** reverses #1043's one-line Bullet (#1045, Q-1045-1): research finds
1-2 lines per Bullet (`docs/research/resume-solid-bullets-and-polish.md`) and
no evidence for one; one line stays a suggestion (D5). #1071 D1 reverses #1045's
2-line Bullet cap to 3, on the job seeker's word, 2026-12-02: "3 lines are fine,
note that from now on" (the research above finds 3+ too long; the job seeker
decided against it). The Summary stays at 2. Because a Bullet may run longer,
fewer Bullets fit a Section: the build picks each Section's Bullet count to fit
one page (#1071 D2, D3; `resume.md`, Bullets per Entry).

**H6** keeps the job seeker's word, 2026-11-30 (#1043): "do you think the
resume should sound like this is recalled figure. change it. i dont want hear
this again."

**H7**'s tiers, by evidence:

| Tier | Evidence | Where it shows |
|---|---|---|
| a, a linked Fact | a confirmed Fact linked to the Skill or Tool (`skill_fact`) | the Skills line, and any Bullet |
| a′, a Profile statement | a capability the job seeker kept on a Read-back (#1035 D1) | the Skills line only, never a Bullet; Skills, not Tools. A viewpoint is no capability: a `saw` or `believe` one may ride on a Bullet beside its linked Fact, one per Bullet (#1103) |
| b, an episode | a confirmed Fact of one checkable moment | a Bullet or the Summary, through the episode |
| c, background only | a degree, a programme or a role alone | matching and the Gap report only |

No Bullet on the page needs to show a printed term, and no outcome reading
needs to back a Skill (#1056 D2): the linked Fact is what an interviewer's
probe lands on.

**The family step** (#1066 D1, the job seeker, 2026-12-02: "bring the logic
into and do the heavy lifting"): a keyword (from a posting, a review tool's
list or a Gap report) with no linked Fact is first mapped to the confirmed
Facts of the same job family, never searched only for its exact words. A CRM
Fact (Pipedrive, HubSpot administration) backs a CRM product (Salesforce);
routing and account-ownership Facts back territory planning; stage
conversion and velocity Facts back pipeline analytics. For each keyword the
family backs, draft one Fact and one Skill that name the Facts they rest on
and their honest limit, and put all of them to the job seeker in one
Read-back. A confirmed one prints; a declined one stays off. A confirmed
Fact is never rewritten to say the opposite of what happened (D2): the
family Fact sits beside it and states the limit ("built no forecast model",
Fact 352 unchanged), because the Resume check traces every claim to a Fact.
The statement is a Skills-line word, never a Bullet, unless an episode backs
a Bullet (D3; tier a, b unchanged).

Only after the family step finds nothing, a term with nothing behind it
stays off (#1056 D5, reversed in part by #1066 D1: it now holds after the
family step has been tried). A
Tool the job seeker says they can use today prints on that word, saved as a
confirmed Fact with `skill.proficiency` `can use today` (#1010 D23). A Skill
needs its profile skill, so a whole-person ability (empathy, persuasion,
leading a team) is caught: it shows through Bullets, never as a Skills word.
When a Job names a Tool no Fact mentions, ask whether they can use it before
calling it a Gap. The writer traces each
Skill's tier: `bun scripts/portfolio/profile.ts trace <content.json>`.

**H8** is fixed by the writer before any Draft is shown, without asking: the
job seeker, 2026-11-18 (#1010 D21): "I dont want this to be repeated again
and again". The new verb still fits its Fact.

## Standard reading

Picked because a source measured an interview, shortlist or hire
(`docs/research/resume-first-screen-reading.md`, 2026-12-01). Nothing found
covers India; carrying them there is inference.

**R1. No spelling or grammar errors anywhere on the page,** names, tool
names and headings included.
- Checked by: reviewer, writer
- Source: Sterkens et al., PLOS ONE, 2023-04-05 (two errors cut interview
  probability by 7.3 points); Martin-Lacroux and Lacroux, 2017 (errors cost
  a shortlist as much as lacking experience). Evidence: moderate.

**R2. A formal, conventional layout:** a white page, restrained colour,
standard Section headings, bold titles and one reading path; type at least
10pt and a visible gap between Sections; no "creative" design.
- Checked by: reviewer
- Source: Arnulf, Tegner and Larssen, European Journal of Work and
  Organizational Psychology, 2010 (formal layouts won the shortlist).
  Evidence: low to moderate. It supports "not creative", nothing narrower.

**R3. Each line reads in one pass and says what changed:** plain, complete,
specific sentences, each Bullet with a checkable anchor (a number, a scale,
a result or a named method) and a result or a produced thing, not a duty.
- Checked by: reviewer (a line that needs a second read, or names a duty
  with no result), writer (a Bullet with no outcome Fact is a missing
  result: mine the Facts first, then ask the job seeker in the same reply,
  and save the answer as a confirmed Fact)
- Source: Wiles, Munyikwa and Horton, Management Science, 2025-04-18
  (writing help raised hires 8% in a field trial; it shares that source with
  R1). Evidence: low. Folds in O1 (#1043) and D3 (#63).

## Suggestions

No longer rules (#1045). The writer may use them; nothing checks them. Each
keeps its id and the issue that added it. Every rule's full wording and
Source (the job seeker's quoted words, dates, research ids) is in the file
before the cut: `git show b75beee:.claude/skills/yaarjoy-navi-write/quality-bar.md`.

- **U1** Summary content: a role noun from the target postings' function terms, the degrees as descriptor, the scope the work grew to, one headline result; no employer, market or tool name; value, not a goal (#68, #130, #157, #1037, #1043). GTM engineering is a discipline, never "GTM Engineer" as a title (Claim limits 39, 40)
- **U2** A finished role reads finished in the Summary (#157)
- **U3** A Profile line says what the job seeker can do, in their kept words; its honesty checks (`profile-*`) stay in `verify` (#1035)
- **O2** Every figure names what it counts and its base ("61 of 132"); adoption counted against its base (#130)
- **O3** The verb matches the result in the sentence (#130)
- **O4** Month and year on every date, Education included (#130)
- **C1** Distinct evidence: no two lines show the same work (#130)
- **C3, C5, C6, C7** Action, scope, result; cause then what followed; the build apart from the finding; verbs that show the job seeker's part (#130)
- **P1** Potential shown by a Fact, never claimed ("fast learner") (#83)
- **P2** Outcome ladder: state the highest rung the Facts support: measured change, adoption, scale, speed against a baseline, the deliverable (#83)
- **P3** One potential signal per Experience where a Fact supports it (#83)
- **P5** A Projects entry links to the work itself, not only a profile; H5 checks only that each link opens (#83)
- **T1** Bullets name the concept, CRM and sales-tool vendors print in Skills; a language or general tool may name itself in the Bullet it is the method of (#1010 D20, #1043)
- **K2** Skills lines grouped by broad function, no two labels sharing a word (commit c1afad9)
- **D2** A list of three or more cuts to the item the Requirement list names (#63)
- **D5** A Bullet on one printed line, one idea each (#63, #1043); H4 allows two
- **W2** An item earns leftover space only by answering a Requirement and beating the weakest item on the page (#63)
- **W4** No school-era activities (#63)
- **S1, S2, S3, S5** Non-work entries: led or elected first; a named deliverable; a gloss for an outside reader; no bare trait words (commit ec21a86)

Moved unchanged, since they judge honesty or process, not the page (#1045):
D1 and D4 to [wording.md](wording.md), Truth qualifiers; E1, E2 and B1 to
[resume.md](resume.md); B7 to `SKILL.md`, step 9. resume.md's other Build
rules (P4, W3, W5, S4, S6, B3) are now build suggestions there.
