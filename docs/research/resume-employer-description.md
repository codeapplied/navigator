# Should a Resume describe a little-known employer in one line?

Research for the 2026-10-30 recruiter-style review, which flagged that Elocity Technologies is never described. Retrieved 2026-10-30.

**Question.** The job seeker's view: "instead of giving away and explaining elocity work as company, because this is my resume not elocity." Is that right, wrong, or right with a condition?

**Tags.** Verified = read at the source (said where only a fetch or search excerpt of the page text). Secondary = a vendor, coach or forum page. Folk = repeated advice with no source behind it. Inference = my reasoning from the sources.

**Builds on, does not repeat.**
- `docs/research/resume-density-and-white-space.md`: recruiters spend about 80% of review time on six data points, among them current title and company (Ladders 2012, Verified there); detail and explanatory copy "had little to no impact on the initial decision".
- `docs/research/resume-employer-content-and-names.md`: no source makes a company's own name confidential; the user's own NDA decides, and the Elocity paperwork is unconfirmed there.
- `docs/research/resume-rules-evidence-audit.md`: **not in the repo** (checked 2026-10-30, `ls docs/research`), so it is not cited.
- Claim limits concept, `.claude/skills/yaarjoy-navi-write/SKILL.md`, "Claim limits (Sent only)". I read `builder_claim_limit` read-only (51 rows): none restricts describing what Elocity is or does. The Elocity-related limits are about other things: 6 and 36 (a public rebuild is never presented as Elocity's system or work), 7 (never say the tender system is still in use), 39 and 45 (title), 41, 43, 44, 49 (specific claims). A descriptor must stay inside these: it says what the company is, never what its systems do or how they are used.

## Verdict

**Right with a condition.** The job seeker is right about what a description must not become: a paragraph that tells Elocity's story. Every source that recommends a descriptor caps it at **one line** and gives the same reason, that the resume is about the candidate. They are wrong that the reader can be left with no context at all. For an employer a recruiter will not recognise, the career-office sources recommend a single factual line (what the company is, in a few words). Without it the reader cannot judge the industry or scale of the work, and that is what the review flagged.

## 1. When a one-line employer descriptor helps

| Claim | Source | Tag |
|---|---|---|
| "Brief description of the employer if not a nationally (US) recognized organization. Aim to limit the description to one line. Include ticker for publically traded company or industry for private company." Also: note an acquisition in the description. | Darden School of Business (Univ. of Virginia), Alumni Career Services, Resume Style Guide, 2021-10-29. https://www.darden.virginia.edu/sites/default/files/inline-files/DardenACS_Resume_StyleGuide_Traditional.pdf | Verified (fetched 2026-10-30; the fetch returned excerpts, so I read the template text, not the whole PDF) |
| "If your company is well known, then no company description is required. If it is not well known, add a one-line description after the company name." | Stanford GSB alumni career resources, resumes page (undated). https://www.gsb.stanford.edu/alumni/career-resources/job-search/resumes | Verified (search excerpt of the page text) |
| "Include a concise one-line description – this should not go over one line. The CV is about you not the company!" Examples: "Technology start up"; "Subsidiary of x, 3rd largest software company in Canada". | Cambridge Judge Business School MBA Careers Office, CV guidelines, 2020-08-18. https://www.jbs.cam.ac.uk/wp-content/uploads/2020/08/2020-cambridge-mba-cv-guidelines.pdf | Verified (search excerpt of the PDF) |
| "If it is not a widely recognized company, please include a one-line description of the company, in italics, below the company name." | Northeastern University D'Amore-McKim Graduate Career Center, 2017-08-22. https://damore-mckim.northeastern.edu/wp-content/uploads/2019/01/gcc_resume_coverltr_guidelines2017.pdf | Verified (search excerpt of the PDF) |
| "If you're not working for a well-known global company, it's helpful to provide context about your employer, such as the size of the company, turnover and sector they operate in." | GMAC (the GMAT body), "What should you include on your MBA resume", 2023-04-03. https://www.gmac.com/resources/learners/how-to-apply/application-guidance/should-include-mba-resume | Verified (search excerpt) |
| "Include a sentence to describe what the firm does, who their customers are, where their operating markets are"; a relatively unknown company "could be less relatable to the reader". | AACSB, "How to write a business school resume", 2017-11-20. https://www.aacsb.edu/insights/articles/2017/11/how-to-write-a-compelling-business-school-resume | Verified (search excerpt); written for MBA admissions readers |
| "A brief description of the organization" for a smaller company or less widely known industry (Yale SOM, quoted). | crackthemba.com MBA resume guide, 2026-04-23. https://www.crackthemba.com/blog/mba-resume | Secondary (a coach quoting a school; the Yale page not read) |
| "The one-line company descriptor is the highest-leverage fix available": what the company sold, to whom, its stage, rough headcount. | resumeats.net, 2026-08-10. https://resumeats.net/blog/ats-resume-startup-experience-format-2026 | Secondary (vendor) |
| A descriptor of 12 to 18 words, right after the company name or under the title, so the entry "reads like employment". | resumesolving.com, 2026-05-31. https://resumesolving.com/how-to-describe-your-startup-on-a-resume | Secondary (vendor); the word count is Folk |

**Where the evidence comes from.** Every primary-grade source above is a business-school or MBA-admissions office, whose reader is outside the candidate's industry. I found no university career-centre page for early-career technical or sales roles that states the rule (MIT CAPD, Berkeley and UC Davis resume pages came up and are silent on it, search excerpts, 2026-10-30). So the evidence is strongest for a reader outside the industry and weaker for one inside it. Inference.

**Helps when:**
- The employer is unknown to the reader (all rows above).
- The reader is outside the employer's industry. The user applies across GTM, sales and marketing roles, so many readers will not know EV-charging software (the user's example; unverified). Inference.
- The name gives no scale signal. At companies under 25 employees only 38% of jobs have a recruiter attached (Ashby 2025 data, via https://www.1752.vc/learn/how-to-write-a-resume-for-a-startup-job, Secondary), so a hiring manager often reads with no HR translation.
- Industry match is a screening question. A descriptor puts "EV" and "Canada" next to the employer name, where Ladders 2012 (see `resume-density-and-white-space.md`) says recruiters look first. Inference.

## 2. When it hurts

- **Space.** Ladders (Verified in `resume-density-and-white-space.md`) found extra explanatory copy did not help the first decision and dense resumes scored worse. One line is accepted by every source; a second line is where the cost shows. A GMAT Club advisor reply (2013, forum, Secondary) calls "a total of 2 lines" including the name line "a good investment".
- **Reads as the company's story.** This is the job seeker's point. Cambridge JBS says it in nearly the same words ("The CV is about you not the company!"), and every source above caps the line at one. The danger is a long descriptor with mission, funding or product claims. Inference.
- **Company claims the candidate cannot support.** Words like "leading" or "innovative" are the candidate's claim about the employer. The primary templates ask only for category facts (industry, product type, customer, place, ticker or size). Inference.
- **ATS.** I found no ATS vendor document saying a descriptor line helps or hurts. Greenhouse's support page (2026-03-02, https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse, Verified from a search excerpt) lists "company names that don't include identifying words such as Inc., Co., LTD, or LLC" and complex layouts as parse problems; it says nothing of descriptors. Berkeley Career Engagement (2022, Verified excerpt) advises "work history format (position title, name of company, and dates)". The safe form is therefore plain text on its own line with the company name unchanged. Inference.
- **Confidentiality.** See section 4.

## 3. Usual form

| Form | Seen in | Gains | Gives up |
|---|---|---|---|
| **One italic line under the employer name** | Darden, Northeastern, Cambridge JBS; Stanford says "after the company name" | The template form in primary sources; read before the bullets; easy to delete when the employer is known | One line of height per employer |
| **In the header line** after the name: "Elocity Technologies, EV-charging software, Canada" | resumesolving.com (Secondary); the user's own example; Stanford's wording allows it | No extra line | Longer header line; may wrap; the employer name is harder to pick out |
| **Folded into the first bullet** | GMAT Club advisor reply (Secondary): describe the role "making sure that this role description makes the nature of the company evident" | No extra space; stays about the candidate | A longer bullet; missed if a reader skips bullets |

**What the current Resume does.** `data/resumes/current/Navaneeth-Joypal-Resume-G.json` shows the org as "Elocity Technologies" with no descriptor, but bullet 1 already says "Canadian EV-market records" and "a 4-person sales team". So industry and team size are folded in for one bullet; the review's complaint is partly about the entry header. Inference from reading the JSON.

## 4. Confidentiality and NDA considerations

- Naming the employer is universal practice and not a disclosure by itself; some NDAs can prohibit even that, so the agreement decides (`resume-employer-content-and-names.md`, Resume Worded and Kickresume, Community). Whether Elocity has such a clause is **unconfirmed**.
- A category descriptor ("EV-charging software, Canada") is public-level if Elocity says it about itself. The legal definitions turn on secrecy and value, not on a public line of business (CIPO, Verified in `resume-employer-content-and-names.md`, section 3.1). Inference: copy the category from Elocity's public site or LinkedIn page, not from internal material. **I did not check Elocity's public pages**, so the example wording is unverified.
- Keep out of the line: headcount, revenue, funding, customer names. The primary templates ask for industry and type; where a school asks for size (GMAC, AACSB), use a published figure or leave it out.
- A copied company tagline is the employer's copyright text (`resume-employer-content-and-names.md`, section 1); a short factual category in the user's own words is not copying. Inference.
- In this repo, claim limits 6, 36 and 7 do not bar a descriptor, but the line must not suggest the user speaks for Elocity, that the public rebuilds are Elocity's, or that the tender system is still in use.

## 5. India-market guidance

I found no IIM, ISB or IIT career-office page with a rule on employer descriptors. What surfaced is Secondary:
- emprego.com, "How to write a resume for the Indian job market", 2026-07-21 (https://emprego.com/guides/resume-india): title, company, city, dates, then three to five measurable bullets; silent on descriptors.
- GMAT Club forum, 2021-09-17: an admissions coach for Indian applicants says to include "a SINGLE LINE company description" and "if you work in unknown companies/ startups/ regional companies, then you must include a company description", with category, size, countries and, for startups, funding status.
- Experts' Global (Indian MBA admissions consultancy), 2018-07-26: "If your experience is not with a very well-known firm, include a short description against the company's name."

These agree with the primary rule but add no independent evidence. Absent: any Indian institution's rule.

## 6. The job seeker's argument, tested

"Instead of giving away and explaining elocity work as company, because this is my resume not elocity."

- **Right:** the resume is about the candidate. Cambridge JBS says so, and Ladders supports that extra explanatory copy does not move the first decision. A descriptor that runs past one line, praises the company or explains its product takes space from the candidate's results.
- **Not the whole case:** a reader who has never heard of Elocity cannot tell the industry, scale or seriousness of the work from the name. The sources that address this case give one cure, a single line of category facts, so the choice is not "explain Elocity" versus "talk about me".
- **When the job seeker's position is defensible:** if the bullets already carry the context (bullet 1 does) and the template is short of lines, folding the context into the bullets is reasonable. The case for adding a line is recommended practice, not measured outcome: I found no study testing whether a descriptor changes callback or rating rates. Absent.

## 7. Options

| Option | Gains | Gives up |
|---|---|---|
| **A. One short factual line under "Elocity Technologies"**, e.g. "EV-charging software company, Canada" (wording unverified; take the category from Elocity's public page) | Matches Darden, Stanford, Cambridge, Northeastern; answers the review; makes no claim about the candidate | One line of height; check page fit |
| **B. Put it in the header line** after the company name | No extra line | Longer header line, may wrap; harder to scan the name |
| **C. Keep the header bare, context only in bullet 1** (today, and the job seeker's view) | No space; stays about the candidate | The review's flag stays; a reader who skips bullets sees an unknown name; no source recommends this for an unknown employer, though none forbids it |
| **D. A longer 2-line description** (product, customers, stage, size) | Most context | Against every cap found; reads as Elocity's story; invites unverifiable company claims and confidentiality questions |

## 8. Recommendation

Option A with a limit: one line, category facts only (what it is, where), no adjectives, no figures, no funding or customer names, in the user's words from Elocity's public description. If the page is full, use B. Do not use D. Keep C only if the line budget cannot take A or B, and treat it as a trade-off, not a rule. The job seeker decides. Before the line goes into a Sent Resume, confirm Elocity's public description and that no confidentiality clause covers naming its industry (both unconfirmed).

## Open points

- Elocity's public description and any NDA wording: not checked.
- No source measures the effect of a descriptor on outcomes; the evidence is career-office practice.
- Nearly all primary-grade sources are MBA or business-school offices; early-career technical resume guides were silent.
- Several quotes come from search-result excerpts of page text, not full-page reads; marked per row.
