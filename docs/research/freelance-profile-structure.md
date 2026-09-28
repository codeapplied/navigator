# How to structure a freelance marketplace profile to win Gigs

Research for the freelance track: how a new freelancer's platform profile should be built so it wins Gigs and shows work with confidence. Upwork first; Fiverr, Contra, Toptal and LinkedIn Services in brief. Retrieved 2026-09-28.

**Question.** How should a freelance marketplace profile be structured to win more Gigs and show work professionally and confidently, for a freelancer who is new on Upwork (zero reviews, zero contracts, no Job Success Score), based in Chennai, offering CRM automation (Pipedrive), data enrichment (Clay, Hunter, waterfall enrichment), CRM dedup and hygiene, tender tracking and Python scripting built with Claude Code? What does Upwork itself say about each profile section, what is documented elsewhere, and what should Navigator record about a platform profile over time?

**Terms.** Upwork's "job" is a Gig here, its "proposal" a Proposal, its "cover letter" a Proposal letter, its "contract" an Engagement (see `CONTEXT.md`).

**Confidence tags.**

- **Verified**: I read the page's own text this session. Upwork's help centre blocks plain fetching, so I read its articles through its public Zendesk API in a browser. Each help article's date is its `edited_at` (last content edit); `updated_at` changes almost daily and is not used.
- **Archived**: upwork.com pages are behind Cloudflare, so I read the Wayback Machine copy; the snapshot date is given. The live page may have changed since.
- **Search-only**: seen only in a search-result summary; the page was not read.
- **Secondary**: a blog, vendor or community member, not Upwork.
- **Inference**: my reasoning, not a sourced claim.
- **Possibly stale**: the source is older than 2024.

## Recommendation up front

1. **Specialized profiles no longer exist** (removed 28 May 2026). One main profile now reorders its own work history, portfolio and skills to match each client's search or job post `[HC-SP]`. Build one profile that covers all the services, and let the portfolio and skills carry the range. Several Upwork articles from 2024 to January 2026 still tell you to make specialized profiles; ignore that advice `[UR-PORTFOLIO]` `[UR-RT]` `[UR-BEGIN]`.
2. **The first ~250 characters of the overview are what search shows** `[HC-ESS]`. The title and that opening also feed the Claude and ChatGPT integrations, which show a client only your name, title, key skills, rate, a short overview and work-history highlights `[HC-CLAUDE]` `[HC-CHATGPT]`. Write both for a client scanning a list: the problem you solve, for whom, with which tools.
3. **Portfolio is the main proof while there are no reviews.** Upwork: talent with a published portfolio are "hired 9x more often"; new freelancers without samples "may seem like riskier options"; personal, sample and mock-up projects are allowed `[UR-PORTFOLIO]` `[HC-SP]`. Turn the three GitHub rebuilds into portfolio items that say plainly they are rebuilt or sample projects, since "other people's work" and false or misleading claims break Upwork's Terms of Service `[HC-ESS]`.
4. **Get to 100% complete.** A 100% profile is required for Rising Talent and Top Rated `[HC-100]`, and Upwork says complete profiles rank higher and are "4.5 times more likely to get hired" `[HC-BUILD100]` `[HC-INTRO]`. The scoring table shows how this freelancer can get there without a video (section 10).
5. **Rate: $20/hr sits in the low-to-middle part of Upwork's published bands** for CRM consultants ($16 to $35) and at the floor of the Python developer and data analyst bands `[UR-RATES]`. Upwork warns that a rate set "too low just to stay competitive" can read as low quality `[HC-RATE]`. The choice is the user's; section 3 lays out the options.
6. **Keep the profile public and active.** A new freelancer who sends no Proposal in the first 90 days, or earns nothing within 90 days of the first Proposal, is switched to private and drops out of search `[HC-PRIVATE]`. Only public profiles appear in the Claude and ChatGPT integrations `[HC-CLAUDE]` `[HC-CHATGPT]`.
7. **Paid visibility is optional and costs Connects** ($0.15 each `[HC-CONNECTS]`): the Availability Badge ("Available now") raises invites but not search rank `[HC-AVAIL]` `[HC-AVAIL-RANK]`; Boosted Profile is pay-per-click placement `[HC-BOOST]`. Decide on these after the free sections are complete.
8. **Project Catalog: worth one early submission, not a priority.** Review takes "a few weeks" for freelancers without a badge `[HC-PC-REVIEW]`, so submitting one fixed-scope project early starts that clock (Inference). Consultations need a talent badge first `[HC-CONSULT]`.

---

## 1. Title

**Upwork says.**

- "The title of your profile is your first impression to potential clients. It spotlights your top skills and area of expertise." Tips: "Be descriptive about the services you offer", "Highlight your primary talents instead of trying to include every skill you have", "Make it an eye-catching title, short and visually appealing." `[HC-ESS]` (Verified)
- "Use a specific and searchable title. Choose a title that describes your niche and makes it easy for clients to find you." `[HC-EXAMPLES]` (Verified)
- Search is "keyword-driven"; matching considers "keywords, skills, location, work history" `[HC-INTRO]` (Verified). Upwork's own help does not say how much weight the title carries.
- **Character limit: not stated anywhere in Upwork's help centre that I could find.** I searched the help centre API for "title character" and read every profile article; none gives a number.

**Documented elsewhere.**

- SnipeWork (vendor blog) gives **both** 70 characters (title-limit page, search-only) and 50 characters (its 8 March 2026 limits page, which says it was "verified against the live Upwork interface as of March 2026") `[SW-TITLE]` `[SW-LIMITS]` (Secondary; contradicts itself).
- Inference: the user's current title, "CRM Automation & Data Enrichment Specialist (Python, Pipedrive)", is 63 characters. If it saved as written, the limit is at least 63 and the 50-character claim is wrong. **Unconfirmed**; the profile editor settles it.
- Upwork's resources blog (search-only summary) advises against "rockstar, ninja, or unicorn" and suggests under 10 words `[UR-EXAMPLES-SEARCH]` (Search-only; the page itself returned 403 even from the archive).

## 2. Overview

**Upwork says.**

- "Only the first 250 or so characters will appear in the freelancer search results list. And remember, never include your contact information in your profile." `[HC-ESS]` (Verified)
- "Write a clear and client-focused profile overview. Use your overview to tell your story and highlight your skills and services in a way that speaks directly to client needs and shows how you can add value" `[HC-EXAMPLES]` (Verified). "Make your profile about your clients. How can you help them?" and "Be concise and straightforward in your language" `[HC-EXAMPLES]`.
- "Focus on your value proposition... Use relevant keywords throughout your profile that clients might search for... professional but enthusiastic tone... Proofread carefully" `[HC-BUILD100]` (Verified).
- The overview is one of the four required items `[HC-100]` (Verified).
- An Upwork transcript on the profile page: "Highlight what makes you unique and what value you will bring to the client on your profile" `[HC-BUILD100]`.
- If you use generative AI on client work, Upwork recommends telling clients "upfront" and checking they have not prohibited it `[HC-UMA]` (Verified). Relevant because the work is built with Claude Code.
- **Character limit: not stated in the help centre.** How much shows on the profile page before "more": not stated.

