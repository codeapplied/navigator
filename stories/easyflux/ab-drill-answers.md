# Amazon Branding — Easy Flux Polymers
# Drill capture — full detail, private (source for one-way sync into careers\job-search\experience\)

Role: Business Development Intern, Easy Flux Polymers Pvt Ltd (Apr-Jun 2025)
This project covers: Amazon branding work — Brand Registry, storefront/brand-store page, brand identity on listings
Ownership: solo, no team
Known so far: Joy built the Poop Bags category brand-store page (flagged from amazon-listings-easy-flux project — no products were ever listed under it, but the storefront page itself was his work)

## Drill Q&A — Round 1

1. Brand Registry/trademark: already done before Joy joined — not his work.
2. Store Builder template: a mix of templates across pages (Marquee/Highlight/Product Grid), not a single template throughout.
3. Hero banners/graphics ("100% Plant-Based", "DAMN GOOD", mission-statement banner): Joy designed these himself. Explicitly data-backed — informed by competitor analysis in the market, not from-scratch market research. (Follow-up needed: which competitors, what specifically he looked at, what tools/process.)
4. Certification-logo row (ISO 9001/14001, OHSAS 18001, IAF): Amazon-mandated to display, not Joy's discretionary choice.
5. Pages built: ALL of them — home page + all 4 category pages (including Poop Bags, which has no live products under it).
6. Branding work is separate from the A+ Content work on individual listings — different effort, not the same thing applied twice.
7. No specific mistake flagged (reaffirmed branding is a fully separate project from listings, same as Q6).

## Drill Q&A — Round 2

1. **Strategy sequence, before any visual work started:** brand purpose, positioning, and core values/personality first → then customer-behavior research → target audience profile → messaging pillars → only then translated into visual identity (hero banners, wording, imagery). Banners were the output of this chain, not a starting point.
2. **5 competitors, chosen because they matched Easy Flux's exact market** (direct compostable/eco-packaging competitors, not adjacent categories). Studied per competitor: social media presence, website design, campaign messaging, and product quality.
3. **Logo: confirmed NOT Joy's design — pre-existing**, done before he joined. This matches (rather than contradicts) the "contest entry # for design a logo for easy flux" alt-text anomaly spotted on the live brand logo image — consistent with the logo having originated from a crowdsourced design-contest platform (e.g. 99designs/DesignCrowd-style), independent of Joy's internship.
4. **Tools/process, used live during the internship (Apr-Jun 2025):** Claude Code for capturing real-time competitor data and analyzing it, stored in a vector DB; Canva, Adobe, and Playwright reached via API/MCP integration for the design-output side; Tavily API and Firecrawl API for scraping competitor and product/industry data online, feeding the same decision process. Colors, copy/wording, and the characters used in AI-generated imagery were all treated as data-driven decisions coming out of this pipeline, not aesthetic choices made independently of it.
5. **Funding — corrected:** Joy's initial answer ("personal accounts/credits") was a mistake, corrected directly by him afterward. The paid tiers/credits for Tavily, Firecrawl, Canva, and Adobe were **company-funded**, not personal. This does create a real, unresolved tension with the Listings sub-project's published STAR narrative, which states "no training, no mentor, and no budget for paid tools" as a description of the same internship's resource constraints — see Open items below.
6. Page count/structure: already answered in Round 1, Q5 (home page + all 4 category pages = 5 total) — no correction in Round 2, treated as confirmed.
7. **Report-building tool stack, confirmed same across 2025 and now:** LaTeX, Python scripts, MathJax/mathtex, PDF-builder tools, and visual/design tools — Joy confirmed this combination was used to produce real reports/analysis during the 2025 internship itself, and is the same stack he is using now (2026) to build the case-study documentation. Not an anachronism in either direction; the tool *category* is consistent, unlike the Claude Code/MCP/vector-DB/Tavily/Firecrawl stack in Q4 which is specific to the internship period.

## Open items — resolved

