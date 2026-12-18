# Repeated words on the Resume: how to remove them

Asked 2026-12-18. Job seeker's rule: no word repeats anywhere on the page. Example found: Skills "CRM administration, CRM data hygiene".
Labels: **Verified** (read in a primary source this session), **Search-only** (read only as a search excerpt, page not opened in full), **Inference**, **Unverified**. Every web page below was read as a search excerpt on 2026-12-18; none was opened in full, so quotes are Search-only unless the repo note says otherwise.

## 1. What the sources say

**Repeating a keyword: no source rewards it, several warn against it.**
- MIT CAPD: "Try to reasonably incorporate keywords from the job description"; "Also, avoid spamming the ATS with keywords." https://capd.mit.edu/resources/make-your-resume-ats-friendly (page dated 2024-03-05; Search-only, 2026-12-18). The same page says to avoid abbreviating a keyword, and that an ATS "may offer an ability to rate or score applicants" (it says "some"), so frequency scoring is not claimed for all systems.
- Ladders eye-tracking study 2018: worst-performing resumes had "Evidence of keyword stuffing"; keywords "should appear in context". Already read and cited in `docs/research/resume-density-and-white-space.md` section 1.1 (Verified there, Wayback snapshot 2020-05-08). I did not re-fetch it.
- Greenhouse: recruiters see the resume "exactly as you sent them" and candidates need not stuff keywords. Already cited in `docs/research/resume-fit-frameworks.md` section 5 (`[GH-REAL]`). Greenhouse's claim about its own product only.
- Workday admin guide, "Concept: Resume Parsing" (last updated 2023-06-23): "Resume parsing results can vary based on resume format and order of words"; Skills is a field Workday does not auto-fill. https://doc.workday.com/admin-guide/en-us/human-capital-management/recruiting/candidates/set-up-prospects-and-candidates/hdc1552497830785.html (Search-only, 2026-12-18). So a vendor says word order can matter to parsing; it does not say repeating helps.
- Roche's careers page (an employer using an ATS, secondary to a vendor) says recruiters pick the keywords they search; include the important ones "in context". https://careers.roche.com/global/en/resume-parsing-faq (2025-02-09; Search-only).

**Finding: no vendor doc or study I found says that a second occurrence of a word raises a score.** What they describe is presence (search by keyword) and context. The "keyword density" figures on resume-builder sites are Folk, as the repo already records (`resume-fit-frameworks.md` section 5, rule 3). **Inference:** one occurrence in the right place is enough for a keyword search; a second adds nothing for the ATS and costs a line for the reader.

**Repeating a word: university career centres advise against it, for bullets.**
- UIUC Career Center: "Use a variety of action verbs"; "Avoid using each verb or adjective more than once." https://careercenter2022.web.illinois.edu/howtoresume (undated; Search-only, 2026-12-18). The only source found that states a whole-document rule, and it is about verbs and adjectives, not all words.
- University of Florida: "Avoid repeating the same action verbs and fragments." https://careerhub.ufl.edu/resources/resume-guide/ (2023-08-07; Search-only).
- U. Minnesota Duluth: "vary the verbs you use." https://career.d.umn.edu/students/resume-cover-letter/how-write-resume-or-cv (2025-10-01; Search-only).
- Texas A&M Writing Center: "try not to repeat information from any of your bullet points" in the Skills section. https://writingcenter.tamu.edu/writing-speaking-guides/resumes (undated; Search-only). This is the cross-section rule (approach e) as advice, about information rather than single words.

**Reword with a synonym: sources warn against it for keywords.**
- Dartmouth Center for Career Design: "ATSes often match on precise keywords; if the posting says 'data analysis,' use that phrase rather than a synonym like 'data interpretation'." https://careerdesign.dartmouth.edu/resources/beat-the-bots-understanding-applicant-tracking-systems (2026-08-06; Search-only).
- UC Davis: "Use exact words/phrases from the job description." https://careercenter.ucdavis.edu/resumes-and-materials/resumes (2024-03-05; Search-only).
- Canada's public service says the same, "Do not use synonyms" (`resume-fit-frameworks.md` section 5, screening questions only).

**Grouping a Skills list: allowed, with a label.**
- UC Davis: skills "may be grouped into sub-categories such as laboratory skills; computer and software skills...". Same URL as above.
- MIT CAPD (blog, 2023-09-01): "you may want to organize this section into sub-sections." https://capd.mit.edu/blog/2023/09/01/enhance-your-resume-a-guide-for-first-year-undergraduates (Search-only).
- UCSD: Skills "Option to add subsections". http://career.ucsd.edu/_files/career-guides/cc-resume-guide.pdf (2025-08-08; Search-only).
- Parsing side, from the repo: a labelled line reads in order; a grid does not (`resume-parsing.md` and `latex-engine-ats.md`, both with observed extractions).