**Documented elsewhere.**

- 5,000 characters total, with 200 to 250 visible before "more" `[SW-LIMITS]` `[SW-OVERVIEW-SEARCH]` (Secondary). A search summary also claims 80 characters in search and 550 on the profile page; I could not trace that to any page I read (**unconfirmed**).
- Structure advice in search summaries of Upwork's blog: speak to the client's pain points, then the types of clients, how you work, what the services include, and past results `[UR-EXAMPLES-SEARCH]` (Search-only).

**Structure that fits these sources** (Inference, built from the Upwork lines above): opening ~250 characters = outcome for the client + niche + main tools; then the services as a short list; then proof (portfolio items, repositories); then background; then how you work (including AI use); then a close that invites a message on Upwork.

## 3. Hourly rate

**Upwork says.**

- "Your hourly rate is a starting point — not a fixed rule. It gives clients a general sense of your pricing and helps them filter search results... You can update it anytime, and it won't affect your current contracts or proposals. Some freelancers adjust their rate per proposal" `[HC-ESS]` (Verified).
- Set it by experience, skill demand, industry rates, location and cost of living; research freelancers with similar skills "in your location", and look at their work history "to see how much they have been charging on their contracts, as that may differ" `[HC-RATE]` (Verified, edited 2025-06-15).
- "Keep in mind that setting an advertised rate too low just to stay competitive might have a negative impact if clients perceive your work as low quality." `[HC-RATE]` (Verified)
- Freelancer Plus shows competitors' bids on a job `[HC-PROPOSAL]` `[HC-INSIGHTS]` (Verified).
- Minimum on any contract: $3.00/hr hourly, $5.00 fixed-price `[HC-MIN]` (Verified).
- Upwork's help does not tell new freelancers to start low. I found no Upwork statement either way.

**Upwork's published rate bands** (Upwork's own pages, "typical hourly rate ranges of certain historical contracts worldwide" `[UR-COST-CRM]`):

