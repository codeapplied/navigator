# How to answer fellowship form questions: "something you built" and "why a nonprofit"

Read 2026-12-23. Every source URL is in the Sources table; `[S#]` points to it.

## Summary

No program in the list publishes advice on these two exact questions. The OpenAI Foundation Fellowship's own pages say only what the form asks about (experience, a project, motivation) and who the fellowship is not for [S1][S2]. The rules below are therefore assembled from adjacent primary sources. These are Paul Graham and YC partners on application answers [S3][S4][S5], Fast Forward's hiring playbook for tech nonprofits [S8], Coding it Forward's FAQ [S7], fellowship advisers at universities [S11-S13], a screening report from High Impact Professionals on 3,000 nonprofit applications [S9], and eval practice from Hamel Husain, Eugene Yan, OpenAI and Anthropic [S14-S19]. The advice agrees on four points. Lead with the plain fact. Be specific, with one real example and not a list of qualities. Show your own part, a result, and what went wrong or changed. For the nonprofit question, show proximity and evidence of caring and name what only this program offers. It must not read as a stepping stone. Gaps: I found no OpenAI Foundation, Google.org, Schmidt, USDR, Mozilla (current) or Code for America staff post that coaches written answers. Their advice is inferred from selection criteria pages. Single-source claims are marked `(1 source)`.

## Rules for "something you built" answers

1. **First sentence says what it is, plainly.** "A tool that does X for Y." No scene-setting, no marketing words. PG: give it "right in the first sentence, in the simplest possible terms"; the best answers are "the most matter of fact" [S3]. YC's own library says to lead with what, not why [S5]. (2 sources, same org; the same instinct is in the Harvard-style "claim first" advice [S13].)
2. **Name the problem and its stakes in one clause, with a real user.** Garry Tan: "if there's a story to be told about a specific user and a specific problem, start with that", and say if real people use it [S4]. Google.org's tips ask for quantified reach where possible [S6]. Cross-check: High Impact Professionals ranks evidence from claim, to role, to numbers, to impact [S9].
3. **Say what you personally did.** Reviewers cannot tell a team result from your part unless you write "I". Level 2 in [S9] ("a role in which you did the thing") is explicitly not enough, because someone could hold that role and do it badly. The prompt itself asks "what did you personally contribute", so answer it in so many words. Opposite error: claiming everything. Name collaborators in half a clause so your part reads as honest.
4. **Give technical specifics a peer would check.** Model or approach, data source, where it runs, one design decision and why. "Built a RAG system" is a claim. "Retrieval over 4k PDF forms, chunked by section because whole-document chunks mixed up clauses" is evidence. Sources: Ben Hoyt on showing what you built, "a fast subset of POSIX Make in 500 lines" [S20]; Lemma on "auditable" projects, "what did you build, what trade-offs" [S21]. Both are practitioner blogs, medium trust.
5. **Show how you tested it, with one number or one named failure.** Strongest single move for an AI project; details in the next section.
6. **Include one thing that did not work, or that you changed.** PG: "better to disclose all the flaws in your idea than to try to conceal them", since unmentioned flaws look unconsidered [S3]. The prompt asks "what did you learn from testing or using it", so a failure is the expected answer.
7. **Prefer a link to a long description.** A repo, demo or write-up the reviewer can open. YC partners ask for demos ("the difference between nothing and something is actually huge") [S22]; OpenAI's FAQ says have "links to your work ready" [S2]; Hoyt says the same [S20]. Check that links open in a private window: 9% of applications in [S9] were rejected for inaccessible links.
8. **Pick the hardest real thing, not the most impressive-sounding.** PG: "whatever you've done that was the hardest... It doesn't matter if it's not the sort of thing you'd put on a resume" [S3]. Magnitude over type.
9. **Use one project, not three.** [S9]: for a question asking for one example, give one: situation, what you did and why, result. Listing breadth loses depth.

## How to show testing and evaluation of an AI system credibly

Reviewers who know the field screen out "it worked well" (vibe checks). OpenAI's own evaluation guide lists "vibe-based evals" as an anti-pattern [S16]. What reads as credible, each with at least two sources:

- **You looked at real outputs and sorted the failures.** Husain calls error analysis "the most important activity in evals" [S14]; Yan says it starts with "Look at the Data" and finding failure modes [S15]; MIT Sloan says the same [S17]. One sentence is enough: "I read 100 real outputs and found 3 failure types; the most common was X."
- **A small labelled set and a before/after number.** "Accuracy on 80 hand-labelled cases went from 62% to 87% after I changed X." Yan: quantify "whether an experiment's updates actually improved outcomes" [S15]; OpenAI guide: collect a dataset, define metrics, "run and compare" [S16]. Small sets are fine if you say how small they are.
- **A human in the loop where stakes are real.** Calibrate automated scoring against human judgment [S16][S18]; Anthropic recommends human review of uncertain grader calls and warns graders "can fail without anyone noticing" [S19]. For a nonprofit audience, adding "a person reviews X before it reaches users" is also a values signal.
- **Name the failure mode and how you handle it.** Hallucinated fields, wrong language, edge inputs, drift. "It confidently invented a deadline; I added a check that refuses when no source span exists."
- **Do not overclaim.** Say "on my test set of N" and not "99% accurate". Anthropic notes most evals are observational and do not support causal claims without a controlled comparison [S19].
- **Real users beat a benchmark.** MIT Sloan wants end users or their advocate in the error review [S17] (1 source for this detail).

## Rules for nonprofit / motivation answers