**Not found:** any source that tests "CRM: administration, data hygiene" (a factored list) against "CRM administration, CRM data hygiene" in an ATS or with readers. Whether an ATS matches the phrase "CRM administration" when the words are split by a colon and a comma: **Unverified**. Dartmouth's exact-phrase advice (above) suggests a risk for any phrase searched whole; this is **inference**. Greenhouse's "AI suggests related search terms" claim points the other way for Greenhouse only.

**What this repo already says.**
- `.claude/skills/yaarjoy-navi-write/quality-bar.md` **K2**: "Skills lines grouped by broad function, no two labels sharing a word" (commit c1afad9). That rule covers labels only; this note extends it to items.
- **H8** (no two Bullets of one Entry open with the same verb) was removed by #1134 (D2: Claude picks the verb where the sentence is most meaningful). The job seeker's 2026-11-18 words at #1010 D21 were "I dont want this to be repeated again and again". A strict no-repeat rule would partly bring H8 back, so it reverses #1134 D2 in part. Look-back rule applies: put it to the job seeker as a reversal.
- **T1**: Bullets name the concept; CRM and sales-tool vendors print in Skills; a language or general tool may name itself in the Bullet it is the method of. Today bullets E2 and E5 name vendors (Tavily, Hunter, Clay, Apollo, Pipedrive, Microsoft Teams). T1 itself already allows only Python and Claude Code to repeat Skills and bullet.
- `resume-fit-frameworks.md` section 5 rule 3: "Do not repeat a term to raise its count."
- `resume-summary-skills-sections.md`: a Skills entry and a bullet mention are "both just text to a keyword search".

**Trade-off result.** Keyword presence matters; keyword frequency is not shown to matter; exact phrase wording is advised for ATS search (Dartmouth, UC Davis, vendor "order of words"). So factoring and merging cost little only if the contiguous phrase a recruiter would search is not the thing being split. Synonyms carry the most risk. Best-supported approach: deduplicate across the page, keep each searchable phrase whole once.

## 2. Scan of the current Resumes

Resume I and Resume G (`data/resumes/current/Navaneeth-Joypal-Resume-I.json`, `-G.json`) have identical Summary, Experience, Projects, Leadership and Skills text; only the Education line differs (G adds AACSB and NIRF wording). One scan covers both. Method: script tokenizing every Skills item, group label, the Summary and every bullet; then a stem merge (plural, -ed, -ing). Content words only. Not scanned: Education lines, dates, org and title lines, the Elocity "about" line (checked by eye: "Canadian" also appears in bullet E1).

Key: S = Summary; E1..E6 = Elocity bullets in order (tender-discovery, Claude Code pipeline, Reviewed, Scored, Connected, Got quotes); F1..F5 = Easy Flux bullets in order (Generated, pricing model, conjoint, keywords, brand store); T = thesis; L = Leadership.

### 2a. Inside the Skills section

| Word | Where | Kind |
|---|---|---|
| CRM | items "CRM administration", "CRM data hygiene" | item vs item (the found example) |
| Lead | "Lead scoring and routing", "Lead lifecycle management" | item vs item |
| Pipedrive | "Pipedrive" (CRM & lead data), "Pipedrive API" (Automation & AI) | item vs item, across groups |
| revenue, operations | label "Sales & revenue operations" vs item "Revenue operations strategy" | label vs item |
| Sales | label "Sales & revenue operations" vs item "LinkedIn Sales Navigator" | label vs item (a proper name) |
| reporting | label "Reporting & BI" vs "Dashboarding and reporting" | label vs item |
| BI | label "Reporting & BI" vs "Power BI" | label vs item (a proper name) |
| CRM, data | label "CRM & lead data" vs "CRM administration", "CRM data hygiene" | label vs item |
| lead | label "CRM & lead data" vs "Lead scoring and routing", "Lead lifecycle management" | label vs item, across groups (K2 only checks label vs label) |
| automation | label "Automation & AI" vs "Workflow automation" | label vs item |

Labels do not share a word with each other (K2 holds). Words shared only between a label and its own item are the new case.

### 2b. Across Summary, bullets and Skills