| Skill label (Upwork's wording) | Range | Source |
|---|---|---|
| CRM Consultants | $16 to $35/hr | `[UR-RATES]` (Archived; published 2025-06-20) |
| CRM Developers | $16 to $35/hr | `[UR-COST-CRM]` (Archived 2025-04-18) |
| Lead Generation Specialist / Experts | $13 to $45/hr | `[UR-RATES]` `[UR-COST-LEAD]` (Archived 2026-04-20) |
| HubSpot Specialist / Experts | $15 to $40/hr | `[UR-RATES]` `[UR-COST-HUBSPOT]` |
| Python Developers | $20 to $40/hr | `[UR-RATES]` `[UR-COST-PY]` |
| Data Analysts | $20 to $50/hr | `[UR-RATES]` `[UR-COST-DA]` (Archived 2025-11-23) |
| Web Scrapers | $20 to $40/hr | `[UR-RATES]` `[UR-COST-SCRAPER]` (Archived 2026-03-07) |
| Data Miners | $12 to $30/hr | `[UR-RATES]` |
| Data Entry Specialists | $10 to $20/hr | `[UR-RATES]` `[UR-COST-DATAENTRY]` (Archived 2026-02-26) |
| Marketing Automation Consultants | $40 to $90/hr | `[UR-RATES]` |
| Sales Operations Specialists | $40 to $70/hr | `[UR-RATES]` |

- No Upwork page for Pipedrive, Clay or data-enrichment rates: `hire/pipedrive-freelancers/cost/` has never been archived (404) and the live page is behind Cloudflare. **Unconfirmed.**
- The bands are worldwide and not split by experience or country on these pages.
- Inference: the same work sits in bands from $10 (data entry) to $90 (marketing automation) depending on how it is labelled. The title, categories and skills decide which band clients compare you to.

**Options for the user to decide** (Inference; not a recommendation of one number):

| Option | What it gains | What it gives up | Reversible? |
|---|---|---|---|
| Keep $20 | At or below most bands; easier first hire on price | Upwork's own warning about low rates signalling low quality; sits in the data-entry band's top | Yes, any time `[HC-ESS]` |
| Mid-band, around $25 to $30 | Matches the CRM and Python medians' middle | Fewer price-led invites | Yes |
| Profile rate higher, discount per Proposal | Anchors the profile; bid what each Gig warrants | Must justify per Proposal | Yes; per-Proposal rates are allowed `[HC-ESS]` |

## 4. Skills

**Upwork says.**

- **Maximum: the help centre gives two numbers.** "You can add up to 15 skills" `[HC-ESS]` (edited 2026-07-21) and `[HC-CAT]`; "You can add up to 20 skills to your profile" `[HC-SKILLS]` (edited 2026-07-06). **Unconfirmed which is current**; the editor settles it.
- Order matters: "choose their order by moving the tags in the editor window. How you arrange them here is how they will appear in your profile." `[HC-ESS]` (Verified)
- Skills come from Upwork's list; "try some synonyms" or be "a little less specific" if a skill is missing `[HC-ESS]` `[HC-SKILLS]`. Whether "Pipedrive", "Clay", "Hunter.io" or "Data Enrichment" exist as tags: **unconfirmed** (needs the editor).
- "Skills help match you with the right jobs and improve search visibility." `[HC-SKILLS]` (Verified)
- "Your selected categories and skills guide how clients discover your profile, and Upwork's search algorithm relies on them to match you with relevant jobs. Picking the right categories means you're more likely to get invited to jobs that align with your strengths." `[HC-CAT]` (Verified)
- Categories are separate from skills. "Choose up to 10 categories" `[HC-CAT]` (edited 2025-11-12); the essentials article says "up to four categories when you first create your freelancer account" `[HC-ESS]`. Both may be true (four at sign-up, ten later); **unconfirmed**.
- After Specialized Profiles, the skills that best match a client's search or job post "are highlighted and appear first" `[HC-SP]` (Verified).
- The Claude integration picks freelancers by "relevant skills, a Job Success Score of 90% or higher, and good client feedback" `[HC-CLAUDE]` (Verified).

## 5. Portfolio items

**Upwork says.**

- Fields: "Title (up to 70 characters)", "Role (up to 100 characters)", "Project description (up to 600 characters)", "Skills & deliverables (up to five skill tags)", optional "Related Upwork jobs"; content can be images, video, audio, documents, links `[HC-ENH]` (Verified, edited 2026-09-17).
- Upwork's January 2026 portfolio guide gives different numbers: title "40 characters", description "under 300 characters", per-image caption 300 characters `[UR-PORTFOLIO]` (Archived). The help article is newer; treat 70/100/600 as current and the guide as possibly out of date.
- Count: "You can include up to 1,000 portfolios." `[HC-PF-COUNT]` (Verified)
- Media limits: images .jpg/.jpeg/.gif/.png, recommended 1000x750, min 400x300, max 4000x4000; YouTube or Vimeo links (public, monetization off); uploaded video max 100 MB, two per project; PDF max 25 MB; mp3 max 10 MB `[HC-PF-PUBLISH]` (Verified). Some hosting domains, "including certain .app domains", may not work as links `[HC-ENH]`.
- Drafts are not visible to clients `[HC-ENH]`.
- Best practice: "Be selective", "Highlight skills & technologies used", "Keep your portfolio updated", no contact details in files or linked sites `[HC-ENH]` (Verified).
- What makes them work (Upwork blog): "Talent who've published a portfolio are hired 9x more often"; "Until you've built up positive feedback... clients often rely heavily on your portfolio"; for technical skills, "explain your processes and the tools you use and quantify your past successes"; "Advertise your best work, whether that's an impressive GitHub repository"; use the STAR method (Situation, Task, Action, Result) in descriptions; "Focus on results"; "Lead with visuals" `[UR-PORTFOLIO]` (Archived; published 2026-01-14).
- Items can be privately published and shared only by link in Messages or a Proposal `[UR-PORTFOLIO]` (Archived; not confirmed in the help centre).

**Rules on showing client or employer work.**

- "Other people's work. Your portfolio should be yours and yours alone—taking credit for work by others violates our TOS." Deliberately false or misleading information is against the Terms of Service `[HC-ESS]` (Verified).
- Personal or sample projects are allowed: "you can add personal or sample projects to your portfolio to showcase experience in the work you want to do" `[HC-SP]` (Verified). Mock-ups for fictional clients are allowed `[UR-PORTFOLIO]`.
- Linking a past Upwork contract notifies the client, who has three days to object before the item publishes `[HC-ENH]` (Verified). This covers Upwork clients only.
- Upwork restricts "the accuracy of a freelancer's professional background (including job positions, degrees, licenses, certifications, and badges)"; repeated complaints can restrict or block an account `[HC-QUALITY]` (Verified).
- Project Catalog review checks that gallery content is "an accurate reflection of you" and free of "competitor logos" `[HC-PC-REVIEW]` (Verified).
- **No Upwork rule on former-employer work** (off-Upwork employment) was found beyond the above. What a former employer's contract allows is covered in `docs/research/resume-employer-content-and-names.md`; the same open questions apply here.

## 6. Specialized profiles

**Upwork says.**

- "As of May 28, 2026, Specialized Profiles are no longer available on Upwork." `[HC-SP]` (Verified, edited 2026-09-04)
- Reason: clients "prefer to understand your full range of skills and experience in one place, leading to improved hire rates when proposals are submitted with your main profile."
- Now: "When clients view your work history and skills sections, the most relevant experience is highlighted and appears first based on their search query." The same applies to Proposals: matching work history, reviews, portfolio items and skills "are highlighted and appear first".
- The change "does not affect your search rankings".
- Title, overview and skills from old Specialized Profiles were not carried over.
- Advice for new freelancers in the same article: complete the profile, make title, description and skills reflect current expertise, refresh the portfolio, add or update a video intro, and "add personal or sample projects".

**Does this help a new freelancer?** Moot: the feature is gone. Upwork's blog pages from 2024 to January 2026 still describe two or up to five specialized profiles `[UR-PORTFOLIO]` `[UR-RT]` `[UR-BEGIN]` `[SW-LIMITS]`; that advice is stale.

## 7. Project Catalog

**Upwork says.**

- What it is: "Project Catalog is where you let clients come to you." A project is a listing with title, text, images, video and PDF samples, optional tiers and add-ons; clients buy it directly without a job post `[HC-PC-START]` `[HC-PC-WHAT]` (Verified). "More than 290,000 projects" `[HC-PC-WHAT]`.
- Limits: up to 20 live projects plus 20 in review; up to three tiers (Starter, Standard, Advanced); prices $5 to $500,000; up to five search tags; title advice "Say what you offer in just a few words... Do not repeat 'You will get'" `[HC-PC-CREATE]` (Verified).
- Review: every project is reviewed; "Top Rated, Top Rated Plus, and Expert-Vetted freelancers typically have projects reviewed within two business days... For others, the process may take a few weeks" `[HC-PC-REVIEW]` (Verified). "One of the biggest reasons we can't approve a project is because of issues with the project's gallery content" `[HC-PC-CREATE]` `[HC-PC-BEST]`.
- Upwork's advice on what to offer: choose "skills or services... easily packaged as a fixed-price job with set deliverables" that you can "market with samples" `[HC-PC-CREATE]` (Verified).
- Published projects display on the profile `[HC-PC-START]`.
- Consultations (a paid-call form of listing) require a Rising Talent, Top Rated, Top Rated Plus or Expert-Vetted badge `[HC-CONSULT]` (Verified).

**Should a new freelancer use it?** Upwork does not say. Inference: CRM dedup, a one-off enrichment run or a Pipedrive automation fit its "fixed-price job with set deliverables" test; the multi-week review for unbadged freelancers argues for submitting one early; it needs a clean gallery built from the freelancer's own sample work.

## 8. Video introduction

**Upwork says.**

- How: add a YouTube link; monetization off; follow the Terms of Service `[HC-ENH]` (Verified).
- It counts 10% toward completeness `[HC-100]` (Verified).
- After removing Specialized Profiles, Upwork advises "add/update your video intro. ... Use a video to help clients get to know you" `[HC-SP]` (Verified).
- Upwork's blog: "Adding a video to your profile is optional... If your video is off-topic or unprofessional, the video could hurt rather than help"; aim for 30 to 60 seconds; structure intro, objective, career highlights, call to action `[UR-VIDEO]` (Archived; published 2024-07-03).
- Boosted Profile videos (a separate, paid, test feature): up to 60 seconds, "Really you — not AI-generated content", in English `[HC-BOOST]` (Verified).
- The help article "Creating a profile introduction video" is an image with no readable text `[HC-VIDEO-PAGE]`.
- **Upwork gives no figure for how much a video helps.** A "30% more views" figure attributed to Upwork appears only in secondary pages `[SEARCH-VIDEO]` (Search-only; unconfirmed).

## 9. Employment history, education, certifications, languages, other experiences

**Upwork says.**

- **Employment history**: at least one entry is required `[HC-100]`. "Feel free to include student jobs, internships, and volunteer experience"; "you only need to list the history relating to the types of projects you seek"; if a past job "helped you acquire skills that relate to your current work, be sure to highlight that" `[HC-ESS]` (Verified). "Don't list every job you've ever had... Quantify your achievements... Action verbs" `[HC-BUILD100]`. Up to 100 entries `[HC-ESS]`.
- **Education**: 10% each, max 20% of completeness `[HC-100]`; can include coursework, awards and class rank `[HC-ESS]` (Verified).
- **Certifications**: 5% each, max 10% `[HC-100]`; Credly import supported; verified certifications show the official logo `[HC-BUILD100]` (Verified).
- **Languages**: set English proficiency honestly; "Overstating any skills may make it difficult to satisfy your clients". English can be verified by an approved test (IELTS, Cambridge, Duolingo) or by ratings from the first three distinct clients `[HC-ESS]` `[HC-ENH]` (Verified). Uma video interviews must be in English `[HC-VIDINT]`.
- **Other experiences**: "anything that doesn't easily fit into the other sections... personal interests, research projects, informal education"; 5% of completeness; listed alphabetically `[HC-ENH]` `[HC-100]` (Verified).
- **Experience level** (Entry, Intermediate, Expert): "Be truthful in selecting your experience level" `[HC-ESS]` (Verified).
- **Linked accounts**: 10% of completeness; used to "show you the right jobs" `[HC-100]` `[HC-ENH]`. Which accounts can be linked (for example GitHub): **unconfirmed**.

**Which matter most** (Inference from the scoring and matching lines above): employment history is required and is the place to show the sales and business-development roles as relevant background; education carries 20% and the two IIT/IIM entries fill it; certifications only if real ones exist.

## 10. Profile completeness and approval

**Upwork says.**

- Required (together 50%): profile photo, overview, at least one employment history item, at least one skill `[HC-100]` (Verified, edited 2025-10-17).
- Optional (the other 50%, any combination): portfolio item 5% each (max 20%); extra employment items 10% each (max 20%); extra skills 10%; education 10% each (max 20%); video 10%; a linked account 10%; certification 5% each (max 10%); an other-experience item 5% `[HC-100]`.
- The completion percentage shows on the Find Work page `[HC-100]`.
- Photo: must be "an actual picture of you"; no sunglasses, logos, group or digitally altered pictures `[HC-ESS]` (Verified).
- "You can't apply for your first job on Upwork until your profile is at least 50% complete" `[UR-BEGIN]` (Archived; published 2025-10-14).
- Approval exists: "Once your profile is approved, you can search for projects" `[HC-SIGNUP]` (Verified, edited 2026-06-14).
- Rules that apply to every profile: real name and photo, one freelancer profile per person, "complete and contain real information, not gibberish or unfinished content", correct category `[HC-STARTER]` (Verified). No contact details `[HC-ESS]`.
- **Rejection reasons: no current help article.** The article the community used to point to ("Why was my Upwork registration not accepted", ID 214180797) now returns 404. A 2017 community thread quotes the rejection message "our marketplace doesn't have opportunities for your area of expertise"; a staff moderator declined to discuss account status publicly `[UC-2017]` (Archived; possibly stale). Secondary pages repeat the "too many freelancers with your skills" reason (Search-only). **Current rejection reasons: unconfirmed.** Whether this user's profile is already approved: **unconfirmed** (needs the account).

**Worked score for this freelancer** (Inference, using `[HC-100]`; nothing here claims work not already described): required 50% + four portfolio items 20% (three today = 15%) + one extra employment entry 10% + extra skills 10% + two education entries 20% = 110%, which reaches 100% without a video, certification or linked account.

## 11. Search ranking, invitations, badges, JSS, Connects, availability

**Search and matching (Upwork says).**

- Matching "relies heavily on users' information"; Upwork's "knowledge graph... analyzes skills, categories, and services"; matching factors named: "keywords, skills, location, work history, and potential client budget (although not confirmed)" `[HC-INTRO]` (Verified, edited 2025-06-15).
- "A complete profile increases your ranking in Upwork search results" `[HC-BUILD100]` (Verified).
- "Upwork scans talent profiles and proposals and compares them to the job description to see who is the best fit. Talent who are closer matches show up first to clients" `[UR-RT]` (Archived; published 2024-07-25).
- Clients filter talent by hourly rate, skills, feedback, availability, languages, location and time zone `[HC-SEARCH]` (Verified).
- Paid placement: Boosted Profile is a pay-per-click auction "based on bid price and relevance"; requires a public profile with the required items `[HC-BOOST]` `[HC-BOOST-ELIG]` (Verified).
- AI search: Uma, Upwork's AI, is being tested in client search with "AI insights" summarising why a freelancer matches, "based on their description, skills, work history and client feedback" `[HC-UMA-SEARCH]` (Verified; test with a limited group).
- Visibility: new freelancers go private after 90 days without a Proposal or without earnings after the first Proposal; Freelancer Plus prevents this `[HC-PRIVATE]` (Verified).

**Invitations (Upwork says).**

- Responding to an invitation costs no Connects; declining "does not impact your chances of receiving future invitations" `[HC-INVITE]` (Verified).
- Uma Recruiter (beta) invites freelancers it identifies "based on your skills"; such an invite "doesn't necessarily mean the client personally reviewed your profile" `[HC-UMA-REC]` (Verified, created 2026-09-11).
- "Update your profile to 'available' when you are, so that you receive invites" `[HC-EXAMPLES]` (Verified).
- Reply within 2 hours where possible, within 24 at most `[HC-RESPONSIVE]` (Verified).

**Availability Badge ("Available now").**

- A purple "Available now" (or "Open for work") badge on profile, search and recommendations; clients can filter for it; costs Connects weekly at a market price, capped by a maximum you set `[HC-AVAIL]` (Verified, edited 2026-08-28).
- It "can increase job invites by up to 70%" `[HC-AVAIL]`; a video transcript elsewhere says "50% more" invites `[HC-BUILD100]`. The two Upwork figures disagree.
- "The Availability Badge does not impact where you appear in search results" `[HC-AVAIL-RANK]` (Verified).
- Distinct from the availability setting (hours per week), which is free `[HC-AVAIL-DIFF]` (Verified).

**Rising Talent (Upwork says).**

- Current criteria: "Be invited by us OR Have an average star rating of 4.8 or above and earned at least $250 USD in the past 12 months"; plus 100% complete profile "with accurate skills and genuine work", a Proposal or work in the past 90 days, JSS 90%+ if one exists, no account holds, no negative feedback, "the identification verified badge", a valid withdrawal method `[HC-RT]` (Verified, edited 2025-11-13).
- Benefits: badge on profile, Proposals and catalog projects; one-time 30 Connects; can offer consultations `[HC-RT]`.
- The badges overview (edited 2026-08-19) lists the same checks but omits the "invited or 4.8 + $250" gate `[HC-BADGES]`; the 2024 blog lists older criteria `[UR-RT]`.
- Identity verification: can be bought early for 35 Connects, but "Your identity verification badge will only appear after you accept your first contract" `[HC-IDV]` (Verified). Inference: outside an Upwork invitation, Rising Talent is out of reach before the first Engagement.

**Job Success Score (Upwork says).**

- Appears "once you have two or more contract outcomes within 24 months and outcomes with two or more clients"; "calculated daily" `[HC-JSS-WHEN]` (Verified). (The 2024 blog says every two weeks `[UR-RT]`; the help article is newer.)
- Factors: "client feedback, contract-ending history, and long-term customer relationships"; 90%+ is typical of top freelancers `[HC-JSS]` (Verified).
- Top Rated needs JSS 90%+ for 13 of the last 16 weeks, first project over 90 days ago, among others `[HC-BADGES]`.

**Connects (Upwork says).**

- $0.15 each, sold in bundles; used for Proposals, boosts, the Availability Badge and the identity badge `[HC-CONNECTS]` (Verified, edited 2026-07-06).
- Connects per Proposal "varies per job and can change during the time the job is posted... project size, scope, and market demand" `[HC-CONNECTS]`. **No Upwork range published.** Secondary sources give conflicting typical figures (2 to 16) `[SEARCH-CONNECTS]` (Secondary; unconfirmed).
- Not refunded when the client rejects you, hires someone else, or the job expires `[HC-CONNECTS]`.
- Free sources: possible 50-Connect bonus for new users after a purchase or Plus subscription; onboarding tasks; possibly 10 free per month (offer-based); 30 per badge; activity rewards being tested `[HC-CONNECTS]`.
- Boosted Proposals: auction for the top four slots `[HC-BOOSTPROP]` (Verified).
- Freelancer Plus: 100 Connects a month, proposal insights, full Uma, custom profile URL, profile never auto-set private `[HC-PLUS]` (Verified; price shown only in the account).

## 12. A profile that wins with no reviews

**Upwork says.**

- Portfolio first: new freelancers without samples "may seem like riskier options"; build it "before you start submitting proposals" `[UR-PORTFOLIO]` (Archived).
- Add "personal or sample projects to your portfolio to showcase experience in the work you want to do" `[HC-SP]` (Verified).
- Use the Proposal's "Profile highlights" to attach portfolio items and certificates `[HC-PROPOSAL]` (Verified).
- Proposal letter: "Describe what you can do for the client, ask questions about the project, and suggest next steps" `[HC-PROPOSAL]` (Verified). Some Gigs replace the letter with a recorded Uma interview, 5 to 10 minutes, in English, no retakes `[HC-VIDINT]` (Verified).
- First Engagements: "Many freelancers choose to submit proposals for smaller projects in the beginning... Accept jobs in your niche that you know you can knock out of the park"; ask for testimonials from past employers or clients through LinkedIn `[UR-RT]` (Archived; published 2024-07-25).
- Before spending Connects: check the job fits, the client's history, and how many proposals and interviews are active `[HC-CONNECTS]` (Verified).
- Talent Accelerator (pilot, 2026): for freelancers "new to Upwork but not new to their field", by invitation only; a paid, Upwork-managed fixed-price job, no Connects; a five-star result earns six months of Freelancer Plus and 500 Connects `[HC-TA]` (Verified, created 2026-05-06). Cannot be applied for.
- "Only give or ask for feedback on real projects"; self-hiring to build feedback breaks the rules `[HC-STARTER]` (Verified).
- Respond fast, especially to invites `[HC-RESPONSIVE]`.

## 13. Changes in 2025 and 2026

All Verified from the help centre unless marked.

| When | Change | Source |
|---|---|---|
| 2025-05 | Recorded AI video interviews with Uma replace the Proposal letter on some Gigs | `[HC-VIDINT]` |
| 2025-10 | Uma in client talent search (test), with AI insights per freelancer | `[HC-UMA-SEARCH]` |
| 2025-10 | AI soft-skill tags from client reviews (test); cannot be edited or removed | `[HC-SOFT]` |
| 2026-01 | Upwork app in ChatGPT; only public profiles appear; filtered by JSS 90%+ | `[HC-CHATGPT]` |
| 2026-05 | Talent Accelerator pilot for new freelancers | `[HC-TA]` |
| 2026-05 | Upwork connector in Claude; up to 10 freelancers shown; public profiles only; boosting has no effect | `[HC-CLAUDE]` |
| 2026-05-28 | Specialized Profiles removed; main profile reorders itself per client | `[HC-SP]` |
| 2026-06 | "Work Now" / Upwork Now same-day hiring (test) | `[HC-NOW]` |
| 2026-09 | Uma Recruiter (beta) sends invitations on clients' behalf | `[HC-UMA-REC]` |
| Ongoing | AI data preference setting; AI draft proposals and "profile improvement suggestions" listed as current or expected benefits | `[HC-AIPREF]` |
| Ongoing | Boosted Profile video (test); Availability Badge label "Open for work" for some users | `[HC-BOOST]` `[HC-AVAIL]` |

Inference: two of these (Claude and ChatGPT) show a client only the title, key skills, rate, a short overview and work-history highlights, and both filter on JSS 90%+. Until the first Engagements build a JSS, a new freelancer is unlikely to appear there.

## 14. Other platforms, briefly

- **Fiverr.** Sells fixed "Gigs" (Fiverr's word for a listing, unlike this repo's Gig). Title starts "I will..."; description up to 1,200 characters; up to five search tags; up to three packages; up to 10 FAQs; new sellers may have 4 Gigs, Level 1 and 2 have 10, Top Rated 30; Fiverr recommends starting with one; a video of 75 seconds or less; images must be yours or licensed, and a portfolio sample may show a previous client's information "only when that client gave you explicit permission" `[FV-REQ]` `[FV-CREATE]` (Verified, edited 2026-08). Title limit of 80 characters: `[FV-TITLE-SEARCH]` (Search-only). Closest Upwork equivalent: Project Catalog.
- **Contra.** Says freelancers "Keep 100% of what you earn"; profile, payments and proposals free; Contra Pro $29/month adds portfolio customisation and analytics `[CONTRA]` (Verified, vendor page dated 2026-09-21). A secondary review says free-plan payments carry a tiered per-payment fee `[CONTRA-SEARCH]` (Search-only; conflicts with "100%"; unconfirmed).
- **Toptal.** Not a self-serve profile: a five-stage screening (language and personality, skill review, live screening, a 1 to 3 week test project, continued excellence), "typically fewer than 3% are accepted", 3 to 8 weeks `[TOPTAL]` (Verified, page undated). Not a fit for a freelancer with no track record (Inference).
- **LinkedIn Services.** A Service Page lists the services you provide with an optional About; media and the "Request services" button need Premium Business, Sales Navigator or Recruiter Lite `[LI-SP]` (Verified, "Last updated: 1 year ago"). Up to 10 services and a 500-character description: `[LI-SP-SEARCH]` (Search-only).

---

## Open uncertainties

- Upwork title and overview character limits: not in the help centre; secondary sources contradict themselves.
- Skills maximum (15 or 20) and categories maximum (4 or 10): Upwork's own articles disagree.
- Whether Pipedrive, Clay, Hunter.io or data-enrichment tags exist in Upwork's skill list.
- Current reasons Upwork rejects a profile; whether the user's profile is approved.
- Upwork rate data specific to Pipedrive, Clay or data enrichment.
- Connects per Proposal in practice.
- Video intro effect: no Upwork figure found.
- Which accounts can be linked for the 10% "linked account" credit.
- Private portfolio items (share by link only): described in the January 2026 blog, not confirmed in the help centre.
- Every upwork.com blog and rate page was read from a Wayback copy between March 2025 and April 2026; the live pages may differ.

## Recommended profile structure

A section-by-section blueprint for this freelancer. It describes what each section should do and where the proof comes from; it does not claim any result, client or figure that the Portfolio has not confirmed. Final wording goes through `/write`.

1. **Title.** One niche, the two or three tools clients search for, no filler words. Lead with the service, not a job label ("Specialist" adds characters, not keywords). Candidates, by length: "Pipedrive Automation & Clay Data Enrichment" (43), "Pipedrive Automation, CRM Cleanup & Clay Enrichment" (51), "Pipedrive CRM Automation & Data Enrichment (Clay, Python)" (57). Check the real limit in the editor first. Basis: sections 1 and 4.
2. **Overview, first ~250 characters.** Who you help (B2B sales teams on Pipedrive), the problem (messy, duplicate or thin CRM data; manual pipeline steps), what you deliver (clean, enriched, automated pipeline), the main tools. No greeting, no "I am a...". Basis: section 2.
3. **Overview, the rest.** (a) Services as a short list: Pipedrive automation; enrichment (Clay, Hunter, waterfall); dedup and hygiene; tender tracking; Python scripts. (b) Proof: point to the portfolio items by name. (c) Background in two or three lines: IIT Madras dual degree, IIM Udaipur MBA, the sales and marketing trainee role at a B2B EV-charger company and the business-development internship, as the reason you understand sales pipelines. (d) How you work, including a plain line that you build with AI tooling (Claude Code) and review the output, per Upwork's advice to disclose AI use. (e) Close: invite a message on Upwork. No contact details. Basis: sections 2, 9 and `[HC-UMA]`.
4. **Hourly rate.** User's choice from section 3's options. Record the choice and the date.
5. **Categories.** Choose where CRM, sales operations and data work are listed, not data entry, since the category sets which rate band and which clients see you. Basis: sections 3 and 4.
6. **Skills.** Fill to the maximum the editor allows, most important first (Pipedrive, CRM automation, data enrichment, Clay, lead data cleanup/deduplication, Python, then supporting tags), using Upwork's own tag names. Basis: section 4.
7. **Portfolio.** Four items (fills the 20%): one per GitHub rebuild plus one more that shows a different service. Each: title naming the outcome; Role stating plainly that it is a rebuilt sample or personal project, not client work; 600-character STAR description; five skill tags; media = a screenshot or short screen recording plus the repository link (check the link previews). Basis: section 5 and `docs/research/resume-employer-content-and-names.md` for what the rebuilds may show of the former employer's material.
8. **Employment history.** Two entries (trainee role, internship), described by the parts that match CRM, pipeline and data work. Basis: section 9.
9. **Education.** Two entries: IIT Madras dual degree, IIM Udaipur MBA. Basis: section 9.
10. **Languages and experience level.** English proficiency set honestly; other languages only as the user confirms them. Experience level: user's call, truthfully. Basis: section 9.
11. **Other experiences.** Optional 5%: a short entry on the tender-tracking or tooling work if it fits nowhere else.
12. **Photo, visibility, availability.** Real headshot; visibility Public; availability hours set; keep sending Proposals so the 90-day private rule never triggers. Basis: sections 10 and 11.
13. **Video.** Optional; if made, 30 to 60 seconds, the user on camera, no AI-generated content. Basis: section 8.
14. **Project Catalog.** One fixed-scope project (for example a CRM duplicate cleanup) once a clean gallery exists, submitted early because of the review lag. Basis: section 7.
15. **Paid extras.** Availability Badge and Boosted Profile only after the free sections are done, measured in Stats and trends. Basis: section 11.

## What a platform profile record should store

Fields worth recording per platform profile, per change, and per stats snapshot. Each is tied to the finding that justifies it. Whether and where to add these to `data/navigator.db` is the user's decision (the schema grows on demand).

**Per platform profile (current state, one row per platform account)**

| Field | Why |
|---|---|
| Platform, profile URL, custom URL if any | Custom URL only on Freelancer Plus `[HC-ESS]` |
| Approval status, date, and any rejection text | Profiles are approved before work; rejection reasons are not published `[HC-SIGNUP]` `[UC-2017]` |
| Visibility (Public / Upwork users only / Private) and whether Upwork set it | Auto-private after 90 days for new freelancers; Claude and ChatGPT show only public profiles `[HC-PRIVATE]` `[HC-VIS]` `[HC-CLAUDE]` |
| Date of first Proposal | Starts the 90-day private clock `[HC-PRIVATE]` |
| Membership plan and dates | Plus changes Connects, insights, URL, private protection `[HC-PLUS]` |
| Identity verification status and date | Needed for Rising Talent; badge shows after first contract `[HC-RT]` `[HC-IDV]` |
| Experience level | Set in profile settings; must be truthful `[HC-ESS]` |
| Availability hours per week; Availability Badge on/off and weekly Connects cap | Badge affects invites, not rank; costs Connects `[HC-AVAIL]` `[HC-AVAIL-RANK]` |
| Completeness % | Rising Talent and ranking depend on 100% `[HC-100]` `[HC-BUILD100]` |
| Badges held, with dates; JSS once shown | Badge criteria and JSS thresholds gate consultations, Connects bonuses and AI-integration visibility `[HC-RT]` `[HC-JSS-WHEN]` `[HC-CLAUDE]` |
| AI data preference | A profile setting Upwork links to AI features `[HC-AIPREF]` |
| Observed limits (title, overview, skills, categories) with the date checked | Upwork's own articles disagree; record what the editor actually allowed (sections 1, 2, 4) |

**Per change (append-only versions, each with a UTC timestamp and the reason for the change)**

| Field | Why |
|---|---|
| Title text and length | First impression; searchable; limit unconfirmed (section 1) |
| Overview full text and its first ~250 characters | Only the opening shows in search `[HC-ESS]`; this is also what was claimed publicly, so the text should be kept like a Sent Document |
| Hourly rate | A search filter and baseline; changes don't touch live contracts `[HC-ESS]` |
| Skills, in order | Order is what clients see; skills drive matching `[HC-ESS]` `[HC-SKILLS]` |
| Categories | Drive discovery and invites `[HC-CAT]` |
| Portfolio items: title, role, description, skill tags, media list, links, draft/published, linked Upwork contract, which Artifact or repository it shows | Main proof without reviews; field limits; linked contracts notify the client `[HC-ENH]` `[UR-PORTFOLIO]` |
| Employment, education, certification, other-experience entries | Completeness scoring and professional-background accuracy complaints `[HC-100]` `[HC-QUALITY]` |
| Video URL | 10% of completeness `[HC-100]` |
| Catalog projects: title, category, tags, tiers and prices, delivery days, revisions, review status and reviewer feedback, visible toggle | Reviewed, sometimes for weeks; "needs changes" feedback arrives by email `[HC-PC-CREATE]` `[HC-PC-REVIEW]` |
| Boosted Profile settings: category, bid per click, limits, dates | Paid placement to evaluate against spend `[HC-BOOST]` |
| Profile version live when each Proposal was sent | Lets outcomes be tied to a profile version (Inference; links to `/log-outcome` and the Proposal record) |

**Per stats snapshot (for example weekly)**

| Field | Why |
|---|---|
| Profile views; invitations (with badge on/off) | Exposed on Stats and trends; updates within 24 hours `[HC-STATS]` |
| Boosted impressions and clicks | Exposed when boosting `[HC-STATS]` |
| Proposals sent, viewed, interviews, hires, organic vs boosted | Exposed on Stats and trends `[HC-STATS]` |
| Connects balance; Connects spent by purpose (Proposals, boosts, badge, identity) | Balance shown; history only for the past 7, 30 or 90 days, so it must be copied to keep a longer record `[HC-CONNECTS]` |
| Earnings (last 12 months), JSS, badge status, "eligible weeks" | Exposed on Stats and trends; eligible weeks drive Top Rated `[HC-STATS]` `[HC-BADGES]` |
| Soft-skill tags shown | AI-generated from reviews; cannot be edited, only observed `[HC-SOFT]` |

**Other platforms** fit the same shape with a listing child table: a Fiverr Gig (title, packages, tags, FAQs, seller level and Gig count limit) `[FV-CREATE]` `[FV-REQ]`, a LinkedIn service entry `[LI-SP]`, a Contra profile `[CONTRA]`, or a Toptal application stage `[TOPTAL]`.

---

## Sources

Upwork Help Center (primary; read through its public API; date = last content edit):

- `[HC-ESS]` How to build your freelancer profile: the essentials (edited 2026-07-21): https://support.upwork.com/hc/en-us/articles/360016252373
- `[HC-100]` How do I create a 100% complete freelancer profile? (edited 2025-10-17): https://support.upwork.com/hc/en-us/articles/211063188
- `[HC-BUILD100]` Build a 100% complete profile (edited 2026-09-04): https://support.upwork.com/hc/en-us/articles/34924882793107
- `[HC-ENH]` How to enhance your freelancer profile (edited 2026-09-17): https://support.upwork.com/hc/en-us/articles/360016144974
- `[HC-SKILLS]` How do I add skills to my profile? (edited 2026-07-06): https://support.upwork.com/hc/en-us/articles/211060318
- `[HC-CAT]` How to add categories to your freelancer profile (edited 2025-11-12): https://support.upwork.com/hc/en-us/articles/360024526754
- `[HC-PF-COUNT]` How many portfolios can I have as part of my profile? (edited 2026-08-14): https://support.upwork.com/hc/en-us/articles/39295757663891
- `[HC-PF-PUBLISH]` Why won't my portfolio item publish? (edited 2026-08-14): https://support.upwork.com/hc/en-us/articles/39295662788115
- `[HC-EXAMPLES]` See examples of great Upwork freelancer profiles (edited 2026-04-16): https://support.upwork.com/hc/en-us/articles/211063208
- `[HC-SIGNUP]` How to sign up as a freelancer on Upwork (edited 2026-06-14): https://support.upwork.com/hc/en-us/articles/24492534968211
- `[HC-SP]` Update to Specialized Profiles: What to know (edited 2026-09-04): https://support.upwork.com/hc/en-us/articles/115013750068
- `[HC-RT]` How to become a Rising Talent on Upwork (edited 2025-11-13): https://support.upwork.com/hc/en-us/articles/211063228
- `[HC-BADGES]` Understand freelancer talent badges (edited 2026-08-19): https://support.upwork.com/hc/en-us/articles/211063568
- `[HC-JSS]` Job Success Score (edited 2026-03-19): https://support.upwork.com/hc/en-us/articles/211063558
- `[HC-JSS-WHEN]` When will I get a JSS? (edited 2025-11-20): https://support.upwork.com/hc/en-us/articles/38437546570643
- `[HC-CONNECTS]` Understanding and using Connects (edited 2026-07-06): https://support.upwork.com/hc/en-us/articles/211062898
- `[HC-AVAIL]` How to use the Availability Badge (edited 2026-08-28): https://support.upwork.com/hc/en-us/articles/4403673074707
- `[HC-AVAIL-RANK]` Does this increase my visibility to clients? Will I appear higher in search results? (edited 2026-08-13): https://support.upwork.com/hc/en-us/articles/40368040805907
- `[HC-AVAIL-DIFF]` What is the difference between the Availability badge and my availability settings? (edited 2025-05-29): https://support.upwork.com/hc/en-us/articles/40367657782675
- `[HC-PC-WHAT]` What is Project Catalog on Upwork? (edited 2025-11-05): https://support.upwork.com/hc/en-us/articles/10408677826963
- `[HC-PC-START]` How to get started with Project Catalog as a freelancer (edited 2025-11-26): https://support.upwork.com/hc/en-us/articles/360058234233
- `[HC-PC-CREATE]` How to create a project in Project Catalog (edited 2025-11-12): https://support.upwork.com/hc/en-us/articles/360057397533
- `[HC-PC-REVIEW]` How we review your Project Catalog project (edited 2025-11-13): https://support.upwork.com/hc/en-us/articles/4408644453395
- `[HC-PC-BEST]` How to build your best project in Project Catalog (edited 2025-11-05): https://support.upwork.com/hc/en-us/articles/360058122033
- `[HC-CONSULT]` How to set up a consultation (edited 2026-09-07): https://support.upwork.com/hc/en-us/articles/4411743730963
- `[HC-UMA]` How to use Uma, Upwork's Mindful AI, as a freelancer (edited 2026-08-20): https://support.upwork.com/hc/en-us/articles/22983791592595
- `[HC-UMA-SEARCH]` How to use Uma to search for freelancers (edited 2026-03-25): https://support.upwork.com/hc/en-us/articles/45809718947859
- `[HC-UMA-REC]` Uma Recruiter for freelancers (edited 2026-09-16): https://support.upwork.com/hc/en-us/articles/55307483940115
- `[HC-VIDINT]` How to take a recorded, video interview on Upwork (edited 2026-03-21): https://support.upwork.com/hc/en-us/articles/41104211856915
- `[HC-SOFT]` How soft skill tags on your profile are created (edited 2026-03-12): https://support.upwork.com/hc/en-us/articles/45958886350099
- `[HC-AIPREF]` How to control your AI preferences on Upwork (edited 2026-06-24): https://support.upwork.com/hc/en-us/articles/23808634769683
- `[HC-CLAUDE]` How to use Claude with Upwork (edited 2026-09-08): https://support.upwork.com/hc/en-us/articles/52050708559251
- `[HC-CHATGPT]` How to use Upwork in ChatGPT (edited 2026-09-04): https://support.upwork.com/hc/en-us/articles/48662546612883
- `[HC-NOW]` Upwork Now: For Freelancers (edited 2026-07-09): https://support.upwork.com/hc/en-us/articles/52955100419091
- `[HC-TA]` Learn about Upwork's Talent Accelerator program (edited 2026-05-26): https://support.upwork.com/hc/en-us/articles/51482764713747
- `[HC-BOOST]` How to boost your profile (edited 2026-07-22): https://support.upwork.com/hc/en-us/articles/20850487528723
- `[HC-BOOST-ELIG]` Can any freelancer use the Boosted Profile feature? (edited 2025-11-10): https://support.upwork.com/hc/en-us/articles/40525677568531
- `[HC-BOOSTPROP]` How to boost your proposal (edited 2026-09-12): https://support.upwork.com/hc/en-us/articles/4406395531795
- `[HC-RATE]` Determine your rate (edited 2025-06-15): https://support.upwork.com/hc/en-us/articles/34926076728467
- `[HC-MIN]` What are the minimum hourly and fixed-price rates on Upwork? (edited 2025-11-24): https://support.upwork.com/hc/en-us/articles/211062988
- `[HC-STATS]` How to use your Upwork stats and trends (edited 2026-08-13): https://support.upwork.com/hc/en-us/articles/211062968
- `[HC-PRIVATE]` Why was my profile changed to "private"? (edited 2025-11-13): https://support.upwork.com/hc/en-us/articles/115003975967
- `[HC-VIS]` How to control who sees your Upwork profile (edited 2025-11-13): https://support.upwork.com/hc/en-us/articles/211060298
- `[HC-PROPOSAL]` How to submit a proposal on Upwork (edited 2026-08-20): https://support.upwork.com/hc/en-us/articles/211062998
- `[HC-INSIGHTS]` Proposal insights (edited 2026-07-18): https://support.upwork.com/hc/en-us/articles/34019683309587
- `[HC-PLUS]` What is Freelancer Plus? (edited 2026-08-13): https://support.upwork.com/hc/en-us/articles/211062888
- `[HC-INVITE]` How to respond to an invitation to apply on Upwork (edited 2026-07-06): https://support.upwork.com/hc/en-us/articles/211063018
- `[HC-IDV]` How to verify your identity as a freelancer (edited 2026-08-13): https://support.upwork.com/hc/en-us/articles/360001176427
- `[HC-INTRO]` Intro to Upwork (edited 2025-06-15): https://support.upwork.com/hc/en-us/articles/34954643219987
- `[HC-SEARCH]` How to search for freelancers on Upwork (edited 2025-10-29): https://support.upwork.com/hc/en-us/articles/211063528
- `[HC-RESPONSIVE]` How to stay responsive to clients on Upwork (edited 2025-12-08): https://support.upwork.com/hc/en-us/articles/10734462266899
- `[HC-QUALITY]` How we use client feedback to maintain marketplace quality (edited 2026-03-18): https://support.upwork.com/hc/en-us/articles/28340909495571
- `[HC-STARTER]` The new starter's guide to being safe and successful on Upwork (edited 2025-12-11): https://support.upwork.com/hc/en-us/articles/1500007566821
- `[HC-VIDEO-PAGE]` Creating a profile introduction video (edited 2025-07-07; image only, no readable text): https://support.upwork.com/hc/en-us/articles/36053774759699

Upwork resources and rate pages (primary, read from Wayback Machine copies):

- `[UR-RATES]` Upwork Hourly Rates: Average Rates by Skill & Experience, Cassie Moorhead, published 2025-06-20 (snapshot 2026-02-25): https://www.upwork.com/resources/upwork-hourly-rates
- `[UR-PORTFOLIO]` Upwork Portfolio Guide: Tips, Tricks, and Best Practices, Cassie Moorhead, published 2026-01-14 (snapshot 2026-01-19): https://www.upwork.com/resources/portfolio-guide
- `[UR-RT]` How To Get the Rising Talent Badge on Upwork, Cassie Moorhead, published 2024-07-25 (snapshot 2025-09-15): https://www.upwork.com/resources/how-to-get-rising-talent-badge
- `[UR-VIDEO]` How To Add a Profile Introduction Video + Script Samples, Radhika Basuthakur, published 2024-07-03 (snapshot 2025-04-06): https://www.upwork.com/resources/stand-out-with-an-introduction-video-on-your-upwork-freelancer-profile
- `[UR-BEGIN]` Is Upwork Good For Beginners?, Emily Gertenbach, published 2025-10-14 (snapshot 2026-01-24): https://www.upwork.com/resources/is-upwork-good-for-beginners
- `[UR-COST-CRM]` CRM Developers on Upwork cost $16–$35/hr (snapshot 2025-04-18): https://www.upwork.com/hire/crm-consultants/cost/
- `[UR-COST-LEAD]` Lead Generation Experts, $13–$45/hr (snapshot 2026-04-20): https://www.upwork.com/hire/lead-generation-specialists/cost/
- `[UR-COST-DATAENTRY]` Data Entry Specialists, $10–$20/hr (snapshot 2026-02-26): https://www.upwork.com/hire/data-entry-specialists/cost/
- `[UR-COST-PY]` Python Developers, $20–$40/hr (snapshot 2025-05-13): https://www.upwork.com/hire/python-developers/cost/
- `[UR-COST-HUBSPOT]` HubSpot Experts, $15–$40/hr (snapshot 2025-03-18): https://www.upwork.com/hire/hubspot-freelancers/cost/
- `[UR-COST-DA]` Data Analysts, $20–$50/hr (snapshot 2025-11-23): https://www.upwork.com/hire/data-analysts/cost/
- `[UR-COST-SCRAPER]` Web Scrapers, $20–$40/hr (snapshot 2026-03-07): https://www.upwork.com/hire/web-scrapers/cost/
- `[UR-EXAMPLES-SEARCH]` 11 Upwork Profile Examples for Freelance Beginners (search summary only; page and archive both blocked): https://www.upwork.com/resources/upwork-profile-examples
- `[UC-2017]` Upwork Community, "Profile is Not Getting Approve After too Many Attempts", June 2017, staff replies by a Community Manager and a Moderator (snapshot 2024-06-25; possibly stale): https://community.upwork.com/t5/New-to-Upwork/Profile-is-Not-Getting-Approve-After-too-Many-Attempts/m-p/358249

Other platforms (primary, read this session):

- `[FV-REQ]` Fiverr Help Center, Requirements and guidelines for your Gig (edited 2026-08-30): https://help.fiverr.com/hc/en-us/articles/360011421218
- `[FV-CREATE]` Fiverr Help Center, Creating a Gig (edited 2026-08-02): https://help.fiverr.com/hc/en-us/articles/360010451397
- `[LI-SP]` LinkedIn Help, Create a LinkedIn Service Page ("Last updated: 1 year ago"): https://www.linkedin.com/help/linkedin/answer/a569554
- `[CONTRA]` Contra, Get paid for freelancing commission-free (dated 2026-09-21): https://contra.com/commission-free
- `[TOPTAL]` Toptal, Top 3% screening page (undated): https://www.toptal.com/top-3-percent

Secondary or search-only (do not cite as authority):

- `[SW-LIMITS]` SnipeWork, Upwork Character Limits 2026 (2026-03-08; states title 50, overview 5,000, ~200 visible, five specialized profiles): https://snipework.com/blog/upwork-character-limits-2026
- `[SW-TITLE]` SnipeWork, Upwork Profile Title Character Limit 2026: 70 Chars (search summary only): https://snipework.com/blog/upwork-profile-title-character-limit
- `[SW-OVERVIEW-SEARCH]` SnipeWork, Upwork Profile Overview Character Limit 2026 (search summary only): https://snipework.com/blog/upwork-profile-overview-character-limit
- `[SEARCH-CONNECTS]` Connects-per-proposal figures from vendor blogs (search summaries only; conflicting), for example: https://snipework.com/blog/upwork-connects-cost-2026 and https://useoutbid.com/blog/upwork-connects-cost-per-proposal-2026
- `[SEARCH-VIDEO]` "30% more views" video claim (search summaries only), for example: https://proposalpilots.com/blog/upwork-profile-tips
- `[FV-TITLE-SEARCH]` Fiverr 80-character title limit (search summaries only), for example: https://community.fiverr.com/forums/topic/312638-how-many-characters-can-we-write-in-fiverr-gig-title/
- `[LI-SP-SEARCH]` LinkedIn Service Page, 10 services and 500 characters (search summaries only), for example: https://www.linkedin.com/help/linkedin/answer/a569534
- `[CONTRA-SEARCH]` Memvers, Contra review 2026 (per-payment fee claim; search summary only): https://memvers.com/for-freelancers/platforms/contra
