# How a Resume gets built

The whole path from career material to a sent Resume: which file feeds which, where data is captured, and where the job seeker comes in. Update this map in the same PR as any change to the stages below.

Blue boxes are where the job seeker sees or answers something; amber boxes carry a known problem. Cylinders are databases, slanted boxes are files.

```mermaid
flowchart TD
  subgraph CAP["1 · Capture career material"]
    IN[/"inbox/ files<br>PDFs, stories, drafts"/]
    CH["A story or correction<br>told in chat"]
    RC["Recall session<br>(questions from memory)"]
    ING["/yaarjoy-navi-ingest<br>reads each source whole,<br>drafts Facts, Experiences, Skills"]
    DR[("portfolio.db<br>drafts, unconfirmed")]
    RB["Read-back<br>one batch list in chat"]
    AR["apply-readback.ts<br>applies the reply"]
    PF[("portfolio.db<br>confirmed Facts, Experiences,<br>Skills, Claim limits, Framings")]
    IN --> ING
    CH --> ING
    RC --> ING
    ING --> DR --> RB --> AR --> PF
  end

  subgraph TGT["2 · What the Resume aims at"]
    SH["Shares: postings you pass on<br>(post message, bare Job URL)"]
    RQ["Requirement list<br>(job-needs tally: needs in<br>20% of Shares, min 2)"]
    SH --> RQ
    FP[/"docs/fit-playbook.md<br>Learned entries from outcomes"/]
  end

  subgraph WR["3 · /yaarjoy-navi-write chooses what goes in"]
    SV["Step 4 · Survey everything<br>citation-checklist.ts"]
    MP["Step 5 · Map each need to Facts:<br>direct / adjacent / translated / Gap;<br>each Bullet to a role KPI (docs/role-scorecards);<br>pick Framings (framing.ts)"]
    SEL[/"Step 6 · Selection JSON<br>navigator-data/drafts/issue-&lt;n&gt;/Navaneeth-Joypal-Resume-I-draft.json (or -G-draft)"/]
    NV[("navigator.db profile<br>name, email, phone, address")]
    SV --> MP --> SEL
    NV --> SEL
  end

  subgraph BLD["4 · Build and check"]
    BT["resume/build.ts<br>+ template.tex + Tectonic + Carlito font"]
    PDF[/"navigator-data/drafts/issue-&lt;n&gt;/ .pdf .txt .json"/]
    CUT["Over 2 pages? cut the weakest<br>bullets, rebuild"]
    VF["verify.ts: page count, layout,<br>5 parser readings, links open,<br>line lengths, pattern Claim limits"]
    CR["Cold reviewer agent<br>reads PDF + the 3 standard-reading rules"]
    BT --> PDF --> CUT --> BT
    PDF --> VF
    PDF --> CR
  end

  subgraph SH["5 · Review and approve"]
    SHOW["Review page in Lavish<br>review-page.ts: Resume beside every<br>Workstream, In or Out"]
    APP["The job seeker approves"]
    SW["Sweep (sweep.md): a correction that touches a claim<br>is searched for in hidden rows; table, then answer"]
    SHOW --> APP
    SHOW --> SW
    SW --> SHOW
  end

  subgraph SAVE["6 · Saved on approval"]
    FIN["finalize()"]
    CUR[/"data/resumes/current/<br>Navaneeth-Joypal-Resume-I / -G<br>.pdf + .json"/]
    LOG[("navigator.db sent_document<br>requirement_map, facts_snapshot,<br>section_survey, review_choices")]
    FR[("portfolio.db Framings<br>updated")]
    HIS[/"navigator-data history + backups"/]
    FIN --> CUR
    FIN --> LOG
    FIN --> FR
    LOG --> HIS
  end

  subgraph USE["7 · Used per Job"]
    FIT["Fit check: the Job's needs vs the base<br>on base / left off / Gap"]
    SEND["The job seeker sends the current PDF;<br>sendBase() records it on the Application"]
    FIT --> SEND
  end

  PF --> SV
  RQ --> MP
  FP --> MP
  SEL --> BT
  VF --> SHOW
  CR --> SHOW
  APP --> FIN
  CUR --> FIT
  LOG --> FIT

  classDef you fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
  classDef warn fill:#fef3c7,stroke:#d97706,color:#78350f
  class CH,RC,RB,SHOW,APP,SEND you
  class CR warn
```

## Where the job seeker comes in