| Word (stem) | Where it repeats |
|---|---|
| system | S twice ("lead-scoring system, a tender-discovery system"); also E1 |
| tender-discovery | S, E1 |
| built / Built | S ("who built"), E1, E2, F2, F5 (four bullets open "Built") |
| lead(s) | S, E2, E3, E4 (twice: "inbound leads", "hot leads"), E6 (lead time); Skills "Lead scoring...", "Lead lifecycle..." |
| pipeline | S, E2, E3; Skills "Pipeline analysis" |
| CRM | E2, E5; Skills "CRM administration", "CRM data hygiene", label |
| Pipedrive | E5; Skills "Pipedrive", "Pipedrive API" |
| Clay, Apollo | E2; Skills |
| Claude Code | E2; Skills |
| Python | F4; Skills |
| contact(s) | E2 (twice), E6, F1 |
| price / priced / pricing | E6 ("price and lead time", "priced quote"), F2 ("price floor", "competitor prices", pricing model), F3 ("price", "priced"); F2 and F3 also "floor" |
| quote(s) | E6 twice |
| against | E3 twice, F2, F4 |
| wrong | E3 twice |
| rank(ed) / keyword(s) | F3 and F4 ("ranked"); F4 twice each ("Ranked listing keywords", "keyword search position") |
| competitor | F2, F4 |
| Amazon | F2, F5 |
| check | E1 ("human check"), E3, F2 ("checked") |
| review(ed) | E3, F4 ("reviews") (a different sense) |
| turned | E2, E3 |
| reps | E4, E5 |
| agent | S ("Teams-to-CRM agent"), E5 ("AI agent") |
| first | E4 ("reached hot leads first"), E6 ("first priced quote") |
| across | E1, F2 |
| reach(ed) | E1 ("reaching shortlist"), E4 |
| Canadian | E1; the Elocity "about" line |
| Udaipur | S ("IIM Udaipur"), F1 ("150 Udaipur businesses") |
| Teams / teams | E5 (Microsoft Teams), L ("sponsorship teams"): different senses |
| day | E6 ("within a day"), L ("closing day") |

That is about 30 repeated words. Proper nouns that are the same thing (Pipedrive, Clay, Apollo, Python, Claude Code, Udaipur) are evidence, not padding. A strict page-wide rule would need to say what counts.

## 3. Rewritten Skills versions (same content, no new skills)

Only existing items reordered, regrouped or trimmed. Each version also fixes the label-vs-item repeats of 2a. Resume I and G use the same Skills text.

### Version 1: factor the common word out, one label each

```
Revenue operations: Pipeline analysis, Funnel analytics, Lead: scoring and routing, lifecycle management; A/B testing, Territory planning, Strategy
Reporting: Dashboarding, Excel, Tableau, Power BI, Looker
CRM: Administration, data hygiene, Waterfall enrichment; Pipedrive (with API), HubSpot, Salesforce, Clay, Apollo, LinkedIn Sales Navigator
Outreach: Signal-based prospecting, Email sequencing, Personalization
Technical: Claude Code, Python, SQL, Playwright, Workflow automation, Zapier, n8n, Make
```
Gains: every repeat in 2a gone; labels read as the head word; matches UC Davis/MIT label-and-list pattern. Gives up: "CRM administration", "CRM data hygiene" and "Lead scoring and routing" no longer print as contiguous phrases, which the Dartmouth/UC Davis exact-phrase advice and Workday's "order of words" caution put at risk (unverified for any named ATS); "Strategy", "Personalization" and "Dashboarding" lose their qualifier; "Outbound" (a word from the original item) is dropped.

### Version 2: keep each searchable phrase whole once, change the labels

```
Revenue operations: Pipeline analysis, Funnel analytics, Lead scoring and routing, Lifecycle management, A/B testing, Territory planning, Strategy
Reporting: Dashboarding, Excel, Tableau, Power BI, Looker
Systems: CRM administration, Data hygiene, Waterfall enrichment, Pipedrive (with API), HubSpot, Salesforce, Clay, Apollo, LinkedIn Sales Navigator
Outreach: Signal-based prospecting, Email sequencing, Outbound personalization
Technical: Claude Code, Python, SQL, Playwright, Workflow automation, Zapier, n8n, Make
```
Gains: "CRM administration", "Lead scoring and routing" and "Outbound personalization" stay whole; the only words removed are the second "CRM", second "lead", second "Pipedrive" and the label-vs-item echoes (reporting, automation, revenue operations, BI). Gives up: "Data hygiene" and "Lifecycle management" lose "CRM" and "lead"; the "Systems" label is vaguer than "CRM & lead data"; "Strategy" alone is vague.

### Version 3: merge items

