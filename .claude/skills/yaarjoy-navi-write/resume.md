# Resume

The Resume branch of `/yaarjoy-navi-write` steps 6–9. Every Resume is at most two
pages ([Quality bar](quality-bar.md) H1), and `finalize()` refuses more.
Every Resume passes the Quality bar's hard core before the job seeker sees
it.

## Base Resume

The Base Resume is the one Resume built (ADR 0006). GTM engineering, sales,
marketing and similar titles ask for much the same work, so every Job gets
it unchanged. It comes in an `india` and an `international` version that
differ only in Education (E1, E2 below). Both are
logged against `standingApplication(db, "standalone_resume", <now>)`;
`currentBase(db, market)` (`scripts/documents/log.ts`) returns the current
one.

Moved unchanged from the Quality bar (#1045): they define the two versions
and keep a ranking honest, not judge the page. From
`docs/research/resume-institution-rankings.md`, confirmed by the job seeker
on 2026-09-28 (#63).

- **E1. Education by market.** *India:* names only, "Indian Institute of
  Technology Madras" and "Indian Institute of Management Udaipur", with no
  rank or accreditation. *International:* full name, country and one gloss
  from an official body: IIT Madras `ranked #1 in India (Govt. of India NIRF,
  2019–2025)`, IIM Udaipur `AACSB-accredited`; the range must include the
  degree year and match the latest NIRF edition (recheck nirfindia.org once
  NIRF 2026 is out), and each gloss cites its ranking or accreditation Fact.
  *Both:* no entrance-exam scores (CAT percentile, JEE rank: the job seeker,
  2026-11-29, #1035, "remove both, cat percentile and jee rank"), and an
  institution gloss goes on its degree line.
- **E2. Official bodies only.** Never an aggregator, a media ranking, an
  institution's own superlative, or an edition that doesn't cover the
  degree year.

- **Building the base**: follow the sections below Fit check, with the
  base's Requirement list (SKILL.md step 2) in place of a posting. A rebuild
  always replaces both versions together.
- **Applying to a Job**: run the Fit check and send the current file for the
  Job's market. Nothing is built.

## Fit check

For a Job, this replaces SKILL.md steps 3–9.

**B1. The Base Resume goes unchanged to every title** (moved unchanged from
the Quality bar, #1045; research B1, the job seeker, 2026-10-08, #83). The
Fit check shows how much of a posting's core is a Gap. A Fact is never
reworded to close a Gap, and a posting that is mostly Gap is still sent the
Base when the job seeker decides to apply. The Base aims at GTM engineering /
RevOps and Founder's Office / BizOps only (#1037 D9: "sales engineeer
shouldnt be included. thats completely different job.").

**Step 0, still open?** (#688) Before step 1, run `bun scripts/job-needs/liveness.ts <url>`
(`docs/agents/job-needs.md`, Still-open check). The Share is saved either way.
- `closed`: show the job seeker the evidence line; on their ok, set the
  Application `skipped` with a `skip_reason` ("posting closed: <evidence>") and
  stop. No Fit check.
- `open`: go on.
- `unknown` (no feed, or the feed failed): read the page in the laptop Chrome
  (`yaarjoy-navi-browser`) and pipe its text to `liveness.ts <url> --page`;
  act on that result as above. Still `unknown`: go on, and tell the job seeker
  "couldn't confirm open" beside the page's link.

1. **Market**: `india` when the employer hires in India (an Indian company,
   or a global company's India entity); `international` otherwise, a remote
   Job at a non-Indian company included.
   **Step 1b, deal-breakers?** (#689, #1154) Save the posting text to `scratch/posting-<job>.txt`.
   Read it against the rules in `docs/agents/deal-breakers.md` (years, visa abroad, pay).
   Write a verdict (`skip`, `flag` or `pass`) with, for each hit, the line copied exactly from the posting.
   For a `pass` on years, quote every years figure you saw (or write "no years figure").
   Then prove each quote, one command per quote:
   `grep -F -q -- "<quoted line>" scratch/posting-<job>.txt && echo found`
   A quote that prints nothing is not in the posting: fix the quote or drop the hit, and run it again.
   Do not give a verdict while a quote is unproven.
   Exception: on `international` the visa flag always stands. When the posting has no visa line, write
   "(no visa or sponsorship line in the posting)" as its line and skip the grep for it.
   - `skip`: show the job seeker the quoted line; on their ok, set the Application
     `skipped` with a `skip_reason` (the rule and the quoted line) and stop. No Fit check.
   - `flag`: one line per hit beside the page's link (quoted line and note;
     a visa flag reads "ask about sponsorship at screening"). Go on.
   - `pass`: go on.
2. **Requirements**: list the posting's Requirements verbatim (SKILL.md
   step 2).
3. **Judge each** against `currentBase(db, market)`'s row: its
   `requirement_map`, its `facts_snapshot`, and the left-out entries in its
   `section_survey` with their Facts. Each becomes a `FitCheckEntry`: a
   verdict and Facts as in SKILL.md step 5, plus `onBase`:
   - **on the base** (`onBase: true`): every Fact it cites is in the base's
     `facts_snapshot`
   - **left off the base** (`onBase: false`): backed only by Facts the base
     left out
   - **Gap** (`onBase: false`, no Facts)
   - **Not aimed at**: a Requirement whose need is under "Not aimed at" in
     `bun scripts/job-needs/job-needs.ts list` (#1040, #1037 D7) is shown as
     "not aimed at", never as a Gap and never as a rebuild prompt.
4. **Rebuild prompts**: check the three below.
5. **Suggestions** (#1010, D8): for each Requirement the base answers only
   weakly (`adjacent` or `translated`, on the base), and each one left off
   the base, find the printed line that should make the case (an entry's
   name, for proof to add under it) and write a `Suggestion` (`CONTEXT.md`): the
   line word for word (either version's wording, where they differ), why it falls short in one plain sentence, what the
   Requirement means underneath its words, what the job seeker has said that
   bears on it (quoted, dated; left out when nothing does), the move a
   professional would make and that move in one sentence, your
   recommendation, and the job-needs codes for the posting counts. The
   posting's words are evidence of the need, never text for the Resume. Shape:
   the header of `scripts/documents/suggestions.ts`. Done when every weak
   Requirement has a Suggestion or a reason in chat why none fits.
   Proof, once step 6 has saved the file: `jq '.suggestions | length' .lavish/fit-<applicationId>.json` prints
   a number, and it is at least the weak Requirements without a reason in
   chat (a blank Suggestions column once reached the job seeker, #1163); `null`,
   an error or a lower number: stop and ask.
6. **Show the job seeker** the Fit check on the one review page, never in
   chat (#237, #1010). Save it as `.lavish/fit-<applicationId>.json` with its
   `suggestions` (the shape is in the header of
   `scripts/documents/fit-page.ts`; the Job's Share must be saved first,
   `docs/agents/job-needs.md`), then
   `bun scripts/documents/review-page.ts .lavish/review-<applicationId>-<first 8 of $CLAUDE_CODE_SESSION_ID>.html --fit .lavish/fit-<applicationId>.json`,
   adding `--india <draft> --international <draft>` when Drafts exist. The
   build refuses a Suggestion whose line is not printed. Open it in Lavish
   (`~/.claude/lavish.md`). The page opens on the Job's tab: the Resume as
   printed, each Suggestion numbered beside its line, the Gaps, the warning
   for a need left off in 3 Fit checks, Apply / Skip and, for Drafts, Approve.
7. **Answers** come back from the page as prompts, one per press:
   - **My picks** (`tag: review-batch`, D19): the page collects every press and
     sends them together; act on `data.items` in order: `answer` and `react`
     (keep, drop or edit a version, with reasons) through `suggestions.ts`, `check`
     through `apply-readback.ts`, `line` and `gap` as below. Write the next
     versions from the reasons and edits, then rebuild once.
   - **Suggestion** (`tag: suggestion`): record it with
     `bun scripts/documents/suggestions.ts answer <fit.json> <id> <answer>`
     (`did` and `pick` take the note or the version number). Write each
     Suggestion's `variants` before showing it, and on `versions` when it
     has none (#1010, D12): 2-3 versions of a better line by this file's
     wording rules, each with its `source`: `fact` (confirmed Facts only,
     cited), `told` (rests on the job seeker's words, quoted and dated in
     `basis`) or `inferred` (your reading between the lines, its reasoning in
     `basis`; leave a detail you lack as "tell me"). The posting's words stay
     evidence, never text. A `told` or `inferred` version waits for a
     Read-back of what it rests on (`yaarjoy-navi-ingest`); once confirmed,
     cite the new Facts and set its source to `fact`. Only a `fact` version
     can be confirmed; the original stays until then, and confirmed lines
     go into a Base Resume rebuild (D5), Approve the final yes. On `did`,
     draft the note for a Read-back and write versions from it; on `untrue`,
     claim nothing and drop what rested on it. The answers live in
     `drafts/job-<applicationId>/suggestions.outcomes.json`;
     before finalize, note `suggestions.ts counts <fit.json>` in chat for the
     after-review measure (#1010 box 6).
   - **Gap versions** (job seeker, 2026-12-23: "i want possible variations so that can choose when i click i did this"): before showing the page, give each Gap the job seeker could have done (not years, not an industry) a `versions` list in its Fit check entry: 2-4 likely versions of how the work went, by the Scenario method (SKILL.md), each built from their Facts and records. The page shows them lettered under **I did this**, with "None of these"; several can be ticked ("i want multiple choices", 2026-12-23), and the ticks fill the note to edit, and the note is a `gap-did` like any other.
   - **I did this** on a Gap (`tag: gap-did`): keep it with
     `bun scripts/documents/suggestions.ts gap <fit.json> "<requirement>" "<note>"`,
     then take it into a Read-back (`yaarjoy-navi-ingest`). It becomes a Fact
     only there (D6).
   - **A note on any line** (`tag: line-note`, D14): reword, move up or
     down, cut or comment. Turn it into a Suggestion on that line with
     versions; a cut waits for the job seeker's confirm (D3).
   - **Apply**: `bun scripts/documents/fit-page.ts apply <file>` (the
     Application stays `prospect`), then the form is filled.
   - **Skip**: `bun scripts/documents/fit-page.ts skip <file> "<reason>"`
     sets `skipped` with its `skip_reason`. The Fit check is not kept
     (ADR 0006).
   - **Approve**, and the Changes list, as in Review below.

Done when every Requirement has its verdict, its Facts and `onBase`.

When the application has gone out on the job seeker's go-ahead, run
`bun scripts/documents/fit-page.ts submit <file>`. It calls `sendBase(db,
{ applicationId, baseId, fitCheck, translations, sentAt: <now> })`, which
copies the base's row onto the Job's Application with the Fit check, sent.
A skipped Job gets no row; its `skip_reason` says why.

### Rebuild prompts

Raise a base rebuild with the job seeker, who decides, when any of these
holds:

- **Left off three times**: `bun scripts/documents/log.ts left-off` lists
  every left-off Requirement from earlier Fit checks. The same need, in any
  posting's wording, left off in 3 of them, this Job's included.
- **Outcome pattern**: `docs/fit-playbook.md` has a Learned entry that bears
  on the Resume and is newer than the base.
- **New Facts**: a confirmed Experience or Skill in `citationChecklist(db)`
  or `builder_skill` that the base's `section_survey` neither used nor left
  out is new since the base. Raise it when its Facts would beat a Bullet on
  the base.

## Build the Selection

The Selection is a `ResumeContent` (`resume/build.ts`): `person`, plus
`sections` in the order the Resume shows them. The Section types are
`summary`, `experience`, `projects`, `education`, `leadership`, `skills`
and `certifications`. Each appears at most once and is never empty. There
is no Links Section.

- `person`:
  - from `navigator.db`'s `profile`: `full_name`, `address` as the
    location, `email`, `phone`
  - `profiles`: the LinkedIn and GitHub URLs in `builder_linkable_artifact`
    with `kind='profile'`
- An Entry's org, title and dates: read fresh from `builder_experience`. A
  hand-typed date once shipped wrong.
- Every claim is `{ text, facts }`; `facts` holds the Facts the picked scenario was saved as, and may be empty (#1134). A `link` prints as its short address (`github.com/codeapplied`), clickable.
- Within a Section, order Entries most-recent-first (by end date, or start
  date if ongoing). Nothing else orders them.
- Bullets per Entry: a short internship (about a quarter of a year to half a year) takes 2 to 4 Bullets
  (#1166, replacing "no count band"; the job seeker, 2026-12-17: rule 6 "change"; a longer or
  more varied Entry gets more only when each Bullet shows a different achievement, and
  a split into titled sub-entries is the job seeker's call); each shows its own action, though two Bullets may share a context
  (Quality bar suggestion C1) and prints on at most 3 lines (H4, #1071; 1 to 2 preferred),
  and an Entry admitted by a hold-back path below gets one line, no XYZ. An
  Entry with less to say stays short. The longer a Section's Bullets run, the
  fewer it keeps: Claude picks each Section's count so the Resume fits two pages
  and the Summary keeps its line budget, and the job seeker corrects it on the
  review page (#1071 D2, D3; no fixed numbers).
- Education: the market's lines per E1 and E2 (Base Resume, above). A gloss goes on the
  `degreeField` line and cites its ranking or accreditation Fact, so
  `verify` checks its numbers. `location` is its own field, never part of
  `school`.
- `leadership` ("Leadership & Activities") holds positions of
  responsibility and achievements together.
- `summary`: the first Section, at most 2 printed lines ([Quality bar](quality-bar.md)
  H4), its content by suggestion U1. `claim` holds the Fact-cited sentence (its opening is the headline);
  `profileLine`, when the job seeker kept Profile statements (CONTEXT.md),
  holds one more sentence in "can do" or "focused on" wording, citing them
  as `viewpoints`, `goals` or `attributes` ids (Quality bar U3). A Bullet may
  also carry `viewpoints: [id]`, one `saw` or `believe` viewpoint that
  `viewpoint_fact` links to a Fact the Bullet cites, never a goal, an
  attribute or a `quoting` one (#1103).
- `skills`: `groups`, one printed line each, `{ label, items }`. Each line
  is one broad function, its Skills first, then the Tools used for them
  (Quality bar K2). Leave `kind` unset so the line can mix them; set it
  only for a line that must be all `skill` or all `tool`. Traits show inside
  Bullets (Quality bar S5), so no group lists them. A Languages group waits
  for a recorded language beyond English. Items print by the picked scenarios and the job seeker's "can use today" word, with no check gating them (#1134;
  `bun scripts/portfolio/profile.ts trace <content.json>` still shows each one's
  tier and evidence). A Skill with no linked Fact may print on a kept Profile
  statement: `profileCites: { "<item>": { attributes: [id] } }` on
  its group. A Tool never takes one.

- `keeps`: what the job seeker chose to keep, `{ item, said, on }`, their
  words quoted. Start every rebuild from the last Base Resume's `keeps`; a
  kept item stays on the page until the job seeker says to drop it, and
  suggestions W2 and D2 never cut it. When a kept item doesn't fit,
  ask the job seeker what gives (#765: "Change the rules and decisions made
  already. Adapt if needed rather than removing the rule.").

Done when every Bullet rests on a picked scenario or a Fact on record
(`SKILL.md`, Scenario method) and reads right by [wording.md](wording.md).

## Compile and cut

Save the Selection as `/home/joy/navigator-data/drafts/issue-<n>/<name>.json`
(`job-<application id>` outside an issue; SKILL.md, Where Drafts live) and run
`bun resume/build.ts [--issue <n> | --job <id>] <that file> <name>` rather than
estimating length. It prints `pages`, and on a build over two pages, the
lines over. It writes the Draft beside it as `<name>.pdf`, `.txt` and
`.json`. Each cut below is an Edit to that JSON and a rerun. Name it as the
final file plus `-draft` (`Navaneeth-Joypal-Resume-I-draft` for India,
`Navaneeth-Joypal-Resume-G-draft` for international), so each rebuild
replaces the last Draft for that market and the name carries no target
label (#768; a Draft's name reaches any service it is uploaded to). When the build runs over two
pages, or something new needs room, make it in this order:

1. **Tighten spills.** Reword each Bullet whose last line holds a word or
   two until it fits one line less. Shortening follows D1 and D4 ([wording.md](wording.md), Truth qualifiers):
   truth qualifiers and numbers stay whole, detail lists go.
2. **Cut Bullets, weakest first**, each to its Experience's Story card:
   1. Bullets mapped to no Requirement.
   2. Whole low-relevance Sections or Entries.
   3. Bullets mapped only to context terms.
3. **Merge a pair** only when the two Bullets are equally strong.

The Resume stays within two pages with no sub-headings inside an Entry. Source: the
job seeker, 2026-09-29 (issue #68, S4a), and "s4a order- go".

Two paths hold a Leadership & Activities entry back
until the rest of bucket 1 is cut. Either one is enough:

- **Trait match** (ADR 0002): `builder_attribute` tags it with a trait the
  base's target roles credit, per step 2's research: leadership or initiative
  for a people-facing, leadership-selling or civic-adjacent role. This is
  decided fresh each build: for a purely technical screen the entry is
  first-cut like any other.
- **Outlier recognition** (ADR 0003): it carries a singular, named external
  recognition, such as an award, a competitive or verified record, or a
  notable quantified scale. A true fact that merely has nowhere else to go
  doesn't qualify. The path is role-independent, but strictly backfill: it
  never displaces a Bullet that answers a real Requirement, even a weak one,
  and it gets no pass on the Scenario method.

Either way, gloss an unfamiliar institution or event in one clause (NCC,
Swachh Bharat, Asia Book of Records), so the reader sees a fit signal
rather than a bare name.

## Leftover space

Leftover space is filled by suggestions W2 (Quality bar) and W3 (below), and
a page that still looks sparse is reported to the job seeker (W5), never
padded.

## Build suggestions

How a Draft is built, not how the page reads. Suggestions since #1045 (sort
approved 2026-12-01, Q-1045-1): nothing checks them and none blocks a Draft.
Their ids are kept. D4 moved to [wording.md](wording.md), Truth qualifiers;
B7 to `SKILL.md`, step 9.

- **P4.** Every story gets a bullet-quality Framing; one left off the page
  is routed by name to a Story card, a Case study or LinkedIn copy, and the
  build report lists it (#83).
- **W3. Backfill order:** a leadership item with a stated scale, then Skills
  items the picked scenarios support. Entrance-exam scores are never backfill
  (E1) (#63).
- **W5.** A page still sparse after W2 and W3: show the job seeker the items
  W2 rejected and why, and let them choose (#63).
- **S4.** A college-era entry is cut for failing a gate, not for its year
  (commit ec21a86).
- **S6.** Flag an entry whose date against college enrollment is unknown
  (commit ec21a86).
- **B3.** Skills candidates are the most frequent requirement terms across
  both target families, in the postings' own spelling; the picked scenarios decide which
  print. Nothing is added for coverage alone (#83).

## Verify

`bun resume/verify.ts <drafts folder>/<name>.json <drafts folder>/<name>.pdf`,
as in SKILL.md step 7. With the PDF, it also measures the page. A
`layout-edge` or `layout-gap` finding is a template bug: fix
`resume/template.tex`, rebuild, and add the case to `resume/layout.test.ts`.
Its resolution is that fix, never an acceptance.
`verify` checks only what gets a page rejected by sight or parser (page count,
layout, parse, links, line lengths, pattern Claim limits), never a claim's truth
(#1134 D3). Read the prose Claim limits for the Experiences the Resume cites from
`builder_claim_limit` before any Draft is shown.

## Review

The job seeker reviews on the **review page**, never in chat (#230): the
Resume beside every Workstream of every Experience, In, Partly in or Out,
with each Out's reason and who decided. It is their only window into the
Portfolio, so it shows everything the data holds. For a Job it is the same
page opened with `--fit` (Fit check step 6), on the Job's tab first (#1010).

1. **Build it**: `bun scripts/documents/review-page.ts
   .lavish/resume-review-<first 8 of $CLAUDE_CODE_SESSION_ID>.html --india
   <drafts folder>/Navaneeth-Joypal-Resume-I-draft.json --international
   <drafts folder>/Navaneeth-Joypal-Resume-G-draft.json` (without the two flags
   it shows the current Base Resume). A confirmed Fact in no Workstream
   means new material: draft its Workstream first (`portfolio/portfolio.md`,
   `workstream`) and show it on the page for the job seeker to correct.
2. **Open it** in Lavish (`~/.claude/lavish.md`) and poll.
3. **Answer each Why?** in the Conversation panel: the needs the item
   answers, what it beat, the rule that applied.
4. **Work the list** the job seeker sends: account for every item. Apply
   each action at its reach (*Claude picks* means yours to choose: the
   narrowest the note reads as, D10 of #1010): *this item* or *this section* edits the
   Selection; *every Resume* is proposed as a Claim limit, or by the Quality
   bar's Adding a rule test as a rule or a suggestion, on their yes. Route each thought: a career story or
   correction goes through `/yaarjoy-navi-ingest`; an idea for Navigator
   becomes a proposed issue; a critique of a choice is answered, and a
   repeat becomes a proposed rule. An item that touches a claim runs the
   Sweep first (`SKILL.md`, step 8, #1168). Rebuild, verify, rebuild the page, and
   reply with what changed.
   **Record each Change outcome** (#700) before the rebuild, in
   `<drafts folder>/Navaneeth-Joypal-Resume.outcomes.json` beside the Drafts (`--outcomes <file>`
   overrides): `{ sentAt, sentCount, outcomes: [{ market: "india" |
   "international" | "both", group, pos, outcome, reply, text? }] }`. `sentAt`
   is the UTC time of the send, `sentCount` the items it held. `outcome` is
   `Kept` (left as drafted), `Reverted` (taken back to the base; set `text` to
   the reverted wording, as it no longer shows as a change), `Rewritten`
   (reworded again) or `Answered` (a question, no edit), and `reply` is one
   line. `group` and `pos` are the change's group and position on the tab.
   The rebuilt page shows them on the cards and keeps them across reloads.
5. **On approval**, every Out Workstream, and every In the job seeker chose
   themselves, becomes a Review choice with its reason and who decided
   (`reviewChoices` in SKILL.md step 9).

**Approve button** (#686): a Draft review shows one **Approve both versions**
button on the Resume tab. It asks "Approve both versions?" and refuses while
Your list holds items. The press reaches you as a prompt tagged `approve`,
apart from the list's `tracked-batch`. Take it as the job seeker's yes for
both versions: finalize, log, PR (Finalize, below), then report in chat. Word
every write's approval as "approve (review page)". A chat reply of "approved"
no longer finalizes: finalize needs the press's hashes (#783), or the job seeker's `approve <code> <code>` (Approve in chat, below). The job seeker approves either way, by the press on a page rebuilt from the current Drafts or in chat (#1043, 2026-11-30: "change it, i can approve from here too if i want to"); when they say "approve" alone, send the two fingerprints and ask for the codes. Never
build a press from the files yourself.

**Approve in chat** (#775, #1043): the codes bind the approval to the exact PDFs, with the tunnel up or down. With the tunnel down (`bun scripts/browser-doctor.ts` fails) the page and its Approve press are skipped as well:
1. Send both PDFs with `SendUserFile`, each with its 8-character fingerprint
   (`fingerprint(pdfPath)` in `resume/build.ts`: the first 8 characters of
   `sha256File`), and its absolute path.
2. Post the findings and the Your list items in chat; take changes from chat
   replies, rebuild, and send the PDFs again with their new fingerprints.
3. Approval is the job seeker's own message `approve <code> <code>`, the
   fingerprints of the PDFs they last saw. Never type or copy the codes into
   the approval yourself: only codes in their message count. A plain
   "approved" is not enough.
4. Call `approvalFromCodes([codes], ...drafts)` (`resume/build.ts`), then
   `saveApproval(folder, press)`, then finalize as for a press (#783). A wrong
   or missing code refuses, naming the PDF; the Drafts must be unchanged since
   the PDFs were sent.

The press is kept as `approval.json` in the Draft's folder (#799): when the
`approve` prompt arrives, call `saveApproval(folder, press)` (`resume/build.ts`)
with its `data` before anything else, so a later chat can finalize without a
fresh review. `finalize(result, path)` with no press reads that file, prints
when the press was made (IST), and removes it once no PDF it names is left.

**No approval prompts while the job seeker is still working** (2026-11-01,
issue #709: "after every small change and when i need to still work on the
resume. you ask for approve. i want to change that"). Apply each edit, rebuild,
verify and say what changed, without asking for approval or ending the reply
on the Approve button. Finalize only on the Approve press, or the job seeker's `approve <code> <code>` in chat (Approve in chat).

Done when the job seeker approves on the page (or in chat, by codes), with every list item
accounted for.

**Work in progress** (2026-10-14, "approved for now. i need you to adapt
the page in future"): when the job seeker asks for a change to the page, or
it hides something they need, propose the change and make it in
`scripts/documents/review-page.ts` on their ok, with its test.

**An outside checker's report** (ApplyBuddy, Weekday): [wording.md](wording.md), Learning from an outside review.

### Cold review

Off until the job-needs tally reaches 10 Shares and the job seeker confirms
its list (SKILL.md step 2, #234): the old list holds needs cut to the job
seeker's own history, which biased the reviewer (#230, R5). After that it is optional: the job seeker asks
for it. Then dispatch the `yaarjoy-navi-resume-review` agent with the PDF path, the
target (the base's Requirement list and market) and the Quality bar path. It
judges the three standard-reading rules (R1–R3) and nothing else: the hard
core is `verify`'s, and suggestions bind no one (#1045). Pass nothing from the
Portfolio: its read is cold on purpose. Then, for each item in its report:

- **Flag**: fix the wording and rebuild, or, when the flag rests on a
  Portfolio fact the reviewer can't see, write down why it stands.

Re-review after each fix to a Bullet, an Entry, the Summary or which
Sections appear, at most 3 rounds. A minor change (a Skills label, item
order, dropping or restoring a Skills item) gets `verify` and goes
straight to the job seeker, with no review (the job seeker, 2026-10-07:
"dont run the cold reviews when i am making minor changes"). Done when the
report has no flag left without a fix or a written reason. Show the job
seeker the last report's six-second read, and whatever is still open.

## Finalize

On approval, run `assertApproved(press, indiaResult, internationalResult)`,
then `finalize(result, baseResumePath(market), press, portfolio)` for each market, both calls inside one `withWrite("Approve press <pressedAt>", (portfolio) => ...)` (`scripts/portfolio/write.ts`, which always closes the session), so the press also confirms the Line evidence the page showed (#813)
(`resume/build.ts`; `baseResumePath` in `resume/base-resume.ts`:
`data/resumes/current/Navaneeth-Joypal-Resume-I.pdf` for India, `-G.pdf` for
international; the file name is what a recruiter sees, so it never carries an
internal label). `press` is the `data` of the review page's `approve` prompt:
the sha256 of both PDFs on the page and of each one's Selection JSON (#783, #786). One press is the yes for finalize,
log and merge, for the files it names and no others: a Draft rebuilt after the
press is refused, naming the file, and needs a new review and press. The PR body
records the press's `pressedAt` (converted to IST) and both hashes. Finalize also refuses
anything over two pages, replaces the last Base Resume's PDF and Selection JSON at that
path, then deletes the Draft. That path is the one file the job seeker
opens to send it. Log it with that `path` and `body: readPdf(path).text`
(SKILL.md step 9): the log row is the record of each version; git history
holds the earlier files.