1. **Capture**: files dropped in `inbox/`, stories told in chat, answers to recall questions.
2. **Read-back**: they confirm or fix each drafted Fact, as one list in chat. Only confirmed Facts can reach a Resume. #236 moves this to a page.
3. **Job needs**: they share postings as they come across them (`docs/agents/job-needs.md`), and confirm or edit the Requirement list at 10 Shares and at each rebuild.
4. **Scenario pick**: for each claim Claude drafts 3 or 4 likely scenarios from outside knowledge, and they pick the exact one; the pick is saved as the record (`SKILL.md`, Scenario method, ADR 0011, #1134). The **line drill** is now a tool, not a gate: a line resting on Line evidence may get a blind recompute of its number and a mock interview, with a prep card first; they answer and make each call (`docs/agents/line-drill.md`, #814).
5. **Review**: on the Resume review page in Lavish, the page as printed sits beside every Workstream, In or Out, with the reason and who decided; each line shows its Line evidence (working, "no result yet" and "estimated" tags, a red mark when it has no record and no Fact, #813; its drill and recompute, #814); they act on any item there. A correction that touches a claim (a number, who did it, scope, a tool, verb strength) also runs the **Sweep**: the same flaw searched for in stored rows the page doesn't show, and a stronger confirmed Fact looked for, in one table they answer before anything changes (`SKILL.md`, Sweep, #1168).
6. **Approve**: their approval words are saved with every write; the Approve press also confirms the Line evidence of every approved line, through `finalize` (#813).
7. **Per Job**: they see the Fit check on the one review page in Lavish, opened with `--fit` on the Job's tab (#237, #1010): the Resume as printed, each Suggestion numbered beside its line, the Gaps with an I did this box; they answer each Suggestion and decide Apply or Skip there.

## Known problems

Each links to its issue; a closed issue means the problem is fixed.

- **The job-needs list was biased** (#234): it held needs taken from the job seeker's own history ("Supplier sourcing", "Earned media and list placement (PR)") and fed itself from the last base. It now comes from Shares only; until 10 are in, the current base (built on the old list) stays.
- **The cold reviewer judged against that list** (#230, #234): it stays off until the Shares' list is confirmed.
- **Left-out Facts had no recorded reason before v6**: v5 and earlier noted only whole entries left out. From the next approval, each Out Workstream's reason is logged as a Review choice.

## Every file and table

| Thing | Where | What it holds or does |
|---|---|---|
| Inbox | `inbox/` | Raw career material in any format |
| Ingest skill | `.claude/skills/yaarjoy-navi-ingest/` | Turns material into draft Facts; Read-back; recall |
| Portfolio | `~/navigator-data/portfolio.db` | Facts, Experiences, Skills, traits, Claim limits, Framings, open questions ([portfolio/portfolio.md](../portfolio/portfolio.md)) |
| Navigator db | `~/navigator-data/navigator.db` | Profile, Applications, every Sent Document's record |
| Write skill | `.claude/skills/yaarjoy-navi-write/` | `SKILL.md` (the core and claims rules), `prepare.md`, `write.md`, `sweep.md`, `send.md`, `resume.md`, `quality-bar.md`, `wording.md` |
| Survey | `resume/citation-checklist.ts` | Every confirmed Experience with its Facts |
| Framings | `scripts/portfolio/framing.ts` | A role told for one discipline: lead and bullet order |
| Skill profile | `scripts/portfolio/profile.ts`, `builder_skill_profile` | Each Skill's profile skill and tier: own work prints, a degree or role alone only implies (`profile.ts trace`, #756) |
| Build | `resume/build.ts`, `resume/template.tex` | Selection JSON to a one- or two-page PDF (Tectonic) |
| Checks | `resume/verify.ts`, `resume/layout.ts`, `resume/parse-check.ts` | Page count, Summary of at most 2 and Bullets of at most 3 printed lines (#1071), layout, 5 parser readings, links that open, pattern Claim limits; no judgement of a claim's truth (#1134, ADR 0011) |
| Cold reviewer | `.claude/agents/yaarjoy-navi-cold-reader.md` (mode `resume`, dispatched on Opus) | Reader-style read of the PDF (a recruiter, #1046 D2), judging only the three standard-reading Quality bar rules, R1–R3 (#1045); every other rule is the writer's or `verify`'s |
| Review page | `scripts/documents/review-page.ts` | The Resume beside every Workstream, In or Out, built for Lavish; with `--fit`, the one page for a Job, opening on its tab (`fit-view.ts`, #1010) |
| Suggestions | `scripts/documents/suggestions.ts` | checks each Suggestion against the printed lines; `answer` and `gap` record the job seeker's presses beside the Fit check file |
| Workstreams | `workstream`, `workstream_fact` in portfolio.db | Each Experience's Facts grouped by piece of work |
| Drafts | `navigator-data/drafts/issue-<n>/` or `job-<id>/` (`scripts/data-dir.ts`) | Every Document kind's Draft and its outcomes file, outside the worktree; committed with the data history; finalize or send removes that Draft's files (#774, ADR 0010) |
| Current Resume | `data/resumes/current/` | The two PDFs to send, with their Selection JSON |
| Logging | `scripts/documents/log.ts` | `logDocument`, `currentBase`, `sendBase`, the Fit check |
| Fit check | `scripts/documents/fit-page.ts` (shared parts in `page-parts.ts`) | reads one Job's Fit check for the review page; `apply`, `skip`, `submit` act on the job seeker's choice |
| Outcomes | `docs/fit-playbook.md` | Patterns learned from real outcomes |
| Shares | `navigator.db` `posting_share`, `posting_need`; `scripts/job-needs/job-needs.ts` | Each shared posting's needs in its own words; the tally that makes the Requirement list |