```
Revenue operations: Pipeline and funnel analytics, Lead scoring, routing and lifecycle management, A/B testing, Territory planning, Strategy
Reporting: Dashboarding, Excel, Tableau, Power BI, Looker
CRM: Administration and data hygiene, Waterfall enrichment, Pipedrive (with API), HubSpot, Salesforce, Clay, Apollo, LinkedIn Sales Navigator
Outreach: Signal-based prospecting, Email sequencing, Outbound personalization
Technical: Claude Code, Python, SQL, Playwright, Workflow automation, Zapier, n8n, Make
```
Gains: fewer items, so it also saves a line; reads as natural phrases. Gives up: merged items are no longer the items the Facts were checked against (each item has a linked Fact; "Pipeline analysis" and "Funnel analytics" are two separate Facts, and merging into "Pipeline and funnel analytics" claims both but the string "Pipeline analysis" no longer exists). Needs the job seeker to confirm the merges. Highest risk to exact-phrase matching.

### Version 4: whole-page deduplication, Skills as the single place a tool is named

Skills as in Version 2, plus these changes to the bullets so Clay, Apollo, Pipedrive, Claude Code, Python and CRM appear once on the page:
- E2: "Built a Claude Code pipeline chaining Tavily, Hunter, Clay and Apollo ..." becomes "Built a pipeline chaining four enrichment tools ..." (needs a Fact check on what each tool does; **do not use as written until a Fact confirms "enrichment"**).
- E5: "Connected an AI agent to Pipedrive and Microsoft Teams so reps update the CRM" becomes "... to the sales CRM and Microsoft Teams so reps update it".
- F4: "... in Python ..." becomes "... in code ..." if the Skills "Python" item is kept; or keep Python in the bullet and drop it from Skills.

Gains: no tool name or CRM word appears twice anywhere; the Skills line is the only list a keyword reader needs, matching T1. Gives up: the bullets lose the named tools that show "in context" use, which Ladders and Dartmouth say matters ("keywords in context"); Texas A&M's advice says the opposite way (do not repeat bullet info in Skills), so there is no single answer. Costs three bullet rewrites and a Fact check, so more work than 1 to 3.

### One rule for bullets and Summary

**Rule: inside one bullet or the Summary, no content word appears twice (stem-merged: lead/leads, price/priced, rank/ranked); across bullets of one Entry, no verb opens two bullets and no non-name word is reused (name-words such as Pipedrive or Udaipur may repeat only when they name the same thing as in Skills or another section).**
Applied to the current page: E3 ("against" x2, "wrong" x2), E4 ("leads" x2), E6 ("quote" x2), F2 ("price" x2), F4 ("rank", "keyword" x2), E2 ("contact" x2) and S ("system" x2) change inside a bullet; "Built" would open only one bullet; "lead(s)", "pipeline", "price" would each be cut to one bullet. It is checkable by script (stem-merged count per bullet, per Entry) and by the build, as with the old H8.
Gives up: some natural wording ("the first priced quote", "price and lead time"); reverses #1134 D2 for verbs, so needs the job seeker's yes.

## 4. Recommendation

**Version 2, plus the bullet rule applied inside each bullet and each Entry, and Version 4's cross-section dedupe only for the CRM word and the Pipedrive repeat.**
- Reason: the sources support presence and context of a keyword, not frequency, and nobody shows that repeating helps (section 1); but exact phrases are what keyword search and the vendors' "order of words" caution protect. Version 2 removes every repeat in 2a while leaving "CRM administration", "Lead scoring and routing" and "Outbound personalization" whole once. Version 1 and 3 break those phrases; Version 4 removes context the sources value.
- Choice to put to the job seeker: whether "no word repeats anywhere" means the strict page-wide rule (about 30 repeated words, roughly 12 bullet edits, and it removes tool names from bullets) or the milder Skills-plus-within-bullet rule. I recommend the milder one; the strict one is the job seeker's call and would reverse #1134 D2 in part.
- Check before applying: the Skills items edited (Strategy, Lifecycle management, Data hygiene, Dashboarding) need their linked Facts re-read, since the item text changes. Also K2 should add "no label shares a word with an item in the same group" if this is adopted. After changes, run the build and the ATS check in `docs/research/latex-engine-ats.md` (the `.txt` test) to see the order of words survive.

## Not verified

- No full-page fetch of any web source this session; all web quotes are search excerpts (dates above).
- No primary source found for Lever, iCIMS or Taleo parsing of Skills (the repo notes the same gap in `resume-fit-frameworks.md` section 5).
- No test of how any named ATS matches a factored phrase.
- Eye-tracking: only Ladders (2018) found, which covers keyword stuffing and clutter, not repeated words; nothing found on word repetition as such.
