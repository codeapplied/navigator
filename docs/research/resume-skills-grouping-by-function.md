# Research: grouping the Skills section by function, and the words GTM and RevOps postings use

Sources read 2026-10-07. The question comes from the job seeker, who proposed a new Skills layout and asked why it might be better.

Current Skills section:

```
GTM & Revenue: Data enrichment, CRM data hygiene, Lead scoring and routing, Dashboarding and reporting, Signal-based prospecting, Email sequencing
Programming: Python, SQL, Web scraping, AI-augmented tooling (Claude Code)
Sales & CRM tools: Pipedrive, Clay, Hunter, RocketReach, HubSpot, Outlook
Data & AI tools: Azure, ElevenLabs, SQLite
```

Proposed:

```
GTM & Revenue: Signal-based prospecting, Email sequencing, Funnel analytics, Dashboarding and reporting
Sales & CRM: Data enrichment, CRM data hygiene, Lead scoring and routing, Pipedrive, Clay, Hunter, RocketReach, HubSpot, Outlook
Data & AI tools: Azure, SharePoint, ElevenLabs, AI-augmented tooling (Claude Code), multi-agent workflows
```

**Read first, cited, not repeated here:** `docs/research/resume-summary-skills-sections.md` §2 (categorised vs flat Skills, no controlled study; Harvard's categorised template; the Skills/Tools split; exact-phrase keyword advice), `docs/research/gtm-engineer-requirements.md` (12-posting requirement table; 37-posting keyword scan; Pipedrive in 0 of 37), `docs/research/resume-missing-keywords-functions.md` (102-posting scan; what "funnel", "dashboarding" and similar words need from a bullet), `docs/research/resume-fit-frameworks.md` §5 (list only skills a Fact supports) and §9 (Greenhouse and Workday parsing; Workday does not fill Skills fields from the parse).

**Repo rules this touches** (in `.claude/skills/yaarjoy-navi-write/quality-bar.md`, working tree on 2026-10-07): T1 (the category leads, the tool is named), K1 (a Skills item prints only when a Bullet on the page shows it), K2 (Skills lines grouped by broad function, each line holds one function's Skills and then its Tools), K3 (no two Skills labels share a word).

**Tags**

- **[Verified: URL]**: I opened the page or the employer's public job-board API myself on 2026-10-07, and the quote is on it.
- **[Search-only: URL]**: seen only in a search-engine summary. The page was not opened, or returned an error.
- **Secondary**: a resume-builder, coaching or vendor page. Its commercial interest is named.
- **Judgement**: my reasoning from the sources. Not a sourced claim.

## Method: the posting scan

I pulled every live posting from the public job-board APIs of 115 employers (Ashby `api.ashbyhq.com/posting-api/job-board/<co>`, Greenhouse `boards-api.greenhouse.io/v1/boards/<co>/jobs?content=true`, Lever `api.lever.co/v0/postings/<co>`). These APIs return the same text as the posting page. Of about 13,000 postings, I kept titles in GTM engineering, GTM systems or operations, RevOps, sales operations, marketing operations, growth, lifecycle and demand-generation marketing, and business or sales systems. I dropped recruiter, finance, HR, legal and support titles, and merged the same title posted in several cities.

- **Result:** 234–236 postings from 67 companies (the boards changed slightly between runs). Nearly all were published in 2025–2026; every posting quoted below was published in 2026.
- **Families by title:** 75 builder (GTM engineer, systems, growth engineer), 86 ops (RevOps, sales ops, GTM strategy and operations), 73 marketing. 82 titles carry no senior marker (no Senior, Lead, Manager, Director, Head, Staff, Principal, Founding).
- **Requirement sections only:** for 199 postings I could split the text by its headings and read only the requirement sections ("What you bring", "Qualifications", "Nice to have" and similar). This matters. AI companies use words like "agentic" and "AI agents" in their About text, which is not a requirement. Counts below are from these 199 requirement sections unless marked "anywhere".
- **Caveats:** I chose the companies. They are mostly US tech firms on Greenhouse, Ashby or Lever, and many are AI companies. Only 19 postings are located in India. So the counts show how these employers write, not market shares. Every quote below is from this scan and tagged Verified with the posting's public URL.

---

## Bottom line

1. **Grouping Skills by function, with each function's skills and tools on one line, is a documented practice, but only resume-builder guides name it.** University career centres group Skills under labels, but mostly by type of tool: "Programming Languages | Tools | Platforms" (University of Florida, 2025), "Software:", "Web Programming:", "Databases:" (UConn). Resume Worded (Secondary) says technical skills "can be grouped according to their function", and shows a line that mixes a method with tools: "Data & Analytics: Tableau, Power BI, A/B testing". No source tests either layout against outcomes. The one parser vendor whose documentation I could read (Textkernel) assigns its own skill type ("Professional, IT, or Soft") and records the section where it found each skill. So the resume's own grouping does not decide how a parser files a skill: a word counts if it is on the page. The gain from function grouping is for the human reader: it shows which tool did which work, the same reason as rule T1 (§1).
2. **Postings group by type at the top (duties, requirements, nice-to-haves). Inside the requirement bullets they write capability first, with tools as examples.** Of 402 requirement bullets that name a tool, a rough word test put about 4 in 5 inside a capability or outcome statement, and about 1 in 5 as a bare tool list. Examples: "Hands-on GTM tooling experience: CRM configuration, automation, sequencing platforms, and the integrations that tie them together" (Basis); "Fluency with AI and automation tooling (Claude, Clay, n8n, or similar) as a builder, not just a user" (Baseten). Bare tool lines exist but are fewer: "Tech Literacy: Proficient in the GTM Stack (such as Gong, Tableau, Salesforce, Clari)" (Okta). Clay's own guide sorts GTM engineering work by function: "data foundation, data modeling, and data activation". A function-grouped Skills line matches how these postings are written more closely than a skills line plus a separate tools line (§2).
3. **For AI work, the words in requirement sections are "AI tools", "AI-powered", "LLMs", "MCP", "AI-assisted", "Claude Code", "AI fluency", "agentic workflows", "AI-native" and "evals".** Claude is named in 15 of 199 requirement sections, and Claude Code in 7. "Multi-agent" is in none of the 199, and in 1 of 234 postings anywhere: a senior AI Architect role at Samsara. "AI-augmented" is in none of the requirement sections, and in 1 posting's duties (Gusto). "AI agents" is mostly company boilerplate: it appears anywhere in 41 postings but in only 5 requirement sections. Postings also ask for proof: "you can point to concrete things you've shipped this way" (Harvey). So "Claude Code", "agentic workflows" and "AI agents" are words screeners search for. "Multi-agent workflows" and "AI-augmented tooling" are not (§3).
4. **None of the 236 postings asks for SharePoint or Microsoft 365. Azure is in 1 of 199 requirement sections, as a cloud-engineering option.** Azure appears anywhere in 14 postings, but 13 of those are boilerplate (MongoDB's company blurb, "available across AWS, Google Cloud, and Microsoft Azure"). For comparison, requirement sections name Salesforce in 108, SQL in 83, Excel in 33, HubSpot in 26, Clay in 22, Google Sheets or "Sheets" in 19, n8n/Zapier/Make in 14, Workato in 11, Power BI in 4 and Google Workspace in 1. The India slice is too small to judge (19 postings). Search results for Indian sales-ops postings show Power BI, Power Automate and MS Excel, but I could not open those pages (§4).
5. **Dropping Python and SQL removes the most-asked technical words after Salesforce.** SQL is in 83 of 199 requirement sections (42%) and Python in 39 (20%); 97 (49%) ask for at least one. Builder roles ask for Python most (32 of 75 postings, anywhere in the text); ops and marketing roles ask for SQL (42 of 86 and 27 of 73). "Web scraping", "SQLite", Pipedrive, Hunter, RocketReach and Outlook are each in 0 requirement sections. The risk is real for SQL above all. Rule K1 still applies: SQL and Python print only if a Bullet on the page shows them (§5).

---

## 1. Is grouping Skills by function a documented practice?

### What career centres show

- **University of Florida Career Connections Center, Technical Resume Guide (2025-09):** "Include a 'Technical Skills' section listing programming languages, tools, frameworks, and software. Organize this section logically (e.g., Programming Languages | Tools | Platforms)." It also says to "Use language that mirrors the posting, including specific programming languages, frameworks, and action verbs." [Verified: https://cdn.uconnectlabs.com/wp-content/uploads/sites/244/2025/09/Technical-Resume-Guide.pdf.pdf] The grouping it names is by type (languages, tools, platforms), not by function.
- **UConn Center for Career Development, Skills Sections Supplement (updated 08/2018):** sample lines use labels such as "Software:", "Web Programming:", "Databases:", "Operating Systems:", and one ability-type line, "LABORATORY SKILLS: DNA Isolation & Amplification; ... Gel Electrophoresis". Two labels lean toward function: "Social Media: Instagram; Twitter; YouTube; WordPress" and "Web: Google Docs, Slides, Sheets; OneDrive for Business". [Verified: https://cdn.uconnectlabs.com/wp-content/uploads/sites/7/2019/06/Skills-Sections-Supplement.pdf] The page is from 2018.
- **Harvard FAS** templates categorise Skills ("Technical skills", "Language proficiency", "Laboratory techniques"), already Verified in `resume-summary-skills-sections.md` §2.1.
- **Baker College** tells writers of a *functional* resume to pick "4-6 skill headings" and notes: "Your skill headings may look different for each job you apply for because there will be different requirements and key words." [Verified: https://services.baker.edu/TDClient/1973/Portal/KB/ArticleDet?ID=152914] This is about a whole resume built around skill headings, not a Skills section. It is not the same layout.

### What resume-builder guides say (Secondary, commercial interest in selling resume reviews and templates)

- **Resume Worded (Rohan Mahtani):** "Breaking your skills down into discrete categories can make an otherwise long list easier to read and digest. If you have skills in different areas that aren't obviously related but are both relevant to the position — for example, programming and project management, or sales and data analysis — this is a good way to group them." And: "Technical, software, and programming skills can be grouped according to their function like in this example." Its sample line, "Data & Analytics: Tableau, Power BI, A/B testing", puts a method (A/B testing) and tools under one function label. Its summary advice: "Wording mirrors the job description — that's what ATS software matches on", and "Two to three lines, grouped by category". [Verified: https://resumeworded.com/skills-section-on-resume-key-advice]
- Several other builder pages repeat "group by domain" advice with no evidence behind it (VisualCV, Rezi, ResumeGeni) [Search-only: https://visualcv.com/blog/how-to-list-technical-skills-on-your-resume; https://rezi.ai/posts/skills-section].

### What taxonomies and parsers do

- **O\*NET** keeps "Technology Skills" (named software) apart from "Skills" (abilities such as "Active Learning"). Inside Technology Skills, it files each named tool under a function class: "Customer relationship management CRM software", "Business intelligence and data analysis software — Google Looker Analytics" (Search Marketing Strategists, 13-1161.01). [Verified: https://www.onetonline.org/link/details/13-1161.01; https://www.onetcenter.org/dictionary/29.0/excel/technology_skills.html] So the US government's occupation taxonomy groups tools by function, but keeps abilities and tools apart.
- **Textkernel** (parser vendor; owns the Sovren parser) documents its parse output. Each skill has "Type of skill. Possible values are Professional, IT, or Soft". "FoundIn ... SectionType: The section(s) where the skill was found. Id: If applicable, the Position ID or Education Id". "MonthsExperience: Describes the amount of experience a candidate has with this skill." The related-professions score is "weighted based on ... The amount of experience a candidate has with each skill, based on work history dates." [Verified: https://developer.textkernel.com/tx-platform/v10/resume-parser/api/]
- Judgement: the parser files a skill under its own taxonomy, whatever the resume's line label says. So neither layout changes keyword matching for this parser. A tool named inside an Experience bullet can be tied to a Position and its dates; a tool named only in Skills cannot. That favours naming tools in Bullets too (rule T1 and K1 already do), not one Skills layout over another.
- Workday does not fill its Skills fields from the parse, and Greenhouse shows recruiters the resume as sent (`resume-fit-frameworks.md` §9). I found no documentation from any ATS saying a Skills-section grouping is used for matching.

### Net

- Function grouping is common builder advice and matches how O\*NET files tools. Career centres more often group by type of tool. No one has tested either against interview rates. **Judgement:** pick the layout for the human reader. Function grouping shows which tool did which work, and it is the layout the job seeker already chose in rule K2.

## 2. How do 2025–2026 postings group and name their requirements?

### Top level: by type and priority

The most common headings in the 234 postings are "About the role" (87), "What you'll do" (about 91 across spellings), "Responsibilities" (39), "Preferred qualifications" (33), "Who you are" (31), "Nice to have" (21), "What you bring" (21), "Minimum requirements" (15) and "Bonus points" (13) [Verified: scan, §Method]. So postings separate duties from requirements, and required from nice-to-have. Headings that name skills or tools are rare: "skills you'll need to bring" (2), "skills" (1), "required skills" (1), "tooling" (1). I found no posting split into a skills block and a separate tools block the way the current Resume is, but I did not check every posting by hand for this.

### Inside requirement bullets: capability first, tools as examples

Of 402 requirement bullets that name at least one tool, a rough word test classed about 325 as a capability or outcome statement that names the tool, and about 77 as a bare tool list or "proficiency in X" line. The test is crude (it misreads some lines), so treat the split as "most", not as a measured share. Examples:

- Capability, then the tools: "Hands-on GTM tooling experience: CRM configuration, automation, sequencing platforms, and the integrations that tie them together" and "Embed AI natively : Build AI-powered workflows for enrichment, scoring, pipeline visibility, and rep productivity. Evaluate and integrate tools like Clay, Gong, and Apollo into a coherent, non-redundant stack." (Basis, GTM Engineer, 2026-09-03) [Verified: https://jobs.ashbyhq.com/basis-ai/9a6ccd36-3fe4-4e49-b81e-a9f934d9ec01]
- "Fluency with AI and automation tooling (Claude, Clay, n8n, or similar) as a builder, not just a user" (Baseten, GTM Systems Manager, 2026-08-27) [Verified: https://jobs.ashbyhq.com/baseten/7a999a4e-5e04-4432-a7fe-86ad1151e061]
- "Experience using AI-driven tools or agentic workflows to automate GTM tasks and enrich firmographic and demographic data" (Decagon, Marketing Operations Manager, 2026-04-13) [Verified: https://jobs.ashbyhq.com/decagon/c6e70f60-9ed5-416a-8b37-bff69de9db93]
- "Systems Thinking: Strong understanding of integrations, APIs, and data flow across a marketing stack, including native integrations, middleware (Zapier), or custom-built connections." (LangChain, Marketing Operations Systems, 2026-07-15) [Verified: https://jobs.ashbyhq.com/langchain/7441ccb7-bc77-4966-8d2f-e9ff487bc651]
- "Data & analytics: monitor our CRM, records and dashboards and own various reporting for GTM leadership." (Decagon, Revenue Operations Associate) [Verified: https://jobs.ashbyhq.com/decagon/a37149ba-06c8-4b3a-8965-4c4eff89bee7]

### Function labels on duty bullets

Some postings label duty bullets by function, then name the tools inside:

- "Scoring: Account scoring, lead scoring, PLG activation scoring, intent signal aggregation. Build and maintain scoring models in Snowflake, push scores to Salesforce via reverse ETL." / "Data orchestration: Polytomic, Hightouch, and Workato pipelines that move data across Snowflake, Salesforce, NetSuite, Apollo, Unify, and the rest of the stack." / "Reporting infrastructure: Snowflake models that power pipeline, forecast, comp, and exec reporting." (Perplexity, Sales Systems Engineer, Enterprise Operations, 2026-05-19) [Verified: https://jobs.ashbyhq.com/perplexity/6eedd99c-ff6a-470b-a7cc-3303e1c0b7fc]
- "Optimize the Stack: Master and evolve our use of Salesforce, Gong, and Clari" (Okta, Sales Strategy & Operations Manager, ANZ, 2026-04-28) [Verified: https://www.okta.com/company/careers/opportunity/7860180?gh_jid=7860180]

### Bare tool lines exist, mostly in ops roles

- "Tech Literacy: Proficient in the GTM Stack (such as Gong, Tableau, Salesforce, Clari)." (Okta, same posting) [Verified: URL above]
- "Preferred tech experience: Salesforce CRM, CPQ, & Renewals modules. Clari Forecasting, Claude Code/CoWork Skill implementations, and Advanced Excel/ G-sheets" (Rubrik, Field Sales Operations Manager, 2026-09-08) [Verified: https://www.rubrik.com/company/careers/departments/job.8173615?gh_jid=8173615]
- "Business systems you will integrate with: Salesforce, NetSuite, HRMS, Slack, Google Workspace" (Mindtickle, Software Engineer, Business Systems, Pune, 2026-09-09) [Verified: https://jobs.lever.co/mindtickle/b6e024c2-42c2-463c-8bc8-ca0aa0826845]

### Clay's own material

- Clay's guide sorts the work by function: "Their work progresses through three rungs ... Data foundation: Keep CRM and warehouse records clean, deduped, and trustworthy. (Automated enrichment jobs, schema audits, 'merge-and-purge' routines, and ownership rules.) ... Data activation: Deploy unique data points in revenue-generating workflows. (Automated outreach, meeting notes, churn-risk or expansion nudges, sales enablement, etc)." On tools: "Familiarity with Clay, n8n, Zapier, Lovable, Bolt, TypeScript, Python, or SQL is nice". (Clay, "GTM Engineering: What It Is and How to Hire in 2026", Mishti Sharma and Varun Anand, 2026-04-21) [Verified: https://www.clay.com/blog/gtm-engineering] Clay is the vendor that coined the role, so read this as the role's originator, not a neutral voice.
- Clay's hiring guide names "tool-operator" listing without outcomes as a red flag (already Verified in `gtm-engineer-requirements.md` §2.3).

### Net

- **Judgement:** postings ask for capabilities and name tools as examples of them. A Skills line that reads "function: abilities, then the tools used for them" mirrors that shape. A separate tools line mirrors only the minority "Tech stack" bullets. Keyword matching is the same either way (§1).

## 3. How do postings name AI and agentic work?

### Counts (199 requirement sections, versus anywhere in the same postings)

| Term | Requirement sections | Anywhere | Notes |
| --- | --- | --- | --- |
| AI (the word) | 110 | 187 | |
| LLM / LLMs | 26 | 35 | |
| "AI tools" / "AI tooling" | 19 | 39 | |
| Claude | 15 | 25 | |
| agentic | 14 | 45 | 28 postings have it only in About/boilerplate |
| AI-powered | 11 | 49 | |
| MCP | 9 | 11 | |
| AI-assisted | 8 | 25 | includes "may use AI-assisted tools" hiring notices |
| Claude Code | 7 | 12 | |
| AI-native | 6 | 44 | mostly company self-description |
| AI-driven | 6 | 18 | |
| AI agents | 5 | 41 | 30 only in boilerplate |
| AI coding tools | 5 | 8 | |
| Cursor | 4 | 11 | |
| ChatGPT | 3 | 5 | |
| multi-agent | 0 | 1 of 234 | Samsara, AI Architect – GTM Systems |
| AI-augmented | 0 | 1 | Gusto, in duties |

Phrase counts in requirement sections (postings): "AI tools" 14, "AI-powered" 11, "LLMs" 9, "MCP" 9, "AI-assisted" 8, "Claude Code" 7, "AI fluency" 7, "agentic workflows" 6, "AI-native" 6, "evals" 6, "AI-driven" 6, "AI-enabled" 6, "AI agents" 4, "AI coding tools" 4, "prompting" 3, "building with AI" 3, "prompt engineering" 1. [Verified: scan]

### How the phrases are used

- "Demonstrated AI fluency: you already use AI tools (Claude, ChatGPT, Clay AI, Zendesk AI, or similar) to build workflows, automate admin tasks, draft configurations, and troubleshoot, and you can point to concrete things you've shipped this way." and "Experience building or deploying AI agents in production (e.g., agentic prospecting, AI ticket triage, health-score automation)" (Harvey, GTM Systems Administrator, EMEA, 2026-09-15) [Verified: https://jobs.ashbyhq.com/harvey/953b710f-3c48-4409-ad30-6416da8ed043]
- "you're already using tools like Claude, Claude Code, or Cursor to build and ship solutions, not just experimenting with them." (Decagon, Business Systems Manager, 2026-09-01) [Verified: https://jobs.ashbyhq.com/decagon/40107edb-55f2-4153-914e-de78e092cd5f]
- "Comfortable building with AI coding tools (Claude Code or similar) and reading enough code and SQL to ship and debug what you build." and "You know when a workflow step needs an LLM and when it needs deterministic logic, and you've shipped both." (Zip, GTM Engineer, 2026-09-30) [Verified: https://jobs.ashbyhq.com/zip/a87590f6-4226-4165-b2d0-15376b7d4ee3]
- "Hands-on experience building with AI coding platforms (Claude Code, Cursor, or equivalents) to ship JavaScript and create reusable internal tooling" (Attio, Forward Deployed GTM Engineer, 2026-05-29) [Verified: https://jobs.ashbyhq.com/attio/cef00929-63ab-4927-8a3c-1ea1d4224606]
- "Experience with AI-assisted workflow automation or prompt-based tooling in a GTM context" (Ashby, GTM Systems Analyst, 2026-08-27) [Verified: https://jobs.ashbyhq.com/ashby/c62ec47a-8de9-4781-b1f7-563a229c4e90]
- "You've shipped AI-powered systems: track record of deploying AI-powered internal tools, automations, or agentic workflows at scale" (Clay, GTM Engineer Manager – Seller Efficiency, 2026-08-31) [Verified: https://jobs.ashbyhq.com/claylabs/546b27c1-8808-4808-bd98-5c6cad88d88c]
- "Hands-on experience with AI or LLM tooling embedded in growth workflows" (Basis, GTM Engineer and Revenue Operations Analyst, 2026-09) [Verified: https://jobs.ashbyhq.com/basis-ai/9023c508-8681-4af5-96e4-491ce5ff3e00]
- "Demonstrated use of AI tools — Claude, ChatGPT, Cursor, or similar — to meaningfully automate or accelerate your work. We want specific examples." (Hex, Growth Marketing Manager, 2026-10-06) [Verified: https://jobs.ashbyhq.com/hex/98482446-835b-46ed-b2fc-00ad9ced8082]
- "You have put AI or automation into a live sales workflow and can describe the result." (Synthesia, Director, Sales Strategy and Operations, 2026-08-24) [Verified: https://jobs.ashbyhq.com/synthesia/11571432-672d-41d9-80ec-bfc7708ae96a]
- Indian example: "You've built or automated something with an LLM that made a real person's life easier." (Sarvam, Growth Marketing Intern, Bengaluru, 2026-09-23) [Verified: https://jobs.ashbyhq.com/sarvam/1eb3008a-2014-4a6c-8a35-cfa7caf8a60f]
- The only "multi-agent": "Serve as the organization's technical authority on LLM orchestration: prompt safety, retrieval-augmented generation, model context management, tool calling, multi-agent coordination, and responsible AI design" (Samsara, AI Architect – GTM Systems, 2026-08-03), a senior architecture role. [Verified: https://www.samsara.com/company/careers/roles/8104166?gh_jid=8104166]
- The only "AI-augmented": "designing the systems (including AI-augmented ones) that scale our capacity" (Gusto, GTM Insights & Operations, 2026-09-09), in the duties, not the requirements. [Verified: https://job-boards.greenhouse.io/gusto/jobs/8167933]
- Clay's own guide does not use "multi-agent". It names Claude ("learned SQL on the job with Claude"), Claude Code and Codex as coding agents, "Claygents" and "Account Agents", and "agentic workflows" in a linked playbook's description. [Verified: https://www.clay.com/blog/gtm-engineering] (A fetch-tool summary of this page claimed a "multi-agent" mention; the page text has none, so it is not claimed here.)

### Net

- **Judgement:** the words to use, where a Fact supports them, are the tool name ("Claude Code") and one of the recurring phrases: "agentic workflows", "AI agents", "LLM", "AI-powered workflows", "AI tools". "Multi-agent workflows" matches no requirement in this sample, and "AI-augmented tooling" matches none either. Postings also want the AI work shown as something shipped with a result, which is a Bullet's job (rule K1), not the Skills line's.

## 4. Microsoft 365, SharePoint and Azure versus other stacks

| Term | Requirement sections (of 199) | Anywhere | Notes |
| --- | --- | --- | --- |
| Salesforce | 108 | 122 | |
| SQL | 83 | 84 | |
| Excel | 33 | 35 | e.g. "Advanced Excel/Google Sheets skills" (Synthesia, Senior Sales Operations Analyst) |
| HubSpot | 26 | 29 | |
| Clay | 22 | 39 | "anywhere" includes Sierra's co-founder Clay Bavor |
| Google Sheets / "Sheets" | 19 | 23 | |
| n8n / Zapier / Make | 14 | 15 | |
| Workato | 11 | 13 | |
| spreadsheet(s) | 7 | 13 | |
| Power BI | 4 | 4 | |
| Copilot | 3 | 7 | |
| Microsoft (any word) | 2 | 15 | 13 only in boilerplate |
| Azure | 1 | 14 | 13 only in boilerplate (MongoDB's company blurb); the requirement is "Hands-on cloud experience (GCP preferred; AWS or Azure is fine)" (Mindtickle) |
| Google Workspace / G Suite | 1 | 6 | |
| Microsoft 365 / Office 365 | 0 | 0 | |
| SharePoint | 0 | 0 | |
| Power Automate | 0 | 0 | |
| Microsoft Office / MS Office | 0 | 0 | |
| Outlook | 0 | 0 | |

[Verified: scan; Mindtickle https://jobs.lever.co/mindtickle/b6e024c2-42c2-463c-8bc8-ca0aa0826845]

- In this sample, the Microsoft word that postings ask for is **Excel**, almost always paired with Google Sheets: "Strong in Excel or Google Sheets; you can build a pipeline coverage model" (Modal, Revenue Operations, 2026-07-30) [Verified: https://jobs.ashbyhq.com/modal/a5d0e0e2-8d15-491d-9169-64be23f62034]; "Microsoft Excel power user." (Apollo.io, Senior Business Systems Analyst II, 2026-08-04) [Verified: https://job-boards.greenhouse.io/apolloio/jobs/6131043004].
- **India.** Only 19 postings in the scan are India-located, so the scan cannot answer this for India. Search results for Indian sales-ops postings show Microsoft-stack asks: a GEP "Sales Operations & Data Analytics – Sr. Associate" posting that reportedly requires "Power BI, Power Automate, and Power Query" [Search-only: https://jobsindia-apac-gep.icims.com/jobs/34581/sales-operations-%26-data-analytics--sr.-associate/job (404 on fetch)], and Bangalore sales-ops postings that reportedly ask for "Microsoft Office (Excel, PowerPoint, Word)" and Power BI [Search-only: search summary; pages not opened]. An Indian Inventive AI RevOps posting asked for "HubSpot (primary CRM)" and "Excel / Google Sheets" [Verified: https://careers.sierraventures.com/companies/inventive-ai-yc-s23/jobs/70837038-sales-operations-revenue-operations-full-time, posted "6+ months ago", now closed]. None of these mention SharePoint.
- **Judgement:** SharePoint and Azure carry little keyword value for these roles in this sample. If the Fact behind them is "connected reports to the Azure / SharePoint APIs", the posting words that fit are "APIs" (in 31 requirement sections) and "integrations", which a Bullet can show. Rule K1's Tool exception lets a Tool print in Skills when a Bullet shows the work it did; that is a page-honesty rule, not evidence that screeners search for it.

## 5. Does dropping Python and SQL risk anything?

| Group | Python | SQL |
| --- | --- | --- |
| All requirement sections (199) | 39 (20%) | 83 (42%) |
| Either, all requirement sections | 97 (49%) | |
| Builder titles, anywhere (75) | 32 | 28 |
| Ops titles, anywhere (86) | 8 | 42 |
| Marketing titles, anywhere (73) | 6 | 27 |
| Titles with no senior marker, anywhere (82) | 24 | 41 |

[Verified: scan. Python and SQL almost never appear in boilerplate (1 and 0 postings), so "anywhere" counts are close to requirement counts.]

- Early-career-titled examples: "Strong SQL and analytical skills, with the ability to pull your own data, reconcile discrepancies, and translate findings into action" (Perplexity, Revenue Operations Analyst, 2026-08-06) [Verified: https://jobs.ashbyhq.com/perplexity/03f8f956-1cb3-4945-81d1-73b7ff048d4e]; "Technical depth to read and write SQL, work with APIs, and build lightweight automations" (Basis, Revenue Operations Analyst) [Verified: URL in §3]; "Strong analytical and modeling skills - you're fluent in Excel/Sheets and can write SQL or are willing to learn." (Zip, GTM Strategy & Operations Manager, 2026-08-31) [Verified: https://jobs.ashbyhq.com/zip/6a29fd06-866c-4afe-a203-5a3fa452258e]; Indian example: "you read API docs fluently, write basic Python or JS scripts, and debug integrations without hand-holding." (Sarvam, GTM & Strategy, Model API, Bengaluru, 2026-08-20) [Verified: https://jobs.ashbyhq.com/sarvam/2fd59d81-b766-4f54-85b3-d0eae08dbfc0]
- Earlier scans agree: SQL in 18 and Python in 15 of 37 GTM postings; Revnu's LinkedIn set at Python 45%, SQL 35% (`gtm-engineer-requirements.md` §1.3).
- "Web scraping" or "scrape" is in 0 of 199 requirement sections; "SQLite" in 0. The Python tender scraper is better described by what postings do ask for: "Python", "APIs", "automation", "data pipelines" (Judgement).
- **Judgement:** dropping SQL removes a word that 42% of these requirement sections name, and the most common technical word after Salesforce. Dropping Python matters most for builder roles. Both still need a Bullet on the page that shows them (rule K1). If the reason for dropping them is that no Bullet shows them, the fix is to show them in a Bullet, or accept them as a gap; it is not a layout question.

---

## What this means for the Skills section

### Likely reasons behind the proposal, and what the evidence says

| Likely reason | Supported? | Source |
| --- | --- | --- |
| **Show which tool did which work** by putting abilities and their tools on one line | Yes. Postings write capability first with tools as examples; Resume Worded recommends grouping "according to their function"; Clay sorts the work by function. Keyword matching is unaffected either way. | §1, §2; rules T1 and K2 |
| **Stop two labels sharing a word.** The current "Sales & CRM tools" and "Data & AI tools" both end in "tools" | Yes, by the repo's own rule K3. The proposal keeps "tools" in one label only. | quality-bar.md K3 (Judgement that this is a reason) |
| **Save a line** on a one-page Resume (4 lines to 3) | Plausible, not tested. | Judgement; density rules in `resume-density-and-white-space.md` |
| **Foreground AI and agentic work** | Yes, the topic is asked for: AI terms are in 110 of 199 requirement sections and Claude is named in 15. But the proposed words miss: "multi-agent workflows" matches 0 requirement sections and "AI-augmented tooling" matches 0. | §3 |
| **Foreground the Microsoft stack** (SharePoint, Azure) | Not as keywords: SharePoint and Microsoft 365 in 0 of 236 postings, Azure in 1 requirement section. Possibly useful for Indian enterprise employers, which this research could not confirm. | §4 |
| **Add "Funnel analytics"** | "Funnel" is in 27 of 199 requirement sections. The honest phrase needs a Fact showing stage-conversion analysis (`resume-missing-keywords-functions.md` §6). | §2 scan; prior file |
| **Drop Programming (Python, SQL, Web scraping) and SQLite** | Not supported as a keyword choice. SQL and Python are in 49% of requirement sections. "Web scraping" and SQLite are in none, so those two cost little to drop. The real reason is unknown (deliberate, or no Bullet shows them, or an oversight). | §5 |

### Options

1. **Take the proposed layout, with posting words and the Programming items kept.** For example: "Data & AI: Python, SQL, Claude Code, agentic workflows, Azure, SharePoint, ElevenLabs" (only items a Bullet shows, per K1), with "multi-agent workflows" replaced by the posting phrase the Fact supports ("agentic workflows" or "AI agents"), and "AI-augmented tooling (Claude Code)" shortened to "Claude Code".
   - Cost: low. A re-wording, plus a check that a Bullet shows each item.
   - Gain: keeps the function grouping and the AI emphasis; keeps SQL and Python, the words half these postings ask for; uses the AI words postings actually use.
   - Gives up: the Data & AI line gets long and mixes languages with tools. "Data & AI" may need to become a broader label, or split, while still obeying K3.
2. **Take the proposal as written.**
   - Cost: none.
   - Gain: the shortest layout; function grouping; AI work up front.
   - Gives up: SQL and Python, which 49% of requirement sections name; two AI phrases that match no posting; space spent on SharePoint and Azure, which 0–1 postings ask for.
3. **Keep the current type split (one abilities line, then tool lines), fixing only the shared word "tools".**
   - Cost: low.
   - Gain: matches how career centres and O\*NET separate abilities from tools; keeps Python and SQL.
   - Gives up: the reader cannot see which tool did which work; it goes against rule K2, which the job seeker set on 2026-10-07.

**Judgement:** option 1 fits the evidence best. Its open question is not layout but Facts: whether a Bullet on the page shows SQL, Python, the agentic or multi-agent work, SharePoint and funnel analysis. Rule K1 and `verify` settle that per Resume.

## Unverified, collected

- **India.** Only 19 India-located postings were in the scan. The Indian sales-ops postings showing Power BI, Power Automate and MS Office were seen only in search summaries; the GEP and dealhub pages returned 404, and the WizCommerce "AI GTM Engineer" page returned 404. Naukri and LinkedIn were not searched.
- **Facts.** Whether the Portfolio holds Facts, and the Resume Bullets that show them, for SQL, Python, multi-agent or agentic workflows, SharePoint, Azure and funnel analysis. `portfolio/portfolio.db` was not queried.
- **Why the job seeker dropped Python, SQL, Web scraping and SQLite.** Not known; not assumed.
- **Other parsers.** Only Textkernel's documentation was read on skill typing. Greenhouse, Workday, Lever and Ashby were not found documenting any use of Skills-section grouping.
- **Outcome evidence.** No study compares function-grouped against type-grouped Skills sections on recruiter speed, interviews or keyword scores.
- **The tool-in-capability share** (about 4 in 5 of 402 bullets) comes from a crude word test with visible misclassifications. Treat it as "most", not as a measure.
- **Requirement-section detection.** 37 of 236 postings had no heading the scan could use and are left out of the requirement counts.
- **Sample bias.** Companies chosen by me; US tech and AI companies over-represented, which likely inflates the AI counts against the wider market.
- **Resume Worded** page date and update history are unclear; the author is Rohan Mahtani. The UConn supplement is from 2018.
- **"AI agents" and "agentic" in Indian postings**: 2 and 3 postings anywhere, in a set of 19; too small to say anything.

## Sources

Read 2026-10-07.

Career centres and taxonomies:
- University of Florida Career Connections Center, Technical Resume Guide (2025-09): https://cdn.uconnectlabs.com/wp-content/uploads/sites/244/2025/09/Technical-Resume-Guide.pdf.pdf (Verified, text extracted with `pdftotext`)
- UConn Center for Career Development, Skills Sections Supplement (updated 08/2018): https://cdn.uconnectlabs.com/wp-content/uploads/sites/7/2019/06/Skills-Sections-Supplement.pdf (Verified, text extracted with `pdftotext`)
- Baker College, Skill Headings and Statements for Your Functional Resume: https://services.baker.edu/TDClient/1973/Portal/KB/ArticleDet?ID=152914 (Verified)
- O\*NET OnLine, Search Marketing Strategists 13-1161.01: https://www.onetonline.org/link/details/13-1161.01 ; O\*NET Technology Skills file: https://www.onetcenter.org/dictionary/29.0/excel/technology_skills.html (Verified)
- Textkernel, Resume Parser API reference (v10): https://developer.textkernel.com/tx-platform/v10/resume-parser/api/ (Verified via the page's HTML; parser vendor)

Secondary:
- Resume Worded, How To Write a Resume Skills Section (Rohan Mahtani): https://resumeworded.com/skills-section-on-resume-key-advice (Verified; resume-review vendor)
- VisualCV, Rezi on grouping by domain (Search-only; resume-builder vendors)

Clay:
- Clay, GTM Engineering: What It Is and How to Hire in 2026 (Mishti Sharma and Varun Anand, 2026-04-21): https://www.clay.com/blog/gtm-engineering (Verified; vendor that coined the role)

Postings quoted (Verified via each ATS's public API; publish dates from the API):
- Basis, GTM Engineer (2026-09-03): https://jobs.ashbyhq.com/basis-ai/9a6ccd36-3fe4-4e49-b81e-a9f934d9ec01 ; Revenue Operations Analyst (2026-09-04): https://jobs.ashbyhq.com/basis-ai/9023c508-8681-4af5-96e4-491ce5ff3e00
- Baseten, GTM Systems Manager (2026-08-27): https://jobs.ashbyhq.com/baseten/7a999a4e-5e04-4432-a7fe-86ad1151e061
- Decagon, Marketing Operations Manager (2026-04-13): https://jobs.ashbyhq.com/decagon/c6e70f60-9ed5-416a-8b37-bff69de9db93 ; Revenue Operations Associate: https://jobs.ashbyhq.com/decagon/a37149ba-06c8-4b3a-8965-4c4eff89bee7 ; Business Systems Manager (2026-09-01): https://jobs.ashbyhq.com/decagon/40107edb-55f2-4153-914e-de78e092cd5f
- LangChain, Marketing Operations Systems (2026-07-15): https://jobs.ashbyhq.com/langchain/7441ccb7-bc77-4966-8d2f-e9ff487bc651
- Perplexity, Sales Systems Engineer, Enterprise Operations (2026-05-19): https://jobs.ashbyhq.com/perplexity/6eedd99c-ff6a-470b-a7cc-3303e1c0b7fc ; Revenue Operations Analyst (2026-08-06): https://jobs.ashbyhq.com/perplexity/03f8f956-1cb3-4945-81d1-73b7ff048d4e
- Okta, Sales Strategy & Operations Manager, ANZ (2026-04-28): https://www.okta.com/company/careers/opportunity/7860180?gh_jid=7860180
- Rubrik, Field Sales Operations Manager (2026-09-08): https://www.rubrik.com/company/careers/departments/job.8173615?gh_jid=8173615
- Mindtickle, Software Engineer, Business Systems, Pune (2026-09-09): https://jobs.lever.co/mindtickle/b6e024c2-42c2-463c-8bc8-ca0aa0826845
- Harvey, GTM Systems Administrator, EMEA (2026-09-15): https://jobs.ashbyhq.com/harvey/953b710f-3c48-4409-ad30-6416da8ed043
- Zip, GTM Engineer (2026-09-30): https://jobs.ashbyhq.com/zip/a87590f6-4226-4165-b2d0-15376b7d4ee3 ; GTM Strategy & Operations Manager, Pre-Sales (2026-08-31): https://jobs.ashbyhq.com/zip/6a29fd06-866c-4afe-a203-5a3fa452258e
- Attio, Forward Deployed GTM Engineer (2026-05-29): https://jobs.ashbyhq.com/attio/cef00929-63ab-4927-8a3c-1ea1d4224606
- Ashby, GTM Systems Analyst (2026-08-27): https://jobs.ashbyhq.com/ashby/c62ec47a-8de9-4781-b1f7-563a229c4e90
- Clay, GTM Engineer Manager – Seller Efficiency (2026-08-31): https://jobs.ashbyhq.com/claylabs/546b27c1-8808-4808-bd98-5c6cad88d88c
- Hex, Growth Marketing Manager – Paid Marketing (2026-10-06): https://jobs.ashbyhq.com/hex/98482446-835b-46ed-b2fc-00ad9ced8082
- Synthesia, Director, Sales Strategy and Operations (2026-08-24): https://jobs.ashbyhq.com/synthesia/11571432-672d-41d9-80ec-bfc7708ae96a
- Sarvam, Growth Marketing Intern, Bengaluru (2026-09-23): https://jobs.ashbyhq.com/sarvam/1eb3008a-2014-4a6c-8a35-cfa7caf8a60f ; GTM & Strategy, Model API, Bengaluru (2026-08-20): https://jobs.ashbyhq.com/sarvam/2fd59d81-b766-4f54-85b3-d0eae08dbfc0
- Samsara, AI Architect – GTM Systems (2026-08-03): https://www.samsara.com/company/careers/roles/8104166?gh_jid=8104166
- Gusto, GTM Insights & Operations (2026-09-09): https://job-boards.greenhouse.io/gusto/jobs/8167933
- Modal, Revenue Operations (2026-07-30): https://jobs.ashbyhq.com/modal/a5d0e0e2-8d15-491d-9169-64be23f62034
- Apollo.io, Senior Business Systems Analyst II (2026-08-04): https://job-boards.greenhouse.io/apolloio/jobs/6131043004
- Inventive AI, Sales Operations (Revenue Operations), India (closed; "6+ months ago"): https://careers.sierraventures.com/companies/inventive-ai-yc-s23/jobs/70837038-sales-operations-revenue-operations-full-time

Scan boards (2026-10-07). Ashby: airwallex, ashby, atlan, attio, baseten, basis-ai, claylabs, clickhouse, cognition, cohere, composio, cursor, decagon, deel, docker, elevenlabs, fireworks, harvey, hex, hightouch, langchain, linear, lovable, mercor, merge, mintlify, modal, n8n, nango, notion, openai, perplexity, posthog, pylon, ramp, replit, rogo, runway, sanity, sarvam, sierra, smallest, spotdraft, supabase, synthesia, unify, vanta, vercel, workos, writer, zip. Greenhouse: 6sense, affirm, airtable, anthropic, apolloio, asana, braze, brex, calendly, celonis, chime, cloudflare, coursera, databricks, datadog, discord, dropbox, druva, elastic, faire, figma, gongio, groww, gusto, intercom, klaviyo, lattice, mixpanel, mongodb, okta, pagerduty, roblox, rubrik, samsara, smartsheet, stripe, toast, twilio, verkada, webflow, zoominfo. Lever: cred, fampay, hevodata, meesho, mindtickle, paytm, plivo, tryjeeves, zeta. Other boards tried returned nothing.

Search-only or not reachable:
- GEP, Sales Operations & Data Analytics – Sr. Associate (404): https://jobsindia-apac-gep.icims.com/jobs/34581/sales-operations-%26-data-analytics--sr.-associate/job
- DealHub RevPath, Junior Sales Operations Analyst (404): https://revpath.dealhub.io/jobs/270111330-junior-sales-operations-analyst
- WizCommerce, AI GTM Engineer (404): https://careers.kula.ai/wizcommerce/jobs/52479
- Clay Community, Heavn Media GTM Engineer, India (page returned no posting text): https://community.clay.com/x/full-time-jobs/vbqje1o8mqtn/hiring-full-time-gtm-engineer-at-heavn-media-remot
