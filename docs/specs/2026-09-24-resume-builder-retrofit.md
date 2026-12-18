# Resume builder retrofit — design

Decided in a grilling session on 2026-09-24. Terms are defined in `CONTEXT.md`; the Sent/Private split is argued in `docs/adr/0004-sent-and-private-documents-follow-different-honesty-rules.md`.

## Why

The builder produced one output (a Resume PDF), captured career context through a narrow schema that dropped what the job seeker's earlier `experience.db` held (people, Artifacts, outcomes, learnings, tags), printed no Skills section because `skill` was never populated, and fought the agent with friction rules: row-by-row confirmation, hand-written JSON op files, a fixed six-Section Template. The honesty rules were right; the friction was not.

## Decisions

### Outputs
1. The system writes eight Document kinds from one Portfolio: Resume, Cover letter, Form answer, Story card, LinkedIn copy, Outreach message, Case study, Gap report.
2. Documents are Sent (Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study) or Private (Story card, Gap report).

| | Resume | Other Sent Documents | Private Documents |
|---|---|---|---|
| Every claim cites a Fact | yes | yes | yes |
| Claim limits apply | yes | yes | no |
| Motivation | no | yes, job seeker's confirmed words only | yes |
| Self-assessment | Profile statements only, in the Summary's profile line and Skills (#1035 D1) | no | yes |
| Learnings | no | yes, if relevant | yes |

3. Every Sent Document is logged in `data/navigator.db`, tied to its Application: what it claimed, which Facts backed it. Private Documents aren't logged. This replaces `docs/resume-log.md` going forward.
4. Formats: Resume PDF; Cover letter PDF for an upload, plain text for a text box; Form answer, Outreach message and LinkedIn copy plain text; Story card, Case study and Gap report markdown in the repo.

### Resume
5. Every Resume is one page — job-targeted and standalone alike. (Changed 2026-12-18 on the job seeker's word: at most two pages; Quality bar H1.)
6. The Selection chooses which Sections appear and their order. Section types: Summary, Experience, Projects and Papers, Academic Qualifications, Positions of Responsibility, Extra-Curricular Achievements, Skills, Tools, Certifications. No Links Section.
7. Skill vs Tool: a Tool is a named product used (Pipedrive, Seller Central, Claude Code); a Skill is an ability (CRM data hygiene, pricing analysis). Either prints only when linked to a confirmed Fact. (Superseded for Skills by #756: a Skill prints on own work through the profile; see Quality bar K1.)
8. Artifact links: in PDF Documents, a hyperlinked `[URL]` sits inline next to the Entry or Bullet the Artifact proves. In plain-text Documents, the full URL is written out. LinkedIn and GitHub profile links go in the Resume's contact line.
9. A Sent Document links only a public Artifact of the job seeker's own work — never a company file, a fork, or a research source. Public rebuilds (tender-tracking-system, data-enrichment-system, crm-dedup-hygiene-toolkit) are linked and described as rebuilds, not the company's original code.

### Portfolio
10. The Portfolio additionally holds: Artifacts (with public / own-work / held flags), people and organisations per Experience, outcomes and recognition (a kind of Fact), Skills and Tools, learnings (context `learned`), domain tags.
11. `stories/` is renamed `inbox/`. The job seeker drops files there in any format; the agent builds the Portfolio from them.
12. Read-back is batched: everything drafted from one source is read back at once, and each item is confirmed or corrected individually in one reply.
13. The agent writes the Portfolio directly (SQL through a small helper), not through JSON op files. Every insert, update and delete is recorded in `row_history` automatically, with the job seeker's words that drove it, and any change can be undone.
14. The old `stories/experience.db` is migrated in as unconfirmed drafts, confirmed Experience by Experience, then retired. `talkingclock` is not added.
15. Framings are saved and reused per discipline; `/write` starts from the saved Framing, adjusts it, and saves the better version back.

### Honesty and checking
16. *Replaced by #1134 (2026-12-07, ADR 0011): the scenario method; the Fact-citation, number, hedge and ownership gates are retired, disclosure rules stay.* Every honesty rule stays: Fact citation, number provenance and precision hedges, ownership verb ceiling, Claim limits (Sent Documents only). *Changed by #812 (2026-11-06): a Resume line may rest on Line evidence instead of a Fact; the other rules bind it through the record.* *Changed by #1035 (2026-11-29): a Resume's Profile statement (CONTEXT.md) may print in the Summary's profile line and Skills, cited to its confirmed row; Claim limits bind it, and it carries no event, number, ownership verb or experience claim.*
17. A report-only `verify` script checks a finished Sent Document against its cited Facts (numbers present, hedges present, pattern Claim limits) and never blocks. *Changed by #812: on a Resume it also checks a line resting on Line evidence (drill, recompute, numbers, hedge, verb ceiling, Claim limits), still report-only.* *Changed by #1035: it also checks each Profile cite (`profile-not-confirmed`, `profile-wording`, `profile-out-of-place`, and every pattern Claim limit).* *Changed by #1134 (ADR 0011): `verify` keeps only pattern Claim limits, links, page count and line counts; the Fact, number, hedge, Line evidence and Profile checks are removed.*
18. `/write` reads `docs/fit-playbook.md`'s Learned section before choosing a Framing.

### Workflows
19. Three skills: `/ingest` (Inbox → Portfolio drafts → one batch Read-back), `/write <kind> [job]` (any Document; absorbs `resume-curation.md` and `resume-authoring.md`), `/log-outcome` (fit playbook).

### Data corrections queued for the first Read-backs
20. Six `master_cv_draft.pdf` figures are real (open questions 58–63): 7,670 → 634 → 309; ~1,500 duplicate orgs (~30%) and 500+ of ~10,000 duplicate contacts; 50% of bad leads traced to weak domain matches; ~15,000-record, 200-field audit with a CRM reference guide; 77.3% purchase probability. Basis `documented`, note "company work files, not held".
21. Fact 9 becomes: 2 new purpose-built pipelines built alongside the existing generic one (3 in total).
22. Claim limit #8 widens to allow the 77.3% figure, worded as a modelled purchase probability.
23. Open questions 55–57 (PLA thesis judgments, Film Fest crew, Subject Representative numbers) go into later Read-backs.

## Plans

1. `2026-09-24-portfolio-foundation.md` — inbox rename, schema v2, automatic history and undo, direct-write helper, migration of the real db, `experience.db` import. (Decisions 10, 11, 13, 14.)
2. Ingest — `/ingest` skill, batch Read-back procedure, first Read-backs including decisions 20–23 and capturing the LinkedIn project and GitHub Artifacts. (Decisions 9, 12, 20–23.)
3. Resume rendering — Section types and per-Resume order in `template.tex`/`build.ts`, contact-line profile links, inline `[URL]`, one-page rule, `verify` script. (Decisions 5–8, 17.)
4. Writing — `/write` and `/log-outcome` skills, Document log table in `navigator.db`, Framing reuse, fit-playbook feed, CLAUDE.md/`resume/README.md` updates, retiring `resume-curation.md`/`resume-authoring.md`/`resume-log.md`. (Decisions 1–4, 15, 16, 18, 19.)

Plans 2–4 are written after Plan 1 lands, against the schema it actually produces.
