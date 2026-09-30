# Master reference: disclosing personal rebuilds, and the team qualifier (conflicts 2 and 5)

Written 2026-09-30. Evidence tags follow the header of `docs/research/resume-bullet-wording-hedges-order-outcomes.md`:

- **[cited: URL]**: I fetched the page this session and the quote is on it.
- **[cited: URL, search-only]**: the claim comes only from a search tool's summary of the page, not a quote I read.
- **[inference]**: my reasoning from cited facts, not stated by any source.
- **[unverified]**: could not be confirmed.
- **[observed]**: read directly from a repo file or the read-only `builder_*` views this session.
- **[model: <name>, opinion]**: a pal-mcp model's answer. Models do not browse. Never evidence.

Resume-builder and vendor blogs are marked **(secondary, commercially motivated)**.

Read first: `SKILL.md` Honesty rules "Links (Sent)", `wording.md` "Qualifiers sit beside what they limit" and "Brackets", `resume.md` (Selection build), `docs/research/resume-links-and-status-labels.md` (sections 1-5 and 14), `resume-employer-content-and-names.md`, `resume-keeping-bullet-value.md`. `portfolio/portfolio.md` read before every query. Claim limits and Facts were pulled from `builder_claim_limit`, `builder_claim_limit_fact`, `builder_fact` and `builder_linkable_artifact` only.

## Verdicts

1. **Conflict 2 (rebuild disclosure): revise wording, and move the disclosure off the Elocity Bullets.** The truth of limits 6 and 36 stays. Its placement is open, and the earlier research already recommended a Projects entry (links research section 5.3) that the v4n draft did not apply. Remove "(public rebuild)", ", a public rebuild" and the links from EL1, EL3 and EL7. Add a Projects Section (the Selection already supports type `projects`) whose entry titles say what each repo is, in plain words, with the path printed. The Bullets then claim only Elocity work.
2. **Dropping the label but keeping the link beside the Elocity Bullet: not acceptable.** A bare link under an employer Bullet is a representation that the repo is that work. That is what limits 6 and 36 forbid [inference, below]. Either label it or move it.
3. **"Public rebuild" as a phrase: replace it.** The feedback is right that it is jargon. Use "open-source version", "independent" and "generalized", which are the limits' own words minus "rebuild" [inference on recruiter reading; no source tested the phrase].
4. **Conflict 5 (team qualifier): revise wording, keep the qualifier.** Limit 31 needs the team fact stated. Nothing needs it mid-clause. Move it to a lead clause: "With 1 other intern, prospected 150 ...". The funnel then runs unbroken from 150 to 22 to 13 to 2.
5. **One open Fact question could change EF1**: Facts 109-112 say the funnel numbers were "as counted in his own records", not the pair's combined count. See open question 1.
6. **Model check is thin.** Only one model answered (an NVIDIA Nemotron; weak, and it contradicted the brief). GPT-5.2, Claude Opus 4.5 and Gemini 3.1 Pro all failed with credit or quota errors. The verdicts rest on the sources and my reasoning, not on model consensus.

## Conflict 2: personal public rebuilds of employer work

### Current rule and its source [observed]

- **Claim limit 6** (tender): may say "A generalized public rebuild at github.com/codeapplied/tender-tracking-system, an independent portfolio piece informed by the Elocity work, with no code, names or credentials carried over." Must not say: "Presenting the public repo as the Elocity system, as Elocity's code, or as work done for Elocity." Reason: "The file keeps the two distinct; it also says the repo was not finished when the file was written."
- **Claim limit 36** (enrichment, dedup): the same wording for `data-enrichment-system` and `crm-dedup-hygiene-toolkit`, "per the job seeker's answer 22".
- **SKILL.md, Links (Sent)**: a public rebuild "is described as a rebuild (Claim limits 6, 36)". This is a rule derived from the limits, not the limits themselves. The limits say what the repo must not be presented as. They do not say the word "rebuild" must sit in the Bullet.
- **Artifacts** (`builder_linkable_artifact`): all three repos are confirmed, public, own work, each noted "Public rebuild of the Elocity ..." (ids 35-37). The GitHub profile (id 38) is already the contact-line link.
- **Neither limit has a `pattern`** and neither is tied to a Fact through `builder_claim_limit_fact` (no rows for 6 or 36), so `resume/verify.ts` does not check them mechanically. Only a human or review pass enforces them [observed].