1. **Pass the name-swap test.** Swap in a different organisation; if the answer still fits, it is generic. From High Impact Professionals' screen of 3,000 applications [S9]. Here the program is a fellowship placing you at hosts, so tie the answer to what the fellowship does (two-year full-time role inside a nonprofit's technical team, AI applied to health, education, agriculture, per the hosts page [S1]) and not to "nonprofits" in general. Cross-check: Fast Forward's hiring advice says a letter that does not speak to the mission "is a problem" [S8]; Zorlya says to give "one concrete reason from your own history" [S23].
2. **Show proximity or past service, in a sentence.** A volunteer role, a community you belong to, a problem you saw up close [S23][S10]. On-Ramps (recruiter advice): a personal connection "can help emphasize how you feel tied to an organization's mission" [S10]. If you have none, say what you read about the sector's problems and what you want to understand (S23); never invent a passion, because follow-up questions find the gap [S23].
3. **Lead with competence, then mission.** "Give back" language without evidence of ability reads as condescending [S24] (1 source, a niche job board; medium trust). Global Good Careers: "Every applicant cares about the cause. Hiring managers are looking for proof you can do the job" [S25] (same quality of source). Two weak sources agree, and it matches PG's "specific beats generic" [S3].
4. **Say what you would contribute in concrete terms.** The fellowship seeks "strong software engineers with applied AI skills" [S1], and the host employs you. Name what you can ship in a nonprofit setting (evaluation habits, small reliable tools, maintainable handover). Coding it Forward asks for communicators who make "technical concepts digestible for non-technical audiences" and independent problem solvers who work in ambiguity [S7]; Google.org's criteria ask how expertise will "be absorbed" and sustained after the fellowship [S6]. Capacity that lasts is the stated aim of the OpenAI fellowship [S2].
5. **Learning goals should be realistic and specific.** Examples: how a nonprofit decides what to build, working with the people who use the service, the limits of deploying AI where data is thin. Avoid "learn from the best" generalities. Fellowship advisers: "be specific (then, be more specific)" [S12], and keep the thought-experiment honest, not a contract [S12].
6. **Do not use it as a stepping stone.** OpenAI's FAQ: the fellowship "is not for those seeking a bridge to roles at OpenAI" and is for "those motivated by social impact" [S2]. Fast Forward: technologists who "don't care about social impact" leave quickly; mission excitement is the first screen [S8]. Do not mention OpenAI, mentorship or career upside as a reason. If you mention the mentor, frame it as helping the nonprofit's work.
7. **Humility reads well.** Name something you do not know about the sector. Coding it Forward values people comfortable "navigating ambiguity" [S7]. (Inference from two sources; no source tests this directly.)
8. **Do not recite the mission statement.** Zorlya: "A mission statement repeated back to the reader does not help" [S23]; HIP: reasons that are mostly pay, remote work or career step-up do not explain why this mission [S9].

## Fitting 200 words

Word-limit practice: HIP found the strongest applicants "use close to the full limit", and 11% of rejections were for answers that were missing or very brief [S9]. Do not write 90 words for a 200-word box. PG: cross out every word not needed [S3]. YC partner: one to two paragraphs at most [S26].

Structure, "something you built" (about 190 words):
1. What it is, for whom (1 sentence, about 25 words).
2. Problem and stakes (1-2 sentences, about 30).
3. Your part, with technical specifics (3 sentences, about 60).
4. How you tested it and the result (2 sentences, about 45).
5. What failed or changed, and what you learned (1-2 sentences, about 30).
6. A link (about 5).

Structure, motivation (about 190 words):
1. Proximity or past service, one concrete event (about 50).
2. What draws you to the nonprofit setting, tied to this program (about 40).
3. What you would contribute, concretely (about 60).
4. What you want to learn, honestly (about 35).

Openers that work: the thing itself ("I built X, which does Y for Z") or the single real event ("In 2023 I spent a weekend moving a food bank's sign-up from paper to a spreadsheet"). Openers to cut: "I have always been passionate", "AI is transforming", "In today's world" [S3][S11].

What to cut: background of how you got into the field; list of tools beyond the three that matter; adjectives about yourself; a second project; any sentence that would still be true of a different applicant; the closing line that says you are excited.

## Mistakes reviewers name

- General answers: about half of rejections in HIP's round "stayed general, describing qualities or values rather than what the applicant had actually done" [S9]. PG: "a single, specific example would be much more convincing" [S3]. Fulbright advisers: "show, don't tell" [S11].
- Marketing-speak and sweeping intros about the problem's importance [S3].
- Unconsidered flaws: if the reviewer can see an obstacle you did not mention, it is a bad sign [S3].
- Answering a different question, or the same text pasted into two similar questions [S9]; Amherst: "An excellent essay that does not answer the prompt... is unlikely to result in their choosing you" [S27].
- Answers that could go to another organisation, or got the organisation's facts wrong [S9].
- Chatbot template text left in, or a form that asks for no AI used and the answer reads as AI-written [S9]. Check the form's AI rule before drafting.
- Inaccessible links (9% of rejections in [S9]).
- A personal statement that is "a narrative version of your resume" or "a thought piece about an issue without you in the picture" [S28].
- Treating the nonprofit as a fallback; "give back" without ability [S24].
- Claiming the distinct thing is "good design" or "easy to use" without saying what you did [S3].

## Presenting long hands-on experience with a short formal work history

Sources here are weaker (blogs, one program FAQ), so treat this as guidance, not settled practice.

- Coding it Forward says experience "comes in many forms and isn't limited to work experience" and asks applicants to highlight projects that demonstrate technical ability; it accepts expertise "gained formally or informally" [S7]. That is a primary source for a program of the same type.
- Show the history as dated, checkable artefacts: repo with commit history, deployments, write-ups. Lemma: artefacts should show "you can produce", "you can explain", "you can repeat" [S21]; Hoyt: link to the repo, describe significant contributions in a sentence or two [S20].
- Say how long and in what setting, and be exact: "since 2014, self-directed; solo project, no employer" is honest and strong. Do not blur an unpaid or personal project into a job title. Reviewers run follow-ups in interviews and the fellowship has a technical assessment [S2].
- Lead the answer with the one most relevant project, which makes the formal gap irrelevant for those 200 words. Mozilla/Knight's old guidance welcomed personal projects, "ok if it was your own personal project and not something you did at work" [S29] (2015, a different program; 1 source).
- Show growth: Carl Anderson advises a portfolio that "tells a story that shows your growth" [S30] (blog, 1 source). In 200 words, one "I got X wrong first, then Y" does this.
- If the form gives a place for it elsewhere, put the timeline there, and keep the answer on the project.

