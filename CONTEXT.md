# Navigator

A personal tool for a job seeker to find and track open positions gathered from many sources, and to write everything an application needs from one record of their career.

## Language

**Job**:
An open position at a company that a job seeker could apply for.
_Avoid_: Role, opening, listing, vacancy

**Application**:
The job seeker's tracked handling of one Job, or of an approach to a company with no Job yet, from preparing it (a prospect) through the decision to apply or skip, to the outcome. Every Sent Document belongs to one.

**Standing Application**:
A permanent Application that Documents written for no particular Job are logged against, such as the Base Resume or LinkedIn copy. It is never prepared, applied to or skipped, so it stays a prospect for good.
_Avoid_: Placeholder application, dummy row

**Fact**:
A true statement about the job seeker's experience, project, position, skill or credential, as it happened. A credential's Facts include what an official body says about the institution that awarded it (a ranking or accreditation), named with its edition. No Document claims anything that no Fact supports, except a Resume Bullet resting on Line evidence that passed its Line drill (#812).
_Avoid_: Entry, record, achievement

**Benchmark**:
An outside figure (an industry standard, a publication, a news report) that Claude fetched to give a claim scale, stored with its source name, link and date. It is never the job seeker's own result: no Fact holds it as theirs and no Resume prints it as theirs (#1116).
_Avoid_: Stat, metric

**Framing**:
One way of telling a Fact, or a group of Facts, for a particular discipline or audience. It chooses what to emphasise and adds nothing the Facts don't hold. One project can have several Framings. A Framing is kept and reused: writing for a Job starts from the saved Framing for that discipline, adjusts it, and saves the better version back, so every Document for that kind of role tells the same story.
_Avoid_: Version, rewrite, spin

**Workstream**:
One distinct piece of work inside an Experience, such as the tender tracker or the CRM cleanup, grouping every Fact about it. Every confirmed Fact sits in one Workstream of its Experience. A Resume review shows each Workstream In, Partly in or Out, so what stays off the page is as visible as what goes on.
_Avoid_: Story (raw stories and Story cards already use it), project, sub-project

**Review choice**:
One In/Out decision the job seeker makes on the Resume review page, about a Workstream or a Fact, with its reason and who made it (the job seeker, a rule, or Claude). It is logged with the approved Resume, so the next review starts from it.

**Change outcome**:
What Claude did with the job seeker's comment on one change in a Draft: Kept, Reverted, Rewritten or Answered, with a one-line reply. The review page's Changes tab shows it on the change's card (a Reverted change folds into a list at the bottom) and keeps it in a file beside the Draft. Distinct from a Review choice, which is the job seeker's In/Out decision logged with the approved Resume.
_Avoid_: Result, response

**Bullet**:
One rendered line-item under an Entry on a Resume, drawn from one or more cited Facts via a Framing, or from its Line evidence (#812). A Framing is the editorial choice of what to emphasise; a Bullet is that choice's specific wording in one build — the same Framing can render as different Bullet text across builds.
_Avoid_: Line, item, entry (Entry is the whole block a Bullet lives under, not the Bullet itself)

**Selection**:
The agent's choice, for one build, of which confirmed Experiences and Bullets go on a Resume, plus the build's target and instructions. Decided fresh each build by the agent's own judgement, following the `/yaarjoy-navi-write` skill — nothing mechanical grades it, but the finished Resume is reviewed against the Quality bar. The act of producing one is *curating*.
_Avoid_: Shortlist, build spec

**Entry**:
One Experience's block within a Section: an org, a title, a date range and, except for Education, the Bullets drawn from its Facts. How two Entries in the same Section are told apart, and how a Section's own boundary is marked, is the Template's choice, not something a Selection sets.
_Avoid_: Item, row, block

**Document**:
Anything the agent writes from the Portfolio for the job seeker's career: a Resume, Cover letter, Form answer, Story card, LinkedIn copy, Outreach message, Case study, Proposal letter, Platform profile or Gap report. Every kind draws its claims from Facts. A Document is either sent or private.
_Avoid_: Output, deliverable, pitch, asset

**Sent Document**:
A Document someone other than the job seeker will read: a Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study, Proposal letter or Platform profile. It obeys every Claim limit, carries motivation only in words the job seeker gave or confirmed, never shows Self-assessment, and is logged against the Application or Proposal it went with.
_Avoid_: Public document, external document

**Question bank**:
Every form question the job seeker has been asked, word for word with its character limit and type (knockout, motivation, behaviour, skill, logistics), and every Answer version of it, kept in navigator.db (`question`, `answer_version`). A new question starts from the closest earlier Answer version, found by question type, then Title family, then company stage and industry, preferring one that got a reply. Form questions only; interview questions are not in it.
_Avoid_: Answer library, FAQ

**Answer version**:
One round of the answer to one question: its text, what changed and why, the traits a blind reader named and its scores, the job seeker's approval, a private note on why it is worded that way, whether it was sent, and the reply the Application got. Every round is kept; a Draft still holds only the latest file.
_Avoid_: Draft, revision

**Job scorecard**:
A per-Application card the blind reader scores Form answers against: the outcomes the role is hired for and 4-6 weighted traits (curious, ownership, handles ambiguity and learns fast are always in), each with 1-5 behavioural anchors written in the company's own words and quoting the page they came from. It is built from the posting's full text and the company's own pages and saved with the Application (`job_scorecard`), so every round of every answer is read against the same card. A trait earns credit only from an action the answer shows; a claimed adjective earns 0.
_Avoid_: Rubric, checklist

**Private Document**:
A Document only the job seeker reads: a Story card or Gap report. It is written for preparation, so it tells the full truth — Claim limits don't bind it, and it may show Self-assessment and learnings. It isn't logged.
_Avoid_: Internal document, notes

**Resume**:
The Document built as a PDF from Facts, told through Framings. It is one or two pages (at most two; one until 2026-12-18, spec decision 5). The Base Resume is the only Resume: none is built for a single Job.
_Avoid_: CV, tailored resume

**Draft**:
A Document of any kind written but not yet approved or sent by the job seeker. It lives in the shared data folder (`navigator-data/drafts/issue-<n>/` or `job-<application id>/`), and that copy is the one that counts. Only the latest Draft per target is kept; approval comes from the review page's Approve button, and makes a Resume; sending a Document makes it Sent. Either removes that Draft's files; other Drafts beside it stay.
_Avoid_: Version, build, v4o

**Base Resume**:
The one approved Resume, got right once and sent unchanged with every Application and when there is no Job. Jobs titled GTM engineering, sales, marketing and the like ask for much the same work, so one Resume serves them all. It has an India and an international version, which differ only in how Education is presented; a Job gets the version for where it is based. Approving a new Base Resume replaces the old one; what each earlier one said survives only as its Sent Document record.
_Avoid_: Master resume, template (the Template is the layout), standalone resume

**Quality bar**:
The written rules for whether a Resume would be rejected for its page, as opposed to whether its claims are allowed: a hard core that `verify` or the parse check catches, and three standard-reading rules with interview or hire evidence that the cold reviewer judges. Every other page preference is a suggestion, which nothing checks (#1045).
_Avoid_: Rubric, checklist, standards

**Reader**:
Anyone who reads the Resume: a founder or co-founder who decides (the primary Reader, #1046 D6), a manager from another function, an HR generalist, a recruiter. The Resume is written so each can say what the job seeker does and what changed because of it, without knowing sales-tool words.
_Avoid_: Recruiter (one kind of Reader, not the only one)

**Screener**:
The keyword or parse check a Resume passes before a person reads it, such as an applicant tracking system. Specialist words the Screener looks for live in Skills, so the Bullets can stay plain for a Reader.
_Avoid_: ATS bot, filter

**Artifact**:
Something that exists outside the job seeker's own words and shows an Experience happened or what it produced: a file, a URL, a published post, a deck, a news article, a video. An Artifact can be the source a Fact is drawn from, or a link a Document points a reader to. A Sent Document links only a public Artifact of the job seeker's own work, never a company's private file, and never someone else's work such as a forked repo or a research source.
_Avoid_: Evidence (that word already means what backs a trait), proof, attachment

**Portfolio**:
The job seeker's career context, arranged as a timeline: raw stories, and what is taken from them — Facts, narrative context, outcomes and recognition, skills and tools, learnings, the people and organisations involved, the evidence that exists outside the job seeker's own words, domain tags, capabilities, working style and traits.
_Avoid_: Context, profile

**Inbox**:
The folder where the job seeker drops raw material about their career, in any file format. Its files stay as the original sources; the Portfolio is built from them by the agent and kept up to date as files arrive.
_Avoid_: Stories folder, uploads

**Work export**:
A read-only copy of the records of the job seeker's work (mail, calendar, files, CRM records and their change history) pulled from a former employer's systems as proof of their work, together with the company records needed to read them, such as colleagues' deals in a shared pipeline. It is kept as pulled; its confidential specifics (client and contact names, prices, internal financials, colleagues' names) become descriptive placeholders whenever anything taken from it reaches a Read-back, Fact or Document, while the job seeker's own counts and outcomes stay as they are. Facts and their numbers are drawn from the job seeker's own part of it; a Sent Document never links or quotes it.
_Avoid_: Dump, backup, archive

**Stand-in source**:
Another person's first-person account that the job seeker adopts as a template for their own experience, dropped in the Inbox in place of typing their own story. Every specific in it (employer, dates, tools, numbers, events) is a placeholder until the job seeker gives the real version, and its words are never quoted as theirs.
_Avoid_: Template, proxy story

**Memory prompt**:
Held material shown to the job seeker to help them recall their own work: company data that isn't a record of their own action, or the agent's analysis of any held data. It is never the source of a Fact or a Fact number; only what the job seeker then recalls, in their own words, is.
_Avoid_: Evidence, source, hint

**Reference**:
Outside material (a video, article, book, talk or post) the job seeker shares for its ideas, not as evidence of their own experience. It becomes a new or upgraded skill, agent or tool, a playbook note, a Viewpoint or Goal, or nothing, as decided with the job seeker. When the job seeker says it describes them, it is a Viewpoint, Goal or Stand-in source to confirm in their own words, never a Fact or trait on its own.
_Avoid_: Artifact (that shows the job seeker's own work), source, resource

**Briefing**:
The agent's short account of a whole Reference, given before deciding what to do with it: what it claims, what could be acted on, and what is weak or unproven.
_Avoid_: Summary, digest

**Operator's card**:
One page that ships with anything built from a Reference that decides for the job seeker: what it does, when to use it, what it decides, the assumptions it takes from the Reference and whether they were checked, and how it fails. The job seeker runs it once on a real case, with each step explained, before relying on it.
_Avoid_: Manual, readme

**Claim limit**:
A rule the job seeker sets on how an experience may be told, which every Sent Document obeys.
_Avoid_: Guardrail, disclaimer, caveat

**Build rule**:
A rule about how a Resume is built that binds every Resume, such as at most two pages. A Claim limit is set by the job seeker; a Build rule is set by the design of the machine.
_Avoid_: Fit rule (its older name), guardrail, check

**Requirement**:
One stated need or responsibility on a Job's posting, or on the Base Resume's own list, which holds the needs that recur across Shares and the target families' Market sample postings. A Job's Requirements are judged in its Fit check; the base's are judged against the whole Portfolio when building its Selection.
_Avoid_: Qualification, must-have, ask

**Share**:
A posting the job seeker passes on for the job-needs tally, as a link, a screenshot or a mention with no posting behind it, whether or not they apply. Each Share's needs are kept in its own words, each under a Market sample code. A need stated by at least 20% of Shares and target-family Market sample postings together, and never fewer than 2, is on the Base Resume's Requirement list; the job seeker's own history adds nothing to it.
_Avoid_: Sample, lead

**Market sample**:
Real postings pulled from company job boards and LinkedIn for the target-role map, kept in `market_posting`, `market_need` and `market_code` of navigator.db. The job seeker's Shares are counted in it, marked as theirs. It is kept apart from Shares. Only the postings of the target families (GTM engineering / RevOps, Founder's Office / BizOps, confirmed 2026-11-02, #717) feed the Requirement list, counted with the Shares. The job seeker judges it a batch at a time (`market_review`; the batch page was removed in #1260); a job they pick APPLY becomes a `prospect` Application, never a Share.
_Avoid_: Share (a Share is a posting the job seeker passes on), scrape, dataset

**Strength**, **Closable gap**, **Knockout**:
The tag the job seeker gives each market code (`market_code.tag`), one per code, applied to every posting that asks for it. A **Strength** is something they can show today with Portfolio proof, so a Resume says it. A **Closable gap** is something they can't show today but weeks of work would make provable (a course, a small project, a Read-back of work they did); it does not stop an Application. A **Knockout** can't change within the job search (years of tenure, a language, a rule they won't bend), so a posting that asks for it screens them out. For a term code (pay, place, shift), Strength means the term works for them. A Strength can still call for careful Resume wording; the tag says it is true, not how to phrase it.
_Avoid_: Gap (the Fit check's word for a Requirement with no support in the Portfolio), weakness (a Self-assessment item)

**Fit check**:
Judging each of a Job's Requirements against the Base Resume, before deciding to apply or skip. Each comes out on the base, in the Portfolio but left off the base, or a Gap. It is kept with the Base Resume as sent to that Job. A Requirement found left off the base in three Fit checks is a reason to rebuild the base.
_Avoid_: Match score, tailoring

**Suggestion**:
A place where a Fit check finds the Resume doesn't make the case for the role: one printed line, the Requirement it should answer, why it falls short, and what that Requirement means underneath its words. Each comes with versions of a better line, labelled by source: from confirmed Facts, from what the job seeker told, or Claude's reading between the lines; only a version resting on confirmed Facts can be confirmed, the others wait for a Read-back. Nothing changes until the job seeker confirms a version and approves the rebuild. The posting's words are evidence of the need, never text for the Resume (#1010).
_Avoid_: Edit, correction, keyword fix

**Sweep**:
The step after a Resume correction that touches a claim (a number, who did it, scope, a tool, verb strength): the same flaw looked for in stored rows the Resume doesn't show, and a stronger confirmed Fact looked for to use. It ends in one table; nothing changes until the job seeker answers it (#1168). A critique (a jot card kind) is what starts it; a Change outcome is what Claude did with one comment.
_Avoid_: Audit, re-check

**Title family**:
The group of Job titles that ask for much the same work (GTM engineering / RevOps, Founder's Office / BizOps). Each Application records its family, so outcomes can show whether the one Base Resume serves every family or one screens it out.
_Avoid_: Role type, job category

**Requirement translation**:
Restating a Requirement's literal wording — a named tool, credential or method — as the underlying task, decision or output it actually tests for, so a Fact built on a different tool or method can support it. Valid only when the Fact demonstrates that same task, decision or output in specifics, not merely a shared category label with it; nothing bounds how far the wording can shift except that test. The literal tool used prints in Skills, not in the Bullet (Quality bar T1, #1010), so exact-keyword screening still finds it.
_Avoid_: Skill translation, transferable skills, keyword substitution

**Gap**:
A Requirement that no Fact supports, at its literal wording or a valid Requirement translation of it. It is reported to the job seeker in a Gap report and never written in a Sent Document.
_Avoid_: Missing skill, weakness

**Episode**:
One cited moment of the job seeker's behaviour (a quote from a story) that backs a trait or ability. The profile counts distinct Episodes, "yours" (confirmed) apart from "my reading" (Claude's inference) (#778).
_Avoid_: Proof item, example

**Setting**:
The experience an Episode happened in (a job, a course, a position). A trait or ability needs Episodes in more than one Setting (#778).
_Avoid_: Context (a different table)

**Trait layer**:
The `attribute` table's competencies, read as counts of Episodes and Settings in words. Only persuasion, leading and learning from experience also get a level (#778).
_Avoid_: Personality score

**Skill**:
An ability the Resume names in its own words (CRM data hygiene), standing for one entry of ESCO, the shared skill list, in the job seeker's profile. It prints when a confirmed Fact or a picked scenario backs it (H7's gate retired by #1134). A Skill that a degree or a role alone backs, with no Fact, is "background only" (tier c): it counts for matching and the Gap report, never for print. The three tiers are a, a linked Fact (prints in the Skills line), b, an episode (shows in a Bullet or the Summary), and c, background only. A whole-person ability (empathy, street smarts) shows through Bullets, never as a Skill word.
_Avoid_: Competency, keyword, soft skill

**Tool**:
A named product the job seeker used (Pipedrive, Clay, Claude Code). It prints when a confirmed Fact is linked to it, or on the job seeker's word that they can use it today, itself saved as a confirmed Fact (H7's gate retired by #1134). No Bullet needs to show it.
_Avoid_: Software skill, platform

**Line evidence**:
The working behind one Bullet's exact wording: the raw data it came from, how the result was worked out, whether it is exact or estimated, and the job seeker's part against the team's. It lets a Bullet rest on the work itself instead of a confirmed Fact (#812); the Approve press confirms it. A changed wording needs new Line evidence. Since #1134 it is a tool, not a gate: a Bullet may rest on a scenario the job seeker picked instead (ADR 0011).
_Avoid_: Evidence (that is the agent's reading of outside checks, #754), proof, citation

**Line drill**:
The tests a Bullet resting on Line evidence passes before it ships: a second agent recomputes its number blind from the raw data; a Bullet with no number is instead cross-examined by a cold mock interviewer, grading hold, soften or cut, and the job seeker makes the call. A number counted from the work data ships on its recompute alone (#1035 D5). New wording is checked again. Since #1134 the drill is a tool the job seeker may ask for, not a gate on a line (ADR 0011).
_Avoid_: Mock interview (that is the whole interview, not one line), test

**Derived figure**:
A number on a Resume that the builder works out from the numbers stored in Facts (a share, multiple, rate or average), not one a Fact states. It is only ever what its inputs support.
_Avoid_: Calculated number, metric

**Read-back**:
The agent's restatement of what it took from the job seeker's words, which the job seeker confirms or corrects. Nothing is a Fact before that. One Read-back covers everything drafted from a source at once; the job seeker answers the whole batch in one reply, and each item in it is confirmed or corrected on its own. A gap in what the job seeker said (a tool, date, duration, who did it) is filled by Claude from how the work is normally done and read back as a plain Fact, with a private note of what was filled; Claude asks only when a claim is itself unclear or contradicts a confirmed row (#1116, reversing #28).
_Avoid_: Recap, summary

**Template**:
The layout every Resume is compiled into — its type size, margins, and the shape of each kind of Section. The Template fixes how a Section looks; the Selection chooses which Sections appear and in what order.
_Avoid_: Format, style, theme

**Section**:
One named block of a Resume (Summary, Experience, Projects and Papers, Education, Leadership & Activities, Skills, and so on), chosen per Resume along with its order. Every Section the Template knows has a fixed shape; a Resume picks from them and doesn't invent a new shape.
_Avoid_: Block, group

**Section survey**:
A Resume's record, per Section, of every confirmed Experience (or Skill) it used and every one it left out, each left-out one with its reason and the Facts behind it. Logged with the Resume, so a Section passed over unread shows in the log.

**Viewpoint**:
A view the job seeker holds on their field, confirmed in their own words. It is an opinion, not something that happened, so it is never a Fact; a Document may state it as their view, and ties it to the Facts that show it in practice. Its **stance** says how they hold it: *saw* (watched it happen), *believe* (their own view) or *quoting* (someone else's words, naming who said it and where). A *did* claim is a Fact, never a Viewpoint. A Bullet rests on Facts; a *saw* or *believe* Viewpoint may ride on it as one belief clause, only with a link to a Fact that Bullet cites, and a *quoting* one never does (#1103, reversing #1075 D2).
_Avoid_: Belief, philosophy, learning (a learning comes from one Experience's own work)

**Goal**:
Something the job seeker wants to learn, build or become next. It is confirmed like a Fact but claims nothing done: a Document may carry it only as intent. Once done, it becomes an Experience.
_Avoid_: Plan, aspiration, wish

**Pet project**:
Something the job seeker builds themselves, often to solve their own pain point. It never appears on a Resume; it may be shown on GitHub, LinkedIn or an online showcase. Distinct from a Goal.
_Avoid_: Side project, prototype

**Gig**:
A posted piece of freelance work the job seeker could bid on, on a platform such as Upwork or asked for directly. Distinct from a Job, even where the platform calls it a job.
_Avoid_: Job, listing, project

**Proposal**:
The job seeker's bid on one Gig, from drafting through the decision to send or skip, to won or lost.
_Avoid_: Application, bid

**Proposal letter**:
The Sent Document that goes with one Proposal: short, written to one Client's problem, and read on the platform. Not a Cover letter.
_Avoid_: Cover letter, pitch

**Platform profile**:
The Sent Document that is the job seeker's profile on one freelance platform: its title, overview, and portfolio and employment texts, written for buyers. Not LinkedIn copy.
_Avoid_: Profile copy, bio

**Client**:
A person or organisation that hires the job seeker for freelance work.
_Avoid_: Customer, buyer

**Engagement**:
One contract with a Client, from its start to its close. Finished Engagements feed Facts into the job seeker's freelance Experience.
_Avoid_: Contract, project, gig

**Self-assessment**:
The job seeker's own judgment of their strengths and weaknesses, drawn from evidence in the Portfolio and confirmed by them in their own words. It is a judgment, not something that happened, so it is never a Fact, and it appears only in a Private Document, apart from a Profile statement.
_Avoid_: SWOT, profile, review

**Profile statement**:
A line in the job seeker's own words on what they can do, are focused on or want, kept by them on a Read-back and stored as a confirmed viewpoint, goal or capability (never a weakness). It is the one Self-assessment a Sent Document shows: a Resume prints it in the Summary's profile line and behind a Skills item, as "can do" or "focused on" wording, with no event, number, ownership verb or experience claim, and every Claim limit binds it. What happened stays in Bullets (#1035); a goal or capability never rides on one, and a Viewpoint rides on a Bullet only with its Fact (#1103).
_Avoid_: Profile (alone: the skill profile is ESCO's), bio, about-me

**Side note**:
A one-cell table Claude writes in a reply, opening with 🔔 and a topic, for anything beside the main point (a hook message, a silent ignore, a problem). Each one also becomes a Catch, its `· 💡 <suggestion>` ending as the tip (#570).
_Avoid_: Aside, warning

**Catch**:
A row in the catch tray, made from a Side note: its topic plus the first words of its sentence is the name (two problems under one topic stay two rows), its sentence and 💡 suggestion show under it. The job seeker decides on each: File, Watch or Drop (#413, #570).
_Avoid_: Catch line, 🪤 line (the 🪤 forms left are `filed` and `security`)

**Handoff**:
What a chat leaves on GitHub for the next reader, a later Claude chat or the job seeker on a phone: a Stopped at comment on the chat's own issue, facts on an issue it touched, a new issue, or a repo file with a pointer. A **Stopped at** comment is one kind of Handoff, not a synonym. Where each goes: `yaarjoy-navi-handoff` (#668).
_Avoid_: Summary, progress file, `/tmp` note

**Work tab**:
A tmux tab (shown as a VS Code tab) for one top issue and its sub-issues, named `<n>-<slug>` while a build pane of that line is open in it, and `main·<topic>` otherwise. Not a Track, which is a line of work on the board (#583, #658).
_Avoid_: Track (for the tab)

**Shown** / **Hidden**:
A Work tab is Shown while a VS Code tab shows it, and Hidden while none does; a Hidden tab's chats keep running.

**One place only**:
The rule that a chat shows in one VS Code tab at a time: putting it somewhere new moves it, and the place it left closes if nothing is left there.

**Double view**:
Two VS Code tabs showing the same Work tab: one chat seen twice, so typing in one view types in both. One place only rules it out.
_Avoid_: copy (nothing is copied)

**Question**:
A build chat's ask to the job seeker, posted on its own issue by `scripts/relay/ask.ts` as a 🟪 choice with an ID `Q-<issue>-<n>`, a fingerprint and an end at most 24 h away. It is acted on once, through `useAnswer`, and its life (asked, answered, spent and the ends) is `scripts/relay/life.ts`'s table (#864). The asking chat waits for its answer with `scripts/relay/wait.ts` (#869).
_Avoid_: Prompt, choice (a choice is any 🟪 box; a Question is the build's kind)

**Plan fingerprint**:
The SHA-256 a Question's choice marker carries as `fp=`: `fingerprint()` in `scripts/relay/check.ts`, over the Question's posted text with its boxes unticked and `fp=` blanked. An answer counts only while the Question's words still match it, so a plan changed after the job seeker's yes asks again instead of riding on the old answer (#851, #863).
_Avoid_: Hash, checksum, plan ID

**Parent chat**:
The chat the job seeker asked to work on an issue: it opens the build panes for that issue's family, watches each to its end, pings a build on an answered Question, and opens the next issue's pane (#873, #869). When it is gone, the reconciler (`scripts/relay/reconcile.ts`, every 5 min) reopens an answered Question no chat spent in 10 min (#870).
_Avoid_: Commander (its old name, #848, #851, #860), launcher, orchestrator

**Clean stop**:
The state in which a parent may `/exit` its own child: still the chat the launch record names, idle, and no open Question of its own (asked, nudged, or answered and not yet spent). `family.ts` reads all three live right before typing; any failing row refuses and names it. No change map is needed. Unsaved, unpushed and git-ignored files are the `/exit` backstop's job, for every `/exit` (#924, reversing #883's change-map row).
_Avoid_: Done, finished (a child on an open issue may be clean with work left)

**Orphaned answer**:
A Question answered by the job seeker that no chat spent within 10 min, on an open issue with no live chat in its worktree. The reconciler claims the issue, opens one fresh chat for it and posts a `relay-reopened` marker, once per Question; one it may not open (unsaved work, a live chat, a closed issue, a full cap) stays on what's-waiting's list with why (#870).
_Avoid_: Lost answer, missed answer

**Ping**:
One SendMessage from the chat that launched a build to the build chat, carrying only the link to an answered Question, sent when the build watch prints `answered Q-<issue>-<n>`. The build re-reads GitHub before acting, so a ping is never the answer itself (#869, #823). Distinct from a nudge, the bot's one reminder comment to the job seeker on an unanswered Question (#864).
_Avoid_: Nudge (for chat to chat), wake, notify

**Small change**:
A change that passes the small test and so skips the issue: its target is named, it changes no earlier decision, touches no shared machinery (VM, hooks, settings, database schema, `ship`), sends or spends nothing outside the repo, needs no choice from the job seeker and is expected to finish in one chat. Size is never counted in lines. It is claimed by a draft PR on a `small-<slug>` branch (`ship open --no-issue`); its why is in the commit body and its change map in the PR description (#1207).
_Avoid_: Quick fix, tiny issue, no-issue issue

**Environment**:
Everything about how Claude works for the job seeker, as opposed to the job hunt it serves: its instructions, data structure, code, chat machinery, terminal, connections, the VM, the issue system, and Claude's own behaviour, learning and memory, with the job seeker's learning about the setup, the helpers Claude starts, cost and limits, safety and recovery (#1325 D2, D5).
_Avoid_: Setup (the old single label for all of it), system

**Repair**:
A change to the Environment. An issue holds a Repair and nothing else; work that serves the job hunt directly is **Job work** and lives in the job records. A mixed issue splits into its Repair and its Job work (#1325 D4).
_Avoid_: Task, ticket (both blur the two)

**Job work**:
Work the job hunt itself needs: an Application, an outreach, a career project. Never an issue (#1325 D4).
_Avoid_: Issue work

**Design talk**:
A conversation still deciding how something should work, as opposed to a request to do a named thing. Nothing is filed from it until the job seeker and Claude reach a shared understanding (#1325 D15).
_Avoid_: Brainstorm, planning chat

**Agreed issue**:
An issue filed from a plan the job seeker already agreed in a Design talk, marked with an `Agreed:` line. Its start check confirms it is still needed and runs the look-back trace, then the work starts without a fresh read-back (#1325 D13).
_Avoid_: Ready issue, pre-approved

**Lesson batch**:
The corrections the job seeker gives during one job run, shipped together as one change when the run ends, unless they say "ship it now" (#1325 D9).
_Avoid_: Hotfix, quick lesson

**Inferred**:
A detail Claude filled in from the job seeker's material rather than from their own words. It stays marked and out of every Document until they confirm it (#1325 D6).
_Avoid_: Assumed, estimated
