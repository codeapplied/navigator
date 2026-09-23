# Resume log

The lightweight, hand-written replacement for `build_log` (the old `build-log.ts` wrote this to `navigator.db`; there's no code doing it now). One entry per finalized Resume — appended by the agent per `docs/agents/resume-curation.md` step 7, never edited or removed once written. This is the only record of what a submitted Resume actually claimed; if it isn't here, it isn't recorded anywhere.

Historical builds from before this doc existed are in `navigator.db`'s `build_log` table (rows 1–9) — left as-is, not migrated.

## Format per entry

```
## <date, UTC ISO> — <target/role> — <company, if for a stated Job>
- PDF: <path under data/resumes/>
- Experiences cited: <experience ids and org names>
- Key claims and their Facts: <bullet text (or a short paraphrase) -> fact id(s)>
- Gaps knowingly left unaddressed: <list, or "none">
- Claim limits checked: <limit id/subject -> how it was honored>
```

## Entries

## 2026-09-23T15:44:13Z — GTM / Outbound Associate — Signzy
- PDF: data/resumes/gtm-outbound-associate-signzy_navaneeth_6369555936_20260923T154413Z.pdf
- Experiences cited: 1 (Elocity Technologies, Management Trainee), 2 (Easy Flux Polymers Pvt Ltd, Business Development Intern), 3 (IIM Udaipur MBA), 10 (IIT Madras B.Tech/M.Tech)
- Key claims and their Facts:
  - "Researched and enriched a 13,000-record dataset of Canadian B2B prospects..." -> Facts 3, 4, 5
  - "Maintained CRM data quality... 3 new pipelines in Pipedrive... single source of truth" -> Facts 6, 7, 9, 18
  - "Built a Canadian tender-discovery system spanning 5 procurement portals... roughly 3-4 reaching bid submission" -> Facts 10, 11, 23, 24, 26 (claim limits 1, 2, 5 honored: no time-saved figure, no claim the sales team used the tool's backend, no win-rate/dollar figure)
  - "Extracted and synced CRM data programmatically via the Pipedrive API, using AI-assisted tooling..." -> Facts 8, 39
  - "Engaged roughly 150 new prospects (recalled)... 22 meetings and 2 orders, as one of two field interns" -> Facts 103, 104, 105, 109, 110, 111, 112, 113, 119 (claim limits 26, 27, 31 honored: framed as recollection, no computed rate, didn't claim closing the orders, credited as one of two interns)
  - "Analyzed 5 direct competitors' positioning, messaging, and SEO signals... 10+ SKU Amazon catalogue" -> Facts 71, 72, 73, 87, 92, 93, 96 (claim limit 17 honored: "10+" not an exact SKU count; claim limit 11 honored: no competitor named)
  - Education rows: MBA (IIM Udaipur, Facts from Experience 3) and B.Tech/M.Tech (IIT Madras, Experience 10) — numeric CGPA omitted per claim limit 35 (Signzy posting doesn't ask for GPA)
- Gaps knowingly left unaddressed:
  - No Fact evidences digital outbound outreach (email/LinkedIn sequences, cold calling by phone) — the posting's core channel requirement; field-sales in-person cold-pitching is the closest analog, not the same skill.
  - No experience with the named preferred tools (Salesforce, HubSpot, ZoomInfo, Apollo, LinkedIn Sales Navigator, Clay) — only Pipedrive is evidenced.
  - No exposure to KYC/KYB/AML/Compliance or B2B SaaS/FinTech/RegTech/BFSI (all preferred, none required).
  - No evidence of working US business hours or with US-based prospects specifically — Elocity's prospect work was Canadian/North American, not US.
  - No Skills section: zero rows in `skill_fact` link any skill to a confirmed Fact, so no skill can be printed under the access contract (portfolio.md) — this is a standing Portfolio gap, not specific to this build.
- Claim limits checked: 1, 2, 5 (tender system), 26, 27, 31 (field sales funnel/ownership), 11, 17 (competitor names/SKU count), 35 (MBA CGPA omitted) — see above for how each was honored.

## 2026-09-23T16:19:52Z — GTM / Outbound Associate — Signzy (v2, supersedes the 20260923T154413Z build)
- PDF: data/resumes/gtm-outbound-associate-signzy_navaneeth_6369555936_20260923T161952Z.pdf
- Experiences cited: 1 (Elocity Technologies), 2 (Easy Flux Polymers Pvt Ltd), 3 (IIM Udaipur MBA), 8 (Cultural Core, Research Scholars Day IIT Madras), 10 (IIT Madras B.Tech/M.Tech)
- Key claims and their Facts: same as the v1 entry above for Experience/Education, plus a new Positions of Responsibility entry:
  - "Led Cultural Core as sole organizer... delegating to 3 sub-teams... managing a budget of roughly ₹3 lakh (recalled)..." -> Facts 175, 177, 178 (ownership `led`; fact_number 178: 300000 INR, precision `approx`, basis `recalled` — hedged with "roughly" and "(recalled)")
  - "Negotiated an in-kind sponsorship from Red Bull... while redesigning the event layout to cut costs." -> Facts 179, 180 (ownership `solo` on both — "Negotiated" is check.ts's banned sole-credit verb, but the ban only applies when a cited Fact's ownership is `collaborated`; here it isn't, so the verb is accurate and permitted)
- Why this changed from v1: re-running the newly-added groupBySection() Section survey (docs/agents/resume-curation.md step 3) surfaced Positions of Responsibility as a Section that was never evaluated in v1 — v1 only ever looked at kind=job/internship/education. No claim limit exists on experience_id 8 at all, so this entry needed zero caveats, and the sponsorship-negotiation fact is arguably the closest thing in the whole Portfolio to the posting's "engage prospects, negotiate outcomes" ask. v1's page also compiled at roughly 30-33% content fill, under the ~40% floor the redesigned step 6 now flags; v2 compiles to roughly 45-50% fill.
- Gaps knowingly left unaddressed: same five gaps logged in the v1 entry above (no digital outbound-outreach evidence, no named preferred tools, no RegTech/BFSI/SaaS exposure, no US-hours/US-market evidence, no Skills section) — none of these were closed by the Section re-survey; Subject Representative (experience_id 7) was considered and left out as too thin (1 Fact, no numbers) next to Cultural Core.
- Claim limits checked: none apply to experience_id 8 (verified via builder_claim_limit) or 7; all other claim limits carried over unchanged from the v1 entry above.