### The feedback and its why

F-G1 and the cold recruiter read: "public rebuild" is jargon a recruiter won't understand; clarify it or replace it "with a concise source or verification note". F-EL1: "the parenthetical portfolio note interrupts the achievement". F-EL3: "an unnecessary 'public rebuild' qualifier".

### Mechanism

1. **What the truth constraint is, and is not.** The limits fix a fact: the repos are not Elocity's code and were not built for Elocity. They fix no wording, no place, and no requirement that the Bullet carry it [observed: limit text]. A disclosure that is complete, accurate and visible before the reader clicks satisfies them wherever it sits [inference].
2. **A link's position asserts something.** A link printed at the end of an employer Bullet reads as "here is that work" [inference]. The prior research reached the same view: the Bullet should "claim only the employer work" and the public version be named once, "where readers expect projects" (links research 5.3) [inference, already in repo]. No source found tested how recruiters read an unlabelled link beside a Bullet [unverified].
3. **The PDF text layer makes the label carry more weight than it should.** The link target is stored as an annotation, and text extraction shows only "(public rebuild) [URL]" (links research section 1, `pdftotext` on v4f) [observed there, not re-run]. In a parsed profile the reader sees a label and a placeholder. A Projects entry that prints "github.com/codeapplied/data-enrichment-system" as text survives extraction and is searchable [inference from that observation].
4. **Jargon.** "Public rebuild" is a coined phrase. The research found "open-source version of", "personal rebuild" and "rebuilt from scratch on public data" to be the researcher's own wording, not taken from any source (links research 5.3) [inference]. "Open-source" is the standard word for public code [inference]. No source measured what recruiters infer from either phrase [unverified].
5. **IP-risk perception.** The risk a careful reader worries about is "did this person take employer code". What lowers it is a plain statement, near the link, that the version is independent and carries no employer code. What raises it is a link with no statement, or a link under the employer's name [inference].
6. **What makes the link useful, not confusing.** GitHub's advice is to pin repos and give each a README with an overview (links research 5.4, cited there to GitHub Docs). The README can carry the full explanation, so the Resume needs one short line [cited in repo research; not re-fetched]. The repo README should also state independence and the unfinished state limit 6 mentions [inference; check the READMEs].

### Evidence