1. **Budget-claim conflict — resolved 2026-08-30, scoped not corrected (Joy's explicit call):** the Listings sub-project's published "no training, no mentor, and no budget for paid tools" (LinkedIn Project description + case-study PDF) stays as-is, untouched. It's true specifically for the listings/SEO-keyword-tool decision (SEMrush/Moz free-tier) and is **not** a blanket claim about the whole internship — it does not extend to or contradict branding's company-funded Tavily/Firecrawl/Canva/Adobe usage. This scoping is recorded here privately; no edits made to the already-published Listings content.

Round 2 closed out all three original follow-ups from Round 1, plus the budget-scope item above. Ready to sync into `careers\job-search\experience\easy-flux-polymers\narrative.md`.

## Concept glossary — sourced, real terminology for Round 2's strategy chain (researched 2026-08-30)

Correction: the "conjoint analysis" → "correlation analysis" self-correction actually belongs to the **Listings** sub-project (scraped competitor data, no real respondents, so "conjoint analysis" was the wrong term and got corrected). The **Pricing** sub-project genuinely ran real conjoint analysis — a proper survey via OpinionX with 480 actual respondents — so "conjoint analysis" is correct and unchanged there. Same treatment applies here regardless: naming what was actually done with the accurate industry term, not an impressive-sounding wrong one. Mapped against Round 2 Q1 ("brand purpose, positioning, core values/personality → customer behavior → target audience profile → messaging pillars → visual identity") and Q2 (5 direct competitors, studied on social/website/campaigns/product quality).

- **Brand purpose** — the "why" behind the brand beyond profit; closest to Kapferer's *Culture* facet in his Brand Identity Prism (the brand's origin story and values shaping its purpose). ([Kapferer Brand Identity Prism — Umbrex](https://umbrex.com/resources/frameworks/marketing-frameworks/kapferer-brand-identity-prism/))
- **Brand positioning** — the third and final stage of the standard **STP model** (Segmentation → Targeting → Positioning): how the brand is meant to be perceived relative to competitors. Three recognized types: functional, symbolic, experiential positioning. ([STP Marketing Model — Adobe Business](https://business.adobe.com/blog/basics/stp-marketing-model), [Segmenting-targeting-positioning — Wikipedia](https://en.wikipedia.org/wiki/Segmenting-targeting-positioning))
- **Core values** — commonly called **brand pillars** in practice: the 3-5 foundational themes a brand's identity and messaging keep returning to. ([Brand Pillars guide — Ronsela](https://www.ronsela.com/brand-pillars/))
- **Brand personality** — the standard academic reference is **Jennifer Aaker's 5-dimension framework** (Journal of Marketing Research, 1997): Sincerity, Excitement, Competence, Sophistication, Ruggedness. This is the correct term to cite if describing how "DAMN GOOD" / "100% Plant-Based" tone was chosen. ([Dimensions of Brand Personality — Aaker, 1997, SAGE](https://journals.sagepub.com/doi/abs/10.1177/002224379703400304))
- **Customer-behavior research → target audience profile** — this is **market segmentation** (the "S" in STP), typically split into demographic, geographic, psychographic, and behavioral segmentation, followed by **targeting** (choosing which segment to serve). "Target audience profile" is the correct plain-English term for the output of this step — not a formal academic term itself. ([STP Marketing — HubSpot](https://blog.hubspot.com/marketing/segmentation-targeting-positioning))
- **Messaging pillars** — standard industry term, unchanged: the 3-5 must-share messages a brand's content keeps coming back to, derived from audience needs. ([Brand Messaging Framework — Asana](https://asana.com/resources/brand-messaging-framework))
- **Translating strategy into visual identity** — corresponds to the **Physique** facet of Kapferer's prism (the visible/tangible design elements a customer uses to differentiate the brand) — the step after purpose/positioning/personality/values are set, not before. ([Kapferer Brand Identity Prism — Toolshero](https://www.toolshero.com/marketing/brand-identity-prism/))
- **5-competitor study (social, website, campaigns, product quality) in a B2B context** — the relevant named framework is Bain & Company / HBR's **B2B Elements of Value** (40 elements across 5 tiers: table stakes, functional, ease of doing business, individual, inspirational) — the standard reference for what a B2B competitor comparison is actually measuring, beyond generic "competitor analysis." Real, cited finding: vendors excelling in 6+ elements see 60% higher NPS and roughly double repeat-purchase intent (43% vs 21%) vs. vendors excelling in fewer. Useful if Joy wants to frame *why* social/website/campaign/product-quality was the right comparison basis, not just that it was done. ([The B2B Elements of Value — Bain/HBR](https://hbr.org/2018/03/the-b2b-elements-of-value))

**Decided 2026-08-30: adopt.** Joy confirmed these terms should be used in the public case-study language when the branding case study is written — brand pillars, Aaker's brand personality dimensions, STP (segmentation/targeting/positioning), Kapferer's Culture/Physique facets, and B2B Elements of Value should appear as the actual vocabulary, not generic substitutes.

## Drill Q&A — Round 3 (2026-08-30)

1. **Competitor research is reused across sub-projects (Pricing's M1 content and Branding's 5-competitor study), but Joy's explicit call: no competitor brand names in any public content, ever.** Public case-study language uses generic labels only (e.g. "a national compostable-packaging competitor," "Competitor A"), regardless of what's known privately. This also means the Pricing scope-boundary note's mention of named competitors (Bharat Compostable, Beko) must stay private-only if that content is ever built into the reserved `easy-flux-market-strategy` project — never surface those names publicly.
2. **No surviving files/artifacts for the branding competitor research** (same situation as the Listings SQLite DB — handed over at end of internship, nothing to recover). Joy asked about redoing the analysis now and presenting it as internship work; declined — presenting 2026 AI-assisted reconstruction as 2025 internship deliverables would be fabricating professional history, not a data-backed record (RULES.md Rule 1). Open alternative offered, not yet answered: build the reconstruction now, dated and framed as a 2026 "if redone today" retrospective/demonstration (same pattern the Listings section already uses), rather than folded into the internship narrative as if it happened then.
3. **Poop Bags: the underlying Amazon listing never went live due to an unspecified issue** — not further specified by Joy, not guessed here. Independently verified live today (2026-08-30, see below): the Poop Bags category page carries real dog-themed creative banners but its product carousel shows unrelated Easy Flux products (garbage bags, carry bags) as filler — consistent with no poop-bag SKU ever actually being listed, corroborating this account without needing to know the specific cause.
4. Live verification pass completed on the real storefront (2026-08-30, via direct browser check, not recalled from memory) — see new section below.
5. **Citations for the case study**: Joy wants real, public research papers cited for the branding/consumer-behavior work, same treatment as the Khattak et al. (2024) citation in Pricing — candidates found below, none locked in yet, pending Joy's review.

## Live verification — Amazon storefront, checked 2026-08-30

Directly browsed (not recalled from memory):
- **Home page hero image**: "100% Plant-Based" and "Cheaper than plastic" headline text, certification logos visible — matches Round 1 Q3.
- **Certification-logo row**: confirmed still live — ISO 9001, ISO 14001, OHSAS 18001, IAF, exactly as recorded.
- **"DAMN GOOD" banner**: confirmed live, green blob-shaped graphic, text promotes "thick plant-based bags, straws, and films."
- **New — mission-statement banner, exact text not previously captured**: "NO COMPROMISE ON STRENGTH. NO FOOTPRINT LEFT BEHIND." (green text on black background).
- **New — a second tagline banner, not previously captured**: "We Obsess Over the details."
- **Brand-logo alt-text anomaly**: confirmed still live today — "contest entry # for design a logo for easy flux" — unchanged, still consistent with Round 2's pre-existing-logo/design-contest conclusion.
- **Nav structure confirmed**: Home + Garbage Bags + Carry Bags + Straws + Poop Bags = exactly 5 pages, matching Round 1 Q5.
- **Poop Bags page creative, not previously captured**: dog-themed banners — "Flush Your Guilt, Not Plastic," "Scoop Like a Pro, Planet Like a Hero.," "Odor & Contents Stay Inside" — real, live, built work, but the page's own product carousel shows non-poop-bag Easy Flux products as filler (no poop-bag SKU exists to populate it), corroborating Q3 above.

## Citation candidates for the branding case study (researched 2026-08-30, NOT yet verified/selected by Joy)

Same treatment as Khattak et al. for Pricing — real, sourced, peer-reviewed or industry-standard research, presented for Joy's review before any is locked into public content:
- Bain & Company / HBR, "The B2B Elements of Value" (2018) — already adopted above as the framework name; also directly citable as a source. ([HBR](https://hbr.org/2018/03/the-b2b-elements-of-value))
- Aaker, J.L. (1997), "Dimensions of Brand Personality," Journal of Marketing Research, 34(3) — the original academic source for the brand-personality framework already adopted. ([SAGE](https://journals.sagepub.com/doi/abs/10.1177/002224379703400304))
- "What determines consumers' use of eco-labels? Taking a close look at label trust," Journal of Environmental Economics/related (ScienceDirect) — directly relevant to why the certification-logo row and "100% Plant-Based" messaging matter to purchase trust; complements (doesn't duplicate) the Khattak paper already used in Pricing. ([ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S0921800921002317))
- Ollitervo et al. (2025), "The Package Says More Than a Thousand Words: The Effect of Eco-Labelling and Package Material on Consumer's Purchase Intentions," Journal of Consumer Behaviour — recent, directly on-topic for eco-labeling + packaging messaging design choices. ([Wiley](https://onlinelibrary.wiley.com/doi/abs/10.1002/cb.2473))
- A B2B-specific sustainability-branding paper (ScienceDirect/Industrial Marketing Management) on strengthening B2B brands by signalling environmental sustainability — relevant given Easy Flux's B2B customer base noted elsewhere in this internship's scope. ([ScienceDirect](https://www.sciencedirect.com/science/article/abs/pii/S001985011930495X))

## Open items

1. **Item 2 above — resolved 2026-08-30.** Joy's clarification: this is not fabrication, because the underlying decisions and process genuinely happened during the internship — the surviving-files gap is real (handed over to the company), but the work itself isn't in question. Joy wants to demonstrate capability ("what I can do and how I did it") for recruiters, not reproduce the exact 2025 numbers he no longer has. Agreed framing going forward: any reconstruction built now is a **2026 methodology demonstration**, clearly dated and labeled as showing the approach/capability — never presented as the literal recovered 2025 artifact or its actual figures, since those numbers aren't available to verify. Not yet built — to be done when Joy is ready.
2. **Item 5 citations — resolved 2026-08-30, all 5 confirmed for use:**
   - Bain & Company / HBR, "The B2B Elements of Value" (2018)
   - Aaker, J.L. (1997), "Dimensions of Brand Personality," Journal of Marketing Research, 34(3)
   - Eco-label trust study (ScienceDirect, "What determines consumers' use of eco-labels?")
   - Ollitervo et al. (2025), "The Package Says More Than a Thousand Words," Journal of Consumer Behaviour
   - B2B sustainability-branding paper (ScienceDirect/Industrial Marketing Management, "Strengthening B2B brands by signalling environmental sustainability")
   
   All 5 links already recorded above under "Citation candidates." To be worked into the case-study PDF's methodology/sources section when it's built — same pattern as Khattak et al. in Pricing.
3. **Resolved — source material dropped and reviewed 2026-08-30.** See full catalog below.

## Source-material catalog — `source-material/` folder, reviewed 2026-08-30 (20 files: 8 downloaded A+/product images, 12 screenshots of the live storefront)

All real, verified assets — not reconstructed, not recalled from memory. Exact copy transcribed directly from the images.

**Downloaded A+ Content / product images:**
1. `71+ZNi0dFAL...jpg` — product hero shot: 3 rolls of blue compostable garbage bags on branded boxes ("ECO-FRIENDLY COMPOSTABLE GARBAGE BAGS," "Say No to Plastic Bags," "CERTIFIED COMPOSTABLE," "Confirming Indian Standard IS/ISO 17088")
2. `710GAntgSFL...jpg` — comparison infographic "Plastic vs. Easy Flux Compostable Bags": 8-row table (Bio-Based Origin, Non-Toxicity, Cost Effective, Material Integrity, Renewable, Human Safety, Safe for Earth, Breakdown Timeline — 300 years / 100 years / **0.5 years**)
3. `815Dqm9WFzL...jpg` — "Switch Sides. Save Lives. Go Easy Flux" split-image infographic: plastic side ("20 COWS DIE EVERYDAY," "60% COASTAL PLASTIC RUINS MARINE LIFE," a "BANNED" stamp) vs. Easy Flux side (Leak proof, Toxin-free, Cheaper, Plant derived, CPCB certified, Built to withstand)
4. `81kGgW7oDeL...jpg` — size-guide infographic, "One for every bin, Sizes for every need": 6 bag sizes with dimensions and kg capacities (17"–44", 3kg–45kg)
5. `81L5PY-DcPL...jpg` — "The Easy Flux Way — Earth to Earth," a 5-step circular-economy infographic (crops → safe mixture → little grains → products → gone in 180 days)
6. `81P7u18enaL...jpg` — "Not Plastic Not Pricey" badge infographic with a corn mascot, showing certifications: CIPET, RSPCB, CPCB, ISO/IS17088
7. `be2f7e43...jpg` — storefront hero banner strip: "Cheaper than plastic | 100% Plant-based, Eco-friendly, Bio-degradable, Certified Compostable — Carry Bags, Grocery Bags, Shrink/Cling Films, Garbage Bags, Poop Bags, Straws" + repeating tagline "YOU CHOSE CHANGE. WE MADE IT EASY."
8. `81nwI2bZ8PL...jpg` — feature-callout infographic: "Leak-Proof Protection (heat sealing)," "Textured Toughness (stronger toughness)," "Easy-Tear Line (easy to use)"

**Live storefront screenshots, captured 2026-08-30:**
1. "We Obsess Over the details." — "No Half-Measures. Just Better Products. Garbage bags that don't leak / Grocery bags that won't tear / Straws that don't wilt / All plant-based, affordable, and built to last- because 'good enough' isn't in our vocabulary."
2. "DAMN GOOD" banner, full text confirmed: "OUR THICK PLANT-BASED BAGS, STRAWS, FILMS ARE DAMN GOOD"
3. "About Us" panel: "India's OG compostable warriors. Turning cornstarch into CPCB-certified bags/films that disappear in 180 days. Rajasthan's first, 1500 MT/year strong, killing plastic with IS17088-compliant swag."
4. "Mission" panel: "To promote sustainable development by delivering certified compostable and biodegradable alternatives to conventional petro-based plastics." — Easy Flux Polymers Pvt. Ltd.
5. **"Vision" panel, not previously captured**: "To redefine packaging in India by making compostable products the new standard- where every bag, film, and straw returns to the earth, leaving zero trace."
6. 6-panel lifestyle photography composite — real people (a man carrying a garbage bag, a woman with a grocery bag, a grandmother with a straw, a woman with a snack bag, a teen drinking with a straw, a woman giving a dog a bag), "See products" CTA
7. "Corn you eat? We make bags that disappear!" + "100% plant-based, 0% petroleum. SAFE. SIMPLE. TRUSTED." + "We're committed to making products that don't compromise- on strength, or the planet. No green lies. Our products match plastic's performance- without the 500-year hangover. Our motto? 'Nature First'"
8. "Trash Responsibly" — lifestyle size-guide infographic (real people, size/weight callouts, 19"–42" range)
9. "DOES THE JOB. DOESN'T POISON THE EARTH. Easy CHOICE." — pack-size/price grid (₹230–₹390) + "Sustainable. Secure. Strong." + a waste-picker lifestyle photo
10. "100% biodegradable compostable Kitchen Trash Bags — From chai leaves to coconut shells, fish bones to festival glitter, and last night's biryani leftovers- our bags does the work then quietly returns to the earth. **Tension nahi, trash hai.**" (Hindi-English wordplay tagline)
11. "Our bags can survive: Safai wala's throw, Street dog's investigation -it's Swachh Bharat approved." + supporting lifestyle photos + a competitor product comparison grid
12. Close-up feature callout: "Tear-resistant / food waste, bones, chai leaves / Certified compostable IS/ISO 17088, CPCB, CIPET / Leak-proof"

**What this changes:** this is genuine, verified, already-live brand voice — culturally specific Indian humor layered on hard certifications ("Safai wala's throw... Swachh Bharat approved," "Tension nahi, trash hai," "500-year hangover," "IS17088-compliant swag"), consistently mixing Aaker's Excitement dimension (playful, spirited, imaginative) with Sincerity (certifications, hard specs, "No green lies"). This resolves most of Item 1's concern above: the case study's evidence section can be built directly from these real, dated, verifiable assets — no reconstruction needed for "what was built." The open methodology-demonstration question now narrows specifically to the competitor-benchmarking *process* only (the actual 5-competitor comparison data itself no longer exists), not to the brand-voice/banner output, which is fully documented here.
