# Navigator

A personal tool for a job seeker to find and track open positions gathered from many sources.

## Language

**Job**:
An open position at a company that a job seeker could apply for.
_Avoid_: Role, opening, listing, vacancy

**Application**:
The job seeker's tracked handling of one Job, from the decision to apply or skip through the outcome.

**Fact**:
A true statement about the job seeker's experience, project, position, skill or credential, as it happened. A Resume claims nothing that no Fact supports.
_Avoid_: Entry, record, achievement

**Framing**:
One way of telling a Fact, or a group of Facts, for a particular discipline or audience. It chooses what to emphasise and adds nothing the Facts don't hold. One project can have several Framings.
_Avoid_: Version, rewrite, spin

**Bullet**:
One rendered line-item under an Entry on a Resume, drawn from one or more cited Facts via a Framing. A Framing is the editorial choice of what to emphasise; a Bullet is that choice's specific wording in one build — the same Framing can render as different Bullet text across builds.
_Avoid_: Line, item, entry (Entry is the whole block a Bullet lives under, not the Bullet itself)

**Selection**:
The agent's choice, for one build, of which confirmed Experiences and Bullets go on a Resume, plus the build's target and instructions. Decided fresh each build by the agent's own judgement, following `docs/agents/resume-curation.md` — nothing mechanical grades it. The act of producing one is *curating*.
_Avoid_: Shortlist, build spec

**Entry**:
One Experience's block within a Section: an org, a title, a date range and, except for Education, the Bullets drawn from its Facts. How two Entries in the same Section are told apart, and how a Section's own boundary is marked, is the Template's choice, not something a Selection sets.
_Avoid_: Item, row, block

**Resume**:
The PDF built for a stated target from Facts, told through Framings. Made for an Application, it is one page; made to stand alone, it is allowed to run longer.
_Avoid_: CV

**Portfolio**:
The job seeker's career context: raw stories, and the Facts, narrative context, capabilities, working style and traits taken from them, arranged as a timeline.
_Avoid_: Context, profile

**Claim limit**:
A rule the job seeker sets on how an experience may be told, which every Resume obeys.
_Avoid_: Guardrail, disclaimer, caveat

**Fit rule**:
A rule about how a Resume is built that binds every Resume, whoever the Job or the job seeker is. A Claim limit is set by the job seeker; a Fit rule is set by the design of the machine.
_Avoid_: Guardrail, check

**Requirement**:
One stated need or responsibility on a Job's posting, judged against the whole Portfolio when building a Selection.
_Avoid_: Qualification, must-have, ask

**Requirement translation**:
Restating a Requirement's literal wording — a named tool, credential or method — as the underlying task, decision or output it actually tests for, so a Fact built on a different tool or method can support it. Valid only when the Fact demonstrates that same task, decision or output in specifics, not merely a shared category label with it; nothing bounds how far the wording can shift except that test. A translated Requirement's Bullet still names the literal substitute alongside the category, so exact-keyword screening isn't lost to the reframing.
_Avoid_: Skill translation, transferable skills, keyword substitution

**Gap**:
A Requirement that no Fact supports, at its literal wording or a valid Requirement translation of it. It is reported to the job seeker and never written on the Resume.
_Avoid_: Missing skill, weakness

**Derived figure**:
A number on a Resume that the builder works out from the numbers stored in Facts (a share, multiple, rate or average), not one a Fact states. It is only ever what its inputs support.
_Avoid_: Calculated number, metric

**Read-back**:
The agent's restatement of what it took from the job seeker's words, which the job seeker confirms or corrects. Nothing is a Fact before that.
_Avoid_: Recap, summary

**Template**:
The fixed layout every Resume is compiled into — its type size, margins, and the shape of each Section. A Selection only supplies what fills it; nothing in a Selection can add a Section, reorder one, or change the Template itself.
_Avoid_: Format, style, theme

**Section**:
One of the Template's six fixed named blocks (Experience, Projects and Papers, Academic Qualifications, Positions of Responsibility, Extra-Curricular Achievements, Skills). A Resume may omit a Section it has no Entry for, but never reorder or rename one.
_Avoid_: Block, group

**Self-assessment**:
The job seeker's own judgment of their strengths and weaknesses, drawn from evidence in the Portfolio and confirmed by them in their own words. It is a judgment, not something that happened, so it is never a Fact, and it is never shown on a Resume.
_Avoid_: SWOT, profile, review