- Sources on NDA-bound work recommend a separate projects section rather than mixing it into employer bullets: "a 'Selected Projects' section featuring open-source, side projects, or publishable research can balance the resume" when day-job detail is restricted [cited: https://www.techinterview.org/post/3233474609/engineering-resume-experience-section-nda/, fetched 2026-09-30; the page says it "doesn't directly address" recreating employer work or linking employer code, so this supports the section, not the rebuild case]. Secondary, commercially motivated.
- A search summary of NDA-portfolio guides: "For work you can't directly share, you can create your own version demonstrating similar skills and concepts without revealing proprietary information", and get written permission where you show employer material [cited: https://www.remotestaff.ph/blog/build-portfolio-violating-nda/ and https://uxplaybook.org/articles/ux-design-portfolio-nda-guide-2025, search-only]. Secondary. It supports "own version is an accepted practice"; it does not say how to label it on a resume.
- Search summary of resume-project guides: write "Independent Project" or "Self-Directed" rather than disguising a project as company work, and "hiring managers respect that more than they penalize it" [cited: https://zety.com/blog/projects-on-resume and https://resumeworded.com/blog/projects-on-resume/, search-only; the exact quote could not be tied to one page] (secondary, commercially motivated).
- Rewriting the Code: for a copycat project, "make it clear on your resume that the app is a replication", and projects "should have their own section" [cited: https://rewritingthecode.org/resources/member-resources/how-to-add-projects-to-your-resume/, search-only; direct fetch returned 403 on 2026-09-30] (nonprofit, but the wording is from a summary).
- Never link employer code without permission [search-only summary, source page not identified, **[unverified wording]**]. Not directly relevant here: the repos contain no employer code per limits 6 and 36.
- I found **no career-services, employment-law or hiring-study source that names the specific label to use** for a personal rebuild of employer work, or that measures a recruiter's reaction to "(public rebuild)". Every wording below is [inference].
- The IP risk itself (whether independently rewritten code can still be employer property under an employment contract) is a legal question I did not research. See open question 3.

### Model opinions

- [model: nvidia/nemotron-3-super-120b-a12b, opinion, told to defend the current wording]: keep the trailing "(public rebuild)" plus link; the label tells the reader the repo is independent. Its suggested wording ("Designed and automated ...") invented a verb, and it conceded skimmers may still miss the label. It did not address the "link beside the Bullet" implication with any argument beyond the label being present. Low weight.
- GPT-5.2 (for) and Gemini 3.1 Pro (against): calls failed (OpenRouter 402 credit error; Gemini 429 quota). Claude Opus 4.5 and Gemini 3.8 Flash also failed. No opinion obtained.

### Does removing the label but keeping the link breach limits 6/36?

Yes, in substance [inference]. The limits ban "presenting the public repo as ... work done for Elocity". A bare link ending an Elocity Bullet whose text says "Built a lead-enrichment waterfall ... for a 4-person sales team" presents the repo as evidence of that work. The reader has no other cue. It is a judgment call, not a mechanical breach (there is no pattern), so it should go to the job seeker as a choice, but I would not ship it.

Wording that satisfies the limits and reads naturally must do one of: (a) keep the link out of the Elocity Bullet, with the disclosure in a Projects entry (recommended); or (b) keep the link in the Bullet with a plain-language label that names what it is, not where it came from.

### Verdict: revise wording (and placement); the rule text should be tightened, not the limits

**Recommended (Projects entries).** Remove the label and link from EL1, EL3, EL7. Add a Projects Section, placed after Experience.

Entry pattern, one line of title and one line of description:

- Title: `Lead-enrichment waterfall, open-source version | github.com/codeapplied/data-enrichment-system`
- Description: `Independent, generalized version of the enrichment workflow built at Elocity; no Elocity code, names or credentials.`

The description restates the limit's `may_say` almost word for word ("independent portfolio piece informed by the Elocity work, with no code, names or credentials carried over"). I kept "no ... code, names or credentials" and did not write "no data" because the limit does not say it [observed]. The same pattern holds for the dedup and tender repos.

**Space cost** [inference; not measured against the current one-page layout]: one heading line plus three entries of two lines each is about 7 lines. A cheaper version is one entry: heading, then `Open-source versions of the Elocity systems: enrichment, CRM dedup, tender discovery | github.com/codeapplied` and the same independence sentence, about 3 lines. It loses the per-repo path. The build's layout test and the Elocity Bullet count (9, which reviewers already called too many) decide whether a Projects Section fits. Removing the two ", a public rebuild" tails frees about a half line in EL3 and EL7.

**Fallback if the job seeker wants the link inside the Bullet** (option A-prime): replace the tail with a plain clause that names the link's target and its independence, before the URL: `... (independent open-source version, no Elocity code: [URL])`. It states the truth and is jargon-free, but it still sits after the result, so the result is no longer the last thing read. Not recommended over the Projects entry.

**Suggested rule change to SKILL.md Links (Sent)** (for the job seeker to approve; I did not edit): "A public rebuild's link never sits under an Elocity Bullet. It goes in a Projects entry whose title says 'open-source version' and whose line says it is independent with no Elocity code, names or credentials (Claim limits 6, 36). 'Rebuild' need not be the word."

### Bullet-by-Bullet proposed wording (Fact ids from v4n JSON)

| Bullet | Proposed text (Elocity Bullet) | Facts |
|---|---|---|
| EL1 | `Converted 7,670 Canadian EV-market records into 634 decision-maker contacts for a 4-person sales team by building a lead-enrichment waterfall in Clay and Hunter` | 233, 239, 248, 5, 3 |
| EL3 | `Administered the CRM (Pipedrive): audited all 222 fields and built a custom deduplication pipeline that removed about 1,500 duplicate organizations (about 30% of all organizations) and 500+ duplicate contacts` | 262, 347, 234, 349 |
| EL7 | `Built a Python tender-discovery system in one month that scanned up to 6 procurement portals daily across 45 runs without a logged error, feeding fit-filtered tenders into the CRM (Pipedrive); roughly 3-4 reached bid submission` | 10, 24, 20, 21, 19, 337, 23, 339 |

Notes on these:

- The EL1 lead verb is the seeker's feedback (result first). Conflict 3 (lead verb) is another researcher's topic. If it is rejected, the Bullet keeps its current "Built ..." order; the disclosure change is independent of it.
- No link, no label, and no parenthetical remain in any of the three Bullets.
- EL7 keeps the semicolon because the current draft joins "roughly 3-4 reached bid submission" as a shared outcome. Fact 23 records it as approximate. Its attribution risk (links research section 8) is another researcher's topic.
- EL3's percentage wording is conflict 8's topic; I left its base named per `wording.md`.

Projects entries (new, with the `projects` Section type):

| Entry title | Description | Link (linkable artifact) | Facts |
|---|---|---|---|
| `Lead-enrichment waterfall, open-source version` | `Independent, generalized version of the enrichment workflow built at Elocity; no Elocity code, names or credentials.` | id 36 data-enrichment-system | none found (see open question 2) |
| `CRM deduplication toolkit, open-source version` | same sentence | id 37 crm-dedup-hygiene-toolkit | none found |
| `Tender-discovery tracker, open-source version` | same sentence, plus `work in progress` only if the repo is still unfinished | id 35 tender-tracking-system | none found |

### Open questions for the job seeker (conflict 2)

1. Which do you prefer: a Projects Section of three entries (about 7 lines) or one combined entry (about 3 lines)? Is there room on the page for either?
2. A claim in the Selection needs `facts`. No confirmed Fact I found describes the public repos themselves (Facts 233-349 describe the Elocity work; limit 6 and 36 have no linked Facts). Do you want a Fact recorded through a Read-back that says the repos exist, are independent and are generalized? This is a portfolio write, so I did not do it.
3. Does your Elocity employment agreement say anything about rewriting work you did there (IP assignment, confidentiality)? Limits 6 and 36 record that no code, names or credentials were carried over, but I did not research whether the agreement makes independent rewrites employer property. That is a legal question, unconfirmed.
4. Limit 6 says the tender repo "was not finished when the file was written". Is it finished now? A public repo that is visibly unfinished changes what its Projects line should say.
5. Are you comfortable with "open-source version" as the label? Is the code actually under an open-source licence in each repo? I did not check the repos; "open-source" would be wrong if there is no licence file (unverified).

## Conflict 5: the team qualifier ("as one of 2 interns")

### Current rule and its source [observed]

- **Claim limit 31** (Team and scope): may say "Worked as one of two interns, on new prospects only." Must not say: "Claim the field work alone or as a lead, or say he worked existing customers." Reason: "Two interns as a team; existing customers were never approached by him." Guarded Facts: 103, 105, 119.
- **`wording.md` "Qualifiers sit beside what they limit"**: `"set 22 meetings as one of 2 interns"`, never at the end after a semicolon. Numerals for counts ("2 interns"). Funnels run in the order they happened.
- **Facts** [observed]: 103 "As one of two interns, took sample products and a testing kit to prospects in Udaipur, physically demonstrated ..."; 105 "Cold-pitched new prospects only"; 109 "Contacted 150 prospects, as counted in his own spreadsheets and call logs at the time"; 110-112 the 22 meetings, 13 samples and 2 orders "as counted in his own records at the time"; 113 "Handed the 2 orders over to the company director; he did not close them". All are ownership `collaborated`.

### The feedback and its why

F-EF1: "'as one of 2 interns' interrupts the progression"; group the funnel metrics so the contribution is more persuasive. The suggested text, "as 1 of 2 interns, setting 22 meetings and generating 13 sample requests and 2 orders for handoff to the director", moves the qualifier in front of the funnel but keeps it inside it.

### Mechanism

1. **What limit 31 requires.** The Bullet must not read as though he did the field work alone or led it. It must not depend on the qualifier sitting in one particular place [observed: limit text].
2. **What the qualifier must limit.** In "Prospected 150 ... setting 22 meetings as one of 2 interns and drawing ...", the qualifier sits in the middle and attaches, by position, to "setting 22 meetings" only. The 150 and the 13 and 2 that follow have no qualifier by grammar [inference]. A lead clause covers the whole sentence, so it limits the verb and every number after it. A clause in the middle covers less than it appears to.
3. **Interruption.** Style guides say a limiting modifier belongs next to what it limits (NIU, Hamilton; links research section 14.1) [cited there]. A short lead clause is next to the verb, and the funnel is then a single uninterrupted run [inference; no source on qualifier placement in resume Bullets found, as noted in links research 14.2 [unverified]].
4. **Team size as scope.** Career-services examples use team size as a scale cue at the front of the phrase: Yale OCS gives "Facilitated collaboration among 5-person intern team to put on a conference" and "Led a 5-person leadership team to increase student participation by 100%" [cited: https://ocs.yale.edu/resources/writing-impactful-resume-bullets/, fetched 2026-09-30]. Harvard's example: "Worked in team of 10 to organize the Harvard Biotech Club annual Career Fair, attracting 20+ companies and ~ 650 job seekers" [cited: https://careerservices.fas.harvard.edu/resources/bullet-point-resume-template/, search-only]. In both, the team size sits before the result, and the outcome is stated in full after it. That matches a lead clause.
5. **Credit and verification.** Yale also says to choose "an action verb that describes what YOU did and what YOUR contribution was (NOT your TEAM!)" [cited: Yale OCS above]. A summary of hiring guidance: candidates who describe accomplishments only as "we" are read as not having contributed individually (secondary, commercially motivated) [cited: https://www.avenircareers.com/career-advice/2020/theres-no-i-in-team-and-no-we-in-resume and https://www.resumly.ai/blog/resume-highlighting-individual-contributions-and-team-successes, search-only]. So the Bullet should keep an "I" verb (Prospected) and state the team size lightly, not turn to "we".
6. **Entry-title placement.** An entry subtitle like "(2-person intern team)" would need a template field the `experience` Entry does not have today (org, title, dates only; `resume.md`) and would sit away from the numbers. It is easy to miss in a skim and does not qualify the verb [inference]. Not recommended.

### Options compared [inference unless tagged]

| Option | Example | Meets limit 31 | Interrupts the funnel |
|---|---|---|---|
| Mid-clause (current) | `setting 22 meetings as one of 2 interns and drawing 13 ...` | Partly: covers the 22 only | Yes, splits the funnel |
| Lead clause | `With 1 other intern, prospected 150 ...` | Yes, covers verb and every number | No |
| Beside verb | `Prospected, as part of a 2-intern team, 150 ...` | Yes | Slightly: splits verb and object |
| End clause | `... 2 orders, as one of 2 interns` | Weak: reader has read it as solo already; `wording.md` bans this | No, but it leaves a caveat in the stress position |
| Entry title | `Marketing Executive Intern (2-person team)` | Only loosely | No, but needs a template change and is easy to miss |
| "co-" verb | `Co-prospected 150 ...` | Yes | No, but reads oddly; "co-prospected" is not a standard word [inference] |

### Model opinions

- [model: nvidia/nemotron-3-super-120b-a12b, opinion]: keep "As one of two interns, set 22 meetings ..." mid or front; admits the split of work stays vague. It dropped the 150 and the 13 and 2 in its example wording, so it is not a usable rewrite. Low weight.
- No other model answered (see verdict 6).

### Verdict: revise wording (keep the qualifier, move it to the lead)

The qualifier stays because Fact 103 and limit 31 make the shared work the truth. Lead clause, numerals, and no "we".

Proposed EF1 (Facts 103, 105, 108, 109, 110, 111, 112, 113):

`With 1 other intern, prospected 150 new B2B accounts in Udaipur with a live biodegradability demonstration, setting 22 meetings and drawing 13 sample requests and 2 orders, handed to the director`

Checks against the limit: "new" covers "new prospects only" (Fact 105). "With 1 other intern" states the two-intern team and no lead role. "handed to the director" keeps Fact 113 (he did not close the orders).

Alternative if the job seeker wants the count stated as a role: `On a 2-intern team, prospected 150 ...`. It is slightly heavier to read. I prefer "With 1 other intern".

**Risk to flag in the proposed EF1.** "With 1 other intern, prospected 150 ... setting 22 meetings ..." could imply the numbers are the pair's combined count. Facts 109-112 say the numbers are "as counted in his own records". If they are his own numbers, the wording is conservative but true. If they are the pair's, the wording is accurate. If they are his alone within a team of two, that is a stronger claim than the wording makes and may deserve "my". Open question 1.

Suggested rule change to `wording.md` "Qualifiers sit beside what they limit" (for the job seeker to approve): change the example from `"set 22 meetings as one of 2 interns"` to `"With 1 other intern, prospected 150 ..."` and add "A team-size qualifier that limits a run of numbers leads the sentence, so it covers the verb and every number after it."

### Open questions for the job seeker (conflict 5)

1. Are the 150, 22, 13 and 2 your own counts (as Facts 109-112 say), or the two interns' combined count? This decides whether the lead clause is accurate as it stands or should be "With 1 other intern, personally prospected ...". I did not check the underlying records.
2. Did the other intern also do the demonstration and the pitch, or did you split the work? The Facts do not say. If split, the lead clause is fine. If the other intern did other work, "With 1 other intern" still holds.
3. Is a lead clause ("With 1 other intern,") acceptable, or do you want the team size in the Entry line for the internship? The second needs a template change.

## Sources

Fetched and read this session (2026-09-30):

- https://ocs.yale.edu/resources/writing-impactful-resume-bullets/ (team-size examples, "YOUR contribution ... NOT your TEAM")
- https://www.techinterview.org/post/3233474609/engineering-resume-experience-section-nda/ ("Selected Projects" for NDA-bound work; silent on rebuilds)

Search-summary only (not read by me):

- https://rewritingthecode.org/resources/member-resources/how-to-add-projects-to-your-resume/ (403 on fetch; replication guidance)
- https://zety.com/blog/projects-on-resume, https://resumeworded.com/blog/projects-on-resume/ (secondary; "Independent Project" labelling)
- https://www.remotestaff.ph/blog/build-portfolio-violating-nda/, https://uxplaybook.org/articles/ux-design-portfolio-nda-guide-2025 (secondary; recreate your own version, get written permission)
- https://careerservices.fas.harvard.edu/resources/bullet-point-resume-template/ (Harvard "Worked in team of 10 ..." example)
- https://www.avenircareers.com/career-advice/2020/theres-no-i-in-team-and-no-we-in-resume, https://www.resumly.ai/blog/resume-highlighting-individual-contributions-and-team-successes (secondary; "we" reads as no individual contribution)

Reused by citation from the repo, not re-fetched: NIU, Hamilton and Purdue on modifier placement; GitHub Docs on pinned repos and READMEs (`docs/research/resume-links-and-status-labels.md`).

Repo files read: `.claude/skills/yaarjoy-navi-write/SKILL.md`, `wording.md`, `resume.md`; `docs/research/resume-links-and-status-labels.md`, `resume-employer-content-and-names.md` (grep only), `resume-keeping-bullet-value.md` (grep only); `resume/build/gtm-engineering-base-india-v4n/gtm-engineering-base-india-v4n.json`; `portfolio/portfolio.db` via `builder_claim_limit`, `builder_claim_limit_fact`, `builder_fact`, `builder_linkable_artifact`.

Not found / not done: no source on the specific label for a personal rebuild of employer work; no study of how recruiters read "(public rebuild)" or an unlabelled link; no legal research on employer IP in independent rewrites; the repos' READMEs and licences not opened; three of four requested pal models failed (credits/quota).