## Example skeletons

Anonymised patterns; the brackets are for facts the applicant has verified, not fill-in filler.

**Something you built, pattern A (tool for a small user group)**
> I built [tool] that [does X] for [specific users]. [Users] were [doing it by hand / losing Y hours], and [consequence]. I wrote [parts I wrote]: [one technical decision] because [reason]; [other contributors] did [their part]. I tested it on [N] real [cases] I labelled by hand and found [failure type] was the main error ([rate]). After [change] it dropped to [rate]. [One failure I did not fix, and what I do about it, e.g. a person checks Z]. [N users] use it [since when]. I learned [one specific thing about evaluating or deploying]. [link]

**Something you built, pattern B (improvement of an existing system)**
> [Team/system] had [measurable problem]. I [diagnosed by reading N outputs and grouping failures into K types]. I personally [rewrote / added / measured X]; the rest was [others' work]. I compared [old vs new] on [set of N], [metric] moved from [a] to [b], but [regression in case C], so I [did D]. What I would do differently: [one sentence]. [link]

**Something you built, pattern C (personal long-running project)**
> Since [year] I have maintained [project], used by [who/how many]. The problem: [stakes]. My part is all of it: [architecture in a clause]. Testing: [how], and the biggest bug was [what and why]. I learned [lesson]. Earlier versions [what failed]. [link to repo with history]

**Nonprofit motivation, pattern A (proximity)**
> [Concrete event or role connecting you to the problem, with year]. That showed me [specific thing about how the service or the people actually work]. I want to apply [skill] where [what the fellowship offers: embedded in a host's team for two years]. I would contribute [two concrete capabilities] and leave [handover: docs, tests, a way to check the system]. I want to learn [specific: how host decides priorities / working with frontline staff / AI where data is scarce].

**Nonprofit motivation, pattern B (no direct history; honest)**
> I have not worked in a nonprofit. What I have done is [relevant volunteer or open-source work, small and real]. I read [named host report or program] and what stood out was [specific constraint, e.g. low connectivity, limited labelled data]. My skills fit by [specific]. I expect to be least prepared for [honest gap], and want to learn it from [who or what in the program].

**Nonprofit motivation, pattern C (the contrast)**
> After [N years] of [kind of work], the part I kept returning to was [specific thing, e.g. building tools for people who cannot choose another vendor]. [One example of that choice, what it cost]. In a host nonprofit I would [concrete contribution], accepting [real tradeoff: pay, slower tooling]. I want to learn [specific].

## Personal experience and emotion

Read 2026-12-23. Caveat: the readers quoted here are university admissions offices and fellowship advisers (Grinnell, Dartmouth, Harvard, Geneseo, Syracuse), writing about 250-650-word personal statements. No source addresses a 200-word work answer, so the word budgets in rules 3 and 4 are my scaling, marked as inference. Every rule below has two or more sources unless marked.

**1. Feelings appear as a moment and an action, not a named emotion.**
- Replace "I was happy / sad" with something a reader can see: "I couldn't help skipping a few steps" for happy, "her shoulders slumped" for sad. "You can't see an emotion, and you always want to give the reader something to see." [S32]. Yale admissions: "vivid language... a sense of place, and of how you're feeling" [S33].
- Pick one small moment, not a period of your life: "tiny, small interactions, as opposed to 'that year of my life'" [S31]; one day or interaction, not the whole trip [S42].
- One sensory or concrete detail is enough; do not cram all five senses [S43]. "Show first, then tell only in limited moments afterwards" [S31].
- The feeling can land through what you did next. [S40] gives an example that names no virtue ("I started setting one aside. Nobody told me to"), where the reader finds the virtue. [S39] and [S43] agree the beat after the moment is the choice or action.
- Cut "I feel / I think / I believe" openers [S37] (1 source for this detail).

**2. Vulnerability: a bounded failure helps; trauma as the whole point does not.**
- Helps: showing "an experience where things didn't go the way you expected and maybe where you weren't at your best" opens "a new dimension of your humanity" [S33]; the reflection must show you improving [S32]. PG's flaws-disclosed rule [S3] points the same way for projects.
- Tips over: past traumas written so they seem "schmaltzy, exploitative, or designed to create pity"; confessional or journal-entry detail "that could cause your reader to squirm"; a plea or whine [S34]. Dartmouth: avoid "oversharing, too much self-deprecation, or personal stories that do not have a greater relevance", and do not give the committee reasons to doubt you can do the project [S36]. Harvard: you "don't have to write about your most intimate thoughts" [S35]. Cornell: avoid the clichéd "struggle then overcame" arc; offer complications, not easy answers [S31].
- Working test (my synthesis of S34, S36): the cost or failure is small enough to say in one sentence without asking for sympathy, and it is relevant to the job the answer is about.

**3. Fitting one personal moment into 200 words (inference).**
- Scale-down of the 650-word beats in [S39] (opening moment, build, turning point, reflection) and [S40] (opening about 10%, background 15%, what changed 25%, what it means 40%, close 10%). Both put a short scene first and the reflection last, and agree the reflection is the largest part. For 200 words, with about 30-40 words for the moment:
  - Work answer, project-first: facts first (what you built), the moment sits at the turn ("the night the eval showed 40% wrong, I ..."), 30-40 words, then what you changed.
  - Motivation answer, moment-first: moment 40-50 words, what it taught or cost 30, what you will do in this program 80, what you want to learn 40.
- [S39] and [S40] both warn against "the missing lesson": a scene with no explanation of what it changed. Also avoid ending on a lesson stated as a slogan [S40].
- Open on the moment only where the form is a motivation question. For "something you built", the earlier rules (plain first sentence [S3]) still win; in a 200-word box a scene opener costs 20% of the space.

**4. Phrases and moves readers flag as fake or generic.**
- Stock sentences: "I need to be true to myself", "I learned more from them than they did from me", "Little did I know", "Every cloud has a silver lining" [S32]. Sentimental sentences such as "I felt unbound joy and hopefulness when a homeless person thanked me" [S37]; platitudes and "trite observations" [S37][S38].
- Declared qualities: don't say you are passionate or enthusiastic, tell a story that shows it [S34]; "I am a hard worker" tells nothing, a scene does [S44].
- Words you would never say aloud: "Readers can tell" [S44-adjacent: S40, S39 "borrowed voice"]. PG: plain words and simple sentences keep you honest; "if you say nothing simply, it will be obvious" [S41].
- Insincere tone: "readers may make more general assumptions about your character and integrity" [S37].
- Any sentence that could appear in another applicant's essay [S44][S34].

**5. A motivation answer earns its emotion with three plain facts.**
- A dated event or concrete interaction, a person, and what it cost or changed you. The Montana State example: "One particular afternoon in x town, I met a pregnant woman who helped me understand the role geography plays in pre-natal healthcare" [S42]: when, who, what was learned. The experience matters less than "the interpretation or impact" [S42]; Harvard: "one or two relevant, formative experiences... depth of maturity, not breadth" [S35].
- Cost accepted: Yale readers want to see where "you weren't at your best" [S33]; Grinnell says to tell "life-changing moments or moments that clarified what you want to do" [S34]. Cost here means something real you gave up or got wrong (pay, a failed launch), said once and plainly (inference from S33, S34, S36).
- End on the behaviour, not the feeling: what you did afterward (the action steps show your problem-solving [S45]).

**6. Skeletons: work and feeling together** (anonymised, brackets for verified facts).

> A. Built-something, feeling at the turn. [Tool] does [X] for [users]. I wrote [part]. In [month], reading [N] outputs, I found it had told [kind of user] [wrong thing]. I closed the laptop and went to [verify with real case]. I changed [fix], added [check], and [metric] moved from [a] to [b]. I now [habit, e.g. read real outputs before shipping].

> B. Motivation, dated event. In [year], [setting], I [concrete action] with [person/role]. [Detail: one thing seen or heard]. I realised [specific fact about how the service works / fails]. Since then I [what you did next, dated], at [cost: unpaid weekends / pay cut]. In this fellowship I would [contribution]. I want to learn [specific].

> C. Failure then care. My first version of [tool] [failed in specific way] for [real user]. [One sentence of what that cost them or you, no adjectives.] I rebuilt [part], tested on [N] cases, and [result]. That is why I want [nonprofit setting: users who cannot switch vendors]; I would bring [habit] and learn [gap].

## The emotional why: motivation and passion

Read 2026-12-23. Source quality is mixed: fellowship offices (Georgetown, Wayne State), a YALI selection-panel write-up, a lab head quoted in a Nature-affiliated piece, PG, and several commercial coaching or consultancy pages (YC Insights, The Founder HQ, Admissions Narrative, Natively, Sparkl are not program staff; treated as medium trust). Rules marked (1 source) have one.

**1. Kinds of "why" that read as genuine, and the proof each needs.** Each is a pattern from the sources, not a list any source gives.
- **Origin moment.** Needs a date, place, and what you did next. Congressional Hunger Center: "use personal stories and concrete experiences to convey your passion and motivation" [S46]; Grinnell: moments that "clarified and crystallized what you want to do" [S34].
- **A person or community.** Needs who, your relation, and what they taught you. Admissions Narrative on service essays: centre people "as real individuals with their own agency", not props [S47]; CorpsAfrica wants "a moment where you chose to show up for others" [S48].
- **A frustration seen up close.** Needs the specific failure of a specific system and your proximity (user, worker, neighbour). YC founder-fit: "experienced both the operational bottleneck and the integration problem firsthand" beats "our team is passionate" [S49]; YC Insights: "I was the user" [S50] (single commercial source for this quote).
- **A long habit of building.** Needs years, volume and public traces. See rule 2.
- **A value shown through repeated choices, or a cost paid.** Needs the choice and what it cost (pay, easier job, weekends). OSV's criteria name "turned down easier, higher-paying opportunities" and "a track record of finishing what you start" as evidence [S51] (1 source; a fellowship funder for founders, not tech-for-good hosts).

**2. Show passion through behaviour, not adjectives.**
- Readers say so directly: "'I am passionate about youth empowerment' appeared in hundreds of applications... We needed proof: names, numbers, outcomes" [S52]. Georgetown's list of words not to use opens with "Passion... Your passion wasn't just lying around" [S53]. Stockholm lab head: "just being terribly enthusiastic is not enough"; wants dedication shown by achievements, and "if someone tells me they like my papers, but can't tell me why, they don't come across as very genuine" [S54].
- Behavioural evidence, ranked weak to strong in a coaching source: a feeling, time spent ("every Saturday for three years"), something made, something changed, teaching others [S55]. OSV: "1,000+ hours without funding"; commit history "for months or years" [S51]. Admissions Narrative: nobody assigned it, so self-direction shows; focus on decisions and obstacles [S56]. PG on a habit of projects of your own [S57].
- For long self-taught history: say how long, what kept you going, one thing it made, and what you got wrong. Evidence older than the application is the point: "unless you can show a long interest, it sounds like flattery" [S55].

**3. Thread one why through both answers.**
- Georgetown: "a clear and cohesive through line"; "think about how to thread your responses back to the overarching theme" [S58]. Wayne State: "What throughline brings cohesion to your key experiences and goals?" [S12].
- Practical split (my synthesis, no source tests it): put the behavioural evidence in the work answer (what you built and why you kept at it) and the human why in the motivation answer, using the same one fact (the same user, place or frustration) in both, and not repeating text. HIP: if two questions look similar, "answer each on its own terms, rather than pasting the same text" [S9]. Where a work answer has no room, a three-word echo in the second ("as with the clinic tool above") is enough.

**4. Red flags readers name.**
- Saviour framing: swooping in to help "less fortunate people" who are a backdrop for your growth; "I am lucky and should give back" realisations readers "have seen thousands of times" [S47]. Sparkl on service writing (a coaching page): prefer "supported, partnered with" to "saved, rescued, fixed"; avoid "victims, needy" [S59]. Prefer partnership, limits and what you got wrong [S47][S59]. Strongest service essays are "more about what the writer received" than gave [S47].
- Big-picture problem talk with nothing you personally did: YALI panel reviewer says applicants "failed to describe exactly what they as individuals were doing to confront the specific challenges in their communities" [S60].
- Mission passion with no history, or a guess at the right answer: "I am passionate about your mission" "sounds like what it is" [S55]; "Don't tell me that you love the beach and you've always wanted to work with the ocean. To me, that's not passion" [S54]; "Our team is passionate about improving healthcare with AI" [S49]. Passion offered instead of fundamentals fails: "'We are deeply passionate about this problem' in response to a question about weak retention is not an answer" [S50].
- Interest that began last month, or a side project "on weekends" (OSV, for a full-time fellowship) [S51] (1 source; context differs: a hosted job is not a self-funded project, so use only the first part: show history older than the application).
- Fabricated detail: if you do not mean it, "search firms and hiring managers will know" [S10]; follow-up questions find the gap [S23].

**5. Skeleton lines, one per kind** (anonymised, brackets are verified facts).

> Origin moment: "In [month, year], [place], [a specific event]. I [action taken next], and [what it changed or what stayed unsolved]."

> Person or community: "[Name or role] at [place] showed me [one specific thing about how the service really works]. I have [maintained / helped with] it since [year], and they [what they decided or corrected in my work]."

> Frustration up close: "For [N years] I [saw / did the task] at [setting] and [specific failure, with a count or time]. I built [tool] because [nobody else would / the vendor could not]."

> Long habit: "Since [age or year] I have [built / taken apart / fixed] [kind of thing], mostly unpaid and in the evenings; [artefact: public repo, tool still in use] is the latest. [One thing it cost or got wrong]."

> Value shown by cost: "I [turned down / left] [specific easier option] in [year] to [work on X], accepting [specific cost]. [What I did in that time]."

## The applicant's view: how AI agents become expert at a task

Read 2026-12-23. The view to test: an agent has general knowledge but is not an expert at a task; with a blank instruction it does the work but not the way it needs doing; it becomes expert through the instructions, step-by-step iteration and loops the user gives it. Verdict: the core is right and matches what the vendors write. Four wording points need fixing (end of this section). Most sources are Anthropic and OpenAI, who sell these tools; the research ones (GPT-3 paper, Dell'Acqua et al.) are independent of that.

**What the sources confirm**
- **General knowledge, not task expertise, and it needs context.** Anthropic's prompting docs: treat Claude as "a brilliant but new employee... who lacks context on your norms and workflows"; the test is whether a colleague with minimal context could follow your prompt [S61]. OpenAI's agent definition has three parts: instructions (what it should do), guardrails (what it should not), tools (what it can do) [S62]. Two vendors, same shape.
- **A blank instruction gives plausible but wrong-shaped work.** Unclear prompts still let the model make mistakes (the anonymising example leaves a customer name in) while explicit numbered steps fix them [S63]. For wrong facts: OpenAI's research argues models "guess" plausibly because training and grading reward guessing over saying "I don't know", and accuracy is capped where information is missing or "ambiguities need to be clarified" [S64]. Ambiguity, not only model weakness, is a named cause. (Underspecified-prompt effect: S63 and S64 support it separately; neither measures it for agents.)
- **Expertise is transferred by written rules, examples, tools, checks and review.**
  - Rules: CLAUDE.md holds what Claude "couldn't work out from the code itself": test commands, misleading places, decisions not in the repo, "anything you've had to correct twice" [S65]. Concrete beats vague ("Run `npm test` before committing" over "Test your changes") [S66].
  - Examples: "one of the most reliable ways to steer output"; 3-5 relevant, diverse examples [S67]. Anthropic's context-engineering post prefers a few canonical examples over a laundry list of edge-case rules [S68].
  - Tools and checks: agents are "typically just LLMs using tools based on environmental feedback in a loop" and must get "ground truth" from tool results or code execution each step [S69]. Claude Code's guidance: give Claude a check to run (tests, typecheck, run the app) [S65].
  - Evals: eval-driven development: define success, collect cases, score, iterate, run on every change [S70][S71]. Human feedback calibrates automated scoring [S70].
  - Human review: "human review remains crucial for ensuring solutions align with broader system requirements" even with tests [S69]; agents can pause at checkpoints for human feedback [S69].
- **Iteration and loops are how the field works.** Prompting is a loop: context engineering is "iterative and the curation phase happens each time" [S68]; Anthropic's agent post says to test how the model uses your tools and iterate [S69].
- **Forms of the same idea:** Karpathy: "context engineering is the delicate art and science of filling the context window with just the right information for the next step" (post, 2025-06-25) [S72]; Anthropic names context engineering "the natural progression of prompt engineering" [S68]. (Lütke's wording could not be fetched; not cited.)

**What he did not say, worth adding**
- **Uneven strengths ("jagged frontier").** In a field experiment with consultants, AI improved work inside its frontier (12.2% more tasks, about 25% faster, higher quality) and worsened accuracy outside it (84.5% correct without AI vs 70.6% with, 60% with a prompt-engineering overview); the boundary is not obvious ahead of time and over-reliance was the mechanism [S73][S74]. Implication: good instructions do not remove the need to check, and you must learn where it fails. Two sources, one study (published as a paper in Organization Science, summarised by Harvard's AI Institute).
- **Simplicity.** Anthropic: "do the simplest thing that works"; start without agent machinery if a single call with examples suffices [S68][S69]. Instructions have a cost: long CLAUDE.md files reduce adherence; keep under about 200 lines [S66][S65]. More text is not more expertise.
- **Instructions are advisory.** CLAUDE.md is "context, not enforced configuration"; there is "no guarantee" Claude follows it. Rules that cannot bend belong in hooks or deny rules, which run deterministically [S65][S66].
- **Models vary across sessions and releases**, so evals are rerun when the model changes [S71] (1 source for the rerun detail).

**Technically imprecise points, with wording to use**
1. "It becomes expert." The weights do not change. In-context learning "without any gradient updates", "no weights are updated" [S75][S76]. What improves is the context the model works from. Say: "it performs like a specialist when it is given the right instructions, examples, tools and checks".
2. "It learns from my loops." Within one session the corrections sit in context. Across sessions "each Claude Code session begins with a fresh context window"; only CLAUDE.md files and auto memory carry knowledge over [S66]. Say: "what I teach it persists only when I write it into files it reads next time".
3. "Not an expert" is too flat. It is strong on some tasks and unreliable on others, and one cannot tell in advance which [S73][S74]. Say: "capable and uneven".
4. "Blank instruction does the work wrongly." Often it does it plausibly. The risk is confident wrong output that looks right [S64][S74]. Say: "it fills gaps with plausible guesses".

**Three ways to say it in an answer** (plain, first person, no hype)
- "An AI agent arrives with broad knowledge and no sense of how my task should be done. I give it written rules, a few examples and a check it has to pass, and I read its output until it stops making the same mistakes."
- "I do not treat the model as an expert. I treat it as a capable newcomer: its good results came after I wrote down how the work should go, and I test each change on real cases before I trust it."
- "What I learned is that the skill is in the setup, not the first prompt: the instructions, the tests and the review loop are what make its work reliable, and I have to keep them in files because it does not remember between sessions."

---

## Sources

| # | URL | Owner | Date read | Supports |
|---|---|---|---|---|
| S1 | https://fellowship.sites.openaifoundation.org | OpenAI Foundation | 2026-12-23 | Application asks for experience, a project built, motivation; process; hosts (Wadhwani AI Global) |
| S2 | https://fellowship.sites.openaifoundation.org/faq | OpenAI Foundation | 2026-12-23 | "Not for those seeking a bridge to roles at OpenAI"; hosts employ Fellows; links ready; stages; window 3 Dec 2026 to 6 Jan 2027 |
| S3 | https://www.ycombinator.com/howtoapply | Paul Graham, YC | 2026-12-23 | First sentence plain; specific over generic; disclose flaws; hardest thing built; cut every unneeded word |
| S4 | https://www.ycombinator.com/library/J7-garry-tan-s-tips-for-applying-to-yc | YC (Garry Tan, 2019) | 2026-12-23 | Specific user and problem; mention real users |
| S5 | https://www.ycombinator.com/library/Ir-the-best-way-to-launch-your-startup | YC (2023) | 2026-12-23 | Lead with what, not why |
| S6 | https://impactchallenge.withgoogle.com/site/static/techforsocialgood/downloads/application-workshop_en.pdf | Google.org (2022, Impact Challenge, which sends Google.org Fellows) | 2026-12-23 | Quantify impact; skills fit; sustain after fellowship. About host proposals, not fellow applications |
| S7 | https://codingitforward.com/fellowship ; https://codingitforward.com/what-we-value ; https://kbbacbuut77rb74qha.qer012.online/faq (mirror of Coding it Forward FAQ, dated 2026-06-08 by the search tool; unverified mirror, use the first two for quotes) | Coding it Forward | 2026-12-23 | Values; informal experience accepted; highlight projects |
| S8 | https://www.ffwd.org/blog/the-playbook-on-hiring-a-tech-nonprofit-team ; https://www.ffwd.org/blog/nonprofit-engineering-hiring-cto | Fast Forward (2024; 2016) | 2026-12-23 | Mission excitement as first screen; letters not naming the mission are ignored |
| S9 | https://www.highimpactprofessionals.org/post/nonprofit-job-application-tips | High Impact Professionals (2026-11-12) | 2026-12-23 | 3,000 applications: generality, evidence levels, name-swap test, word limit, inaccessible links, AI template text. Jobs at a nonprofit, not a fellowship |
| S10 | https://www.on-ramps.com/blog/candidate-corner-transitioning-to-the-social-sector | On-Ramps recruiters (2021) | 2026-12-23 | Personal connection to mission |
| S11 | https://hope.edu/offices/provost/teaching-learning/fellowships/fulbright/writing-requirements.html ; https://fulbright.wisc.edu/wp-content/uploads/sites/1979/2025/08/Fulbright-application-workshop-handout-August-2025.pdf | Hope College; UW-Madison Fulbright advisers (2025) | 2026-12-23 | "Show, don't tell"; avoid generalisations that could be anyone's |
| S12 | https://oip.wayne.edu/fellowships/student-resources-writing-advice | Wayne State fellowships office (2026-03-18) | 2026-12-23 | Be specific, then more specific; thought-experiment framing |
| S13 | https://awards.advising.wisc.edu/wordpress/wp-content/uploads/2018/06/Advice-for-writing-a-Marshall-personal-statement.pdf | UW-Madison advisers (Rhodes/Marshall) | 2026-12-23 | Avoid anecdote-cliché-list-idealism formula; say something new |
| S14 | https://hamel.dev/blog/posts/evals-faq/why-is-error-analysis-so-important-in-llm-evals-and-how-is-it-performed.html | Hamel Husain (2025-07-29) | 2026-12-23 | Error analysis is the most important eval activity |
| S15 | https://eugeneyan.com/writing/eval-process | Eugene Yan (2025-04-20) | 2026-12-23 | Look at the data; label failures; measure whether changes improved outcomes |
| S16 | http://developers.openai.com/api/docs/guides/evaluation-best-practices | OpenAI | 2026-12-23 | Vibe-based evals as anti-pattern; dataset, metrics, human calibration |
| S17 | https://sloanreview.mit.edu/article/the-genai-app-step-youre-skimping-on-evaluations | MIT Sloan Management Review (2024-12-05) | 2026-12-23 | Manual error analysis with end users |
| S18 | https://hamel.dev/blog/posts/evals | Hamel Husain (2024-03-29) | 2026-12-23 | Track correlation between model-based and human evaluation |
| S19 | https://www.anthropic.com/research/building-strong-safety-evaluations ; https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents | Anthropic (2026) | 2026-12-23 | Graders fail silently; human review; observational vs causal claims |
| S20 | https://benhoyt.com/writings/how-to-apply | Ben Hoyt (blog, undated) | 2026-12-23 | Show what you built; link repo |
| S21 | https://getlemma.io/blog/get-tech-job-without-degree | Lemma (2026-12-21; vendor blog) | 2026-12-23 | Auditable artefacts for non-traditional applicants |
| S22 | https://www.ycombinator.com/library/J8-yc-application-tips-include-a-demo | YC (2021) | 2026-12-23 | Include a demo, even unpolished |
| S23 | https://zorlya.com/blog/ngo-and-nonprofit-applications-how-they-differ | Zorlya (2026-10-21; small advice site, medium trust) | 2026-12-23 | Concrete reason from own history; no invented passion; mission restatement does not help |
| S24 | https://www.christiantechjobs.io/blog/tech-jobs-at-nonprofits-how-to-land-one | Christian Tech Jobs (2026-08-12; niche board) | 2026-12-23 | "Give back" reads as condescending; shipped work; avoid treating as backup |
| S25 | https://www.globalgoodcareers.com/blog/how-to-find-a-mission-driven-job | Global Good Careers (2026-09-22; job board) | 2026-12-23 | Passion without evidence; volunteer work counts |
| S26 | https://www.ycombinator.com/library/6q-how-to-pitch-your-startup | YC (2019) | 2026-12-23 | One to two paragraphs; concision signals clarity |
| S27 | https://www.amherst.edu/academiclife/support/fellowships/fellowships_general-advice/essays | Amherst fellowships office | 2026-12-23 | Answer the prompt |
| S28 | https://crf.georgetown.edu/fellowships/fellowship-applicants-toolkit/crafting-the-personal-statement | Georgetown fellowships centre (2024-06-24) | 2026-12-23 | What a personal statement is not |
| S29 | https://opennews.org/blog/fellowships-final-week-two | OpenNews / Knight-Mozilla (2015-08-18) | 2026-12-23 | Personal projects welcome; role you played |
| S30 | https://carlanderson.xyz/applying-for-jobs-as-self-taught-developer | Carl Anderson (blog, 2022) | 2026-12-23 | Portfolio shows growth |
| S31 | http://knight.as.cornell.edu/writing-resource-personal-statements | Cornell Knight Institute for Writing | 2026-12-23 | Show first then tell; tiny moments; avoid "overcoming" cliche |
| S32 | https://brittany.consulting/2022/03/personal-statement-dos-and-donts | Admissions consultant (2022) | 2026-12-23 | Action instead of named emotion; cliche phrases list; redeem failure |
| S33 | https://admissions.yale.edu/posts/2020-06-15-episode-4-essays-what-works | Yale Undergraduate Admissions (2020) | 2026-12-23 | Vivid language and sense of place; vulnerability when not at your best |
| S34 | https://career.grinnell.edu/resources/writing-your-fellowship-application-2 | Grinnell fellowship advising (2024) | 2026-12-23 | Fellowship essays: show enthusiasm by story; trauma and confession pitfalls; no whining |
| S35 | https://uraf.harvard.edu/resource/application-essays-and-personal-statements | Harvard URAF | 2026-12-23 | One or two formative experiences; depth not breadth; not obliged to share intimate things |
| S36 | https://students.dartmouth.edu/fellowships/application-process/personal-essays | Dartmouth Fellowships Office | 2026-12-23 | Avoid oversharing and self-deprecation; tie to broader theme |
| S37 | https://www.geneseo.edu/fellowships_and_scholarships/guidelines-writing-personal-statements | SUNY Geneseo fellowships (2024) | 2026-12-23 | Avoid sentimental language and platitudes; tone and sincerity; drop "I feel" |
| S38 | https://nationalscholarships.syr.edu/student-resources/student-resources/writing-personal-statements | Syracuse fellowship advising (2026) | 2026-12-23 | Avoid cliches; active verbs over adjectives |
| S39 | https://waystonecollegecounselor.com/guides/personal-essay-for-college | Waystone college counselor (2026; commercial) | 2026-12-23 | Beat structure and word budget; missing-lesson mistake |
| S40 | https://orieladmissions.com/common-app-essay | Oriel Admissions (2026; commercial) | 2026-12-23 | Percent budget; action example naming no virtue; end concrete |
| S41 | https://paulgraham.com/simply.html | Paul Graham (2021) | 2026-12-23 | Plain words keep you honest |
| S42 | https://nios.montana.edu/writingcenter/writing_resources/personalstatements.html | Montana State Writing Center | 2026-12-23 | One specific interaction; impact over the event |
| S43 | https://theadmissionsguru.com/blog/personal-statement-examples-show-not-tell | Admissions essay coach (2026) | 2026-12-23 | Sensory detail, not all five senses |
| S44 | https://owl.purdue.edu/owl/general_writing/undergraduate_applications/undergraduate_application_timeline/advice_for_writing_application_essays.html ; https://www.albert.io/blog/common-app-essay-prompts | Purdue OWL; Albert (2026) | 2026-12-23 | Could anyone have written this; words you would never say; lesson without moment |
| S46 | https://hungercenter.org/blog/tips-successful-hunger-fellowship-applications | Congressional Hunger Center (2020) | 2026-12-23 | Use personal stories and concrete experiences for motivation; why this program |
| S47 | https://www.admissionsnarrative.com/faq/college-essays/how-to-write-college-essay-about-community-service | Admissions Narrative (2026; coaching) | 2026-12-23 | Saviour narrative and its fixes |
| S48 | https://www.corpsafrica.org/volunteer-voices/how-to-write-an-application | CorpsAfrica | 2026-12-23 | Evidence of showing up, not awareness |
| S49 | https://thefounderhq.com/newsletter/how-to-write-yc-application/ | The Founder HQ (2026-10-25; commentary on YC) | 2026-12-23 | Founder-market fit by experience, "passionate" weaker than firsthand |
| S50 | https://ycinsight.com/answers/yc-application-social-impact-startups | YC Insights (not YC; commentary) | 2026-12-23 | Personal connection plus fundamentals; "I was the user"; passion is not an answer to weak retention |
| S51 | https://help.osv.llc/article/12-selection-criteria | OSV (fellowship funder) | 2026-12-23 | Obsession as hours, history, choices; red flags |
| S52 | https://www.youthassembly.org/2026/11/05/sir-cyril-taylor-young-african-leaders-program-7-lessons-from-6000-applications/ | AFS Youth Assembly (2026-11-05) | 2026-12-23 | "Passionate" appeared in hundreds; need proof |
| S53 | https://crf.georgetown.edu/fellowships/fellowship-applicants-toolkit/crafting-the-personal-statement | Georgetown fellowships (2024) | 2026-12-23 | "Passion" on words-not-to-use list (same page as S28) |
| S54 | https://www.dementiaresearcher.nihr.ac.uk/walk-the-line-between-high-calibre-and-humble | NIHR Dementia Researcher quoting a lab head (2024-10-24) | 2026-12-23 | Genuine interest shown by understanding, not enthusiasm |
| S55 | https://heynatively.com/interview-questions/what-are-you-passionate-about | Natively (2026-12-03; coaching) | 2026-12-23 | Evidence ladder; mission-passion as flattery |
| S56 | https://www.admissionsnarrative.com/faq/college-essays/college-essay-about-passion-project | Admissions Narrative (2026) | 2026-12-23 | Self-direction, decisions and obstacles |
| S57 | http://www.paulgraham.com/greatwork.html | Paul Graham | 2026-12-23 | Habit of working on your own projects |
| S58 | https://crf.georgetown.edu/fellowships/fellowship-applicants-toolkit/creating-a-competitive-application | Georgetown fellowships (2024) | 2026-12-23 | Cohesive through line across responses |
| S59 | https://sparkl.me/blog/ib/ib-dp-activities-strategy-presenting-community-service-without-a-savior-narrative | Sparkl (2026; tutoring firm) | 2026-12-23 | Avoid saved/rescued; partnership language |
| S60 | https://yali.state.gov/applying-for-the-mandela-washington-fellowship-pitching-yourself-in-the-personal-essay | U.S. State Dept YALI (2015) | 2026-12-23 | Reviewer: describe what you did, not big-picture problems; outcomes |
| S61 | https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/be-clear-and-direct ; https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices | Anthropic docs | 2026-12-23 | New-employee framing; colleague test |
| S62 | https://developers.openai.com/tracks/building-agents ; https://openai.com/business/guides-and-resources/a-practical-guide-to-building-ai-agents | OpenAI (2026) | 2026-12-23 | Agent = instructions, guardrails, tools |
| S63 | (same page as S61, be-clear-and-direct) | Anthropic docs | 2026-12-23 | Unclear prompt example still makes mistakes; sequential steps |
| S64 | https://openai.com/index/why-language-models-hallucinate | OpenAI (2025-09-05) | 2026-12-23 | Guessing rewarded; ambiguity and missing information |
| S65 | https://code.claude.com/docs/en/best-practices | Anthropic Claude Code docs | 2026-12-23 | What to put in CLAUDE.md; give a check to run; non-deterministic instructions |
| S66 | https://code.claude.com/docs/en/memory | Anthropic Claude Code docs | 2026-12-23 | Fresh context each session; CLAUDE.md and auto memory; context not enforced config; 200-line target |
| S67 | https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/multishot-prompting | Anthropic docs | 2026-12-23 | Examples steer output; 3-5 diverse |
| S68 | https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents | Anthropic (2025-09-29) | 2026-12-23 | Context engineering; canonical examples; simplest thing; notes outside context |
| S69 | https://www.anthropic.com/engineering/building-effective-agents | Anthropic (2024-12-19) | 2026-12-23 | Agents as LLMs using tools in a loop; ground truth; human review; simplicity |
| S70 | https://platform.openai.com/docs/guides/evaluation-best-practices | OpenAI docs | 2026-12-23 | Eval-driven development; calibrate with humans |
| S71 | https://www.anthropic.com/research/demystifying-evals-for-ai-agents | Anthropic (2026-01-09) | 2026-12-23 | Eval-driven development; rerun when models change |
| S72 | https://x.com/karpathy/status/1937902205765607626 | Andrej Karpathy (2025-06-25) | 2026-12-23 | Definition of context engineering |
| S73 | https://pubsonline.informs.org/doi/full/10.1287/orsc.2025.21838 | Dell'Acqua et al., Organization Science (2026) | 2026-12-23 | Jagged frontier; worse outside it |
| S74 | https://aiinstitute.hbs.edu/back-to-the-beginnings-of-ai-at-work | Harvard Business School AI Institute (2026) | 2026-12-23 | Figures: 12.2%, 25%, 84.5% vs 70.6% vs 60%; over-reliance |
| S75 | https://proceedings.neurips.cc/paper/2020/file/1457c0d6bfcb4967418bfb8ac142f64a-Paper.pdf | Brown et al. 2020 (GPT-3) | 2026-12-23 | Few-shot with no gradient updates |
| S76 | https://aclanthology.org/2025.emnlp-main.1514.pdf | EMNLP 2025 survey on in-context learning | 2026-12-23 | ICL at inference without parameter updates |
| S45 | https://www.collegeadvisor.com/webinars/inside-the-admissions-office-what-colleges-look-for-in-your-personal-statement | CollegeAdvisor webinar (2025-07-24) | 2026-12-23 | Action steps after the moment show problem-solving; use senses with "I felt" |

Not found or not read: Schmidt Futures/Sciences, Mozilla (current), U.S. Digital Response and Code for America staff posts on written answers; Rhodes/Marshall pages were read via university advisers only. Search results were excerpts; S3, S2 and S9 were fetched in full.
