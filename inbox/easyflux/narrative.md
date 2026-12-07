source: sync
origin: careers\linkedin-profile\projects\amazon-listings-easy-flux\ (one-way sync, per the SYNC-STATUS lines below)

# Easy Flux Polymers — Amazon Listings Sub-Project
# Private, full-detail narrative. Synced one-way from careers\linkedin-profile\projects\amazon-listings-easy-flux\
# (drill-answers.md is the source of truth for this capture; this file is the prose distillation of it)
# Real product/company names used throughout — this file is NOT public-safe, unlike the LinkedIn draft.
# This experience has 4 planned LinkedIn sub-projects; only the first is captured/synced so far.
# SYNC-STATUS amazon-listings-easy-flux: sha256:61c77d3f6b9bb0feb196db9371c6c15e4b8284176ffb23c4e964ca4dc309934b (synced 2026-08-26)
# (2026-08-26 hash bump is the careers/ restructure's path-reference fix only, not new content)
# SYNC-STATUS amazon-branding-easy-flux: sha256:78011803491bf6e0f34954b254919bde7988d29331ed0e564933611755fabb9e (synced 2026-08-30)
# SYNC-STATUS amazon-pricing-easy-flux: sha256:ebed4777f7ac5f149c1ffce5ffa75631d1274498af6bb8feaa189ebcbef32341 (synced 2026-08-29)
# SYNC-STATUS b2b-field-sales-easy-flux: sha256:1f9aa0f224f702ab2a4c435a0f7dc6b069c9dd6b22de11111585583c68f9782e (synced 2026-08-31)

## Context

Month 2 of a 2-month MBA summer internship (Apr-Jun 2025) at Easy Flux Polymers Pvt Ltd, a compostable-packaging manufacturer. Month 1 was field B2B sales (separate sub-project, not yet captured). Month 2 covered Amazon Seller Central work — this narrative is specifically the **listings/catalog** slice of that; branding and pricing are separate sub-projects, captured separately (or pending).

Joy was given live Seller Central credentials to an already-existing company account — did not set it up himself. No handover training, no mentor, no budget for paid tools.

## The self-taught mechanism

Amazon's bulk-upload flat file is a category-specific spreadsheet (WASTE_BAG category, 266 columns for this product type) — no walkthrough exists. Joy read Amazon's own documentation and reverse-engineered the structure from one pre-filled example row Amazon provides when you download the template for an account with existing listings.

Real confirmed technical details (from the actual WASTE_BAG.xlsm template, checked 2026-08-26):
- Real column names: SKU, Listing Action, Product Type, Item Name, Brand Name, Product Id Type/Value, Recommended Browse Nodes, Item Condition, Fulfillment Channel Code, Product Description, Bullet Point (x5+)
- Fulfillment Channel Code confirmed = `AMAZON_IN` (FBA)
- `variation_theme` field: confirmed real values include `ITEM_PACKAGE_QUANTITY` and `SIZE_NAME/ITEM_PACKAGE_QUANTITY`

## Real product catalog (unscrubbed — the public LinkedIn draft calls these "Line A/B/C")

Three product lines, confirmed directly against live Amazon.in listings (2026-08-26), not just recalled from memory (Joy's own memory estimate was ~24 SKUs total across the catalog — could not be independently verified and was NOT used as a claimed fact anywhere public):

1. **Blue Garbage Bags** (ASIN B0F6ZK5R8D) — variation_theme `ITEM_PACKAGE_QUANTITY` only, 3 buying-quantity SKUs (3/5/7-packs), one size (Medium 19x21). A 4th SKU confirmed via the xlsm template's pre-filled example row: a **Scented** variant, SKU `4M-K1V0-91UR`, ASIN `B0F66W7KWS`, not previously known before checking the real template.
2. **Eco-Friendly Drinking Straws** (ASIN B0F6YPSPM5) — variation_theme `SIZE_NAME/ITEM_PACKAGE_QUANTITY`, 2 sizes (6mm/8mm) x 3 buying quantities = up to 6 SKUs.
3. **Biodegradable Compostable Carry Bags** (ASIN B0822QSNQB) — no variation family, single SKU (fixed Pack of 60).

**Poop Bags** — a 4th category exists on the brand storefront nav, but Joy confirmed no products were ever actually listed under it — he built the storefront category page only (branding/storefront work), no listings. Correctly re-scoped out of this sub-project into `amazon-branding-easy-flux`.

Confirmed running total: at least 3 + up to 6 + 1 = 10+ SKUs directly verified. Joy's own "24" memory estimate is NOT used as a claimed fact — flagged as unverifiable, not incorporated into any public or private claim as a hard number.

## Content authoring

Every title, bullet, description, and backend keyword was written by Joy personally — confirmed, not delegated. Product images made using Canva (layout) + Nano Banana (Google's Gemini image model, for elements that couldn't be shot/designed from scratch). A+ Content built from scratch inside Amazon's content manager where the product line qualified.

Real, verbatim compliance bullet text confirmed live on the Garbage Bags listing (2026-08-26): *"ECO-CONSCIOUS DESIGN: Made from natural cornstarch and certified by CPCB, these biodegradable garbage bags decompose naturally- perfect for reducing plastic waste"*

**A real content mistake, still live a year later:** the Straws listing's last 3 bullets are copy-pasted verbatim from the Garbage Bags listing, including the literal phrase "Biodegradable Compostable **Garbage Bags**" appearing on a drinking-straws product. Joy confirmed directly when asked: this was his own mistake, not inherited, not since fixed.

## The data-backed decision process (the real "proud of" part)

For title/keyword decisions specifically: pulled competitor data across every similar listing using free-tier tools only (SEMrush, Moz — both offer CSV export on free tier; Amazon's native keyword tool and Ubersuggest do not, so that portion was manual entry). Used Claude Code to build a local SQLite database (one table, one row per competitor listing: title, price, rating, review count, BSR). Ran a correlation pass (Python, `scipy.stats.pointbiserialr`) between keyword-presence flags and performance signals (rating, reviews, BSR) to produce a ranked keyword list, which was then hand-applied to titles and bullets.

Joy initially reached for the term "conjoint analysis" to describe this (sounds more rigorous) but self-corrected on being asked to justify it: true conjoint analysis needs primary survey/choice data from real respondents, which scraped competitor-listing data isn't. Settled on "correlation analysis" as the accurate term — a real, demonstrated instance of preferring accuracy over a more impressive-sounding but wrong claim, not just a stated value.

That SQLite database and the analysis scripts no longer exist — handed over with all other working files at the end of the internship. Nothing to recover as an artifact.

## Honest comparison against real agency practice (researched, not assumed)

Checked directly against real sourced material (SalesDuo, Jungle Scout) rather than assuming solo work was equivalent to agency practice:
- What matched: competitor tracking structured into something genuinely queryable (a database, not a spreadsheet) is confirmed standard professional practice, and a step deeper than most solo-seller guides even describe.
- What agencies have that this didn't: (1) paid competitive-intelligence tools (Helium 10, Jungle Scout, SellerApp) vs. free-tier general SEO tools; (2) live A/B testing via Amazon's "Manage Your Experiments" (needs real published-listing traffic + 8-10 weeks of data) — this work was pre-launch inference, not post-launch experimentation, and a 2-month internship on brand-new listings never had runway for the second kind regardless.

## Publishing

Every finished row (SKU, listing action, product type, item name, brand, identity/compliance/variation-theme fields, bullet/description text, fulfillment channel code) went through the same bulk-upload flat file — not one-by-one manual entry. Fulfillment (FBA for most of the catalog) was already decided by the business before Joy's involvement, not his call.

## Outcomes

Listings went live, catalog read as coherent. Confirmed directly (2026-08-26): still live and findable on Amazon.in a full year later. Sales/revenue impact is genuinely unknown — the internship ended before there was time on the market to measure it, and this was never claimed as a result anywhere, public or private.

## If redone today (2026)

Real researched comparison, not a vague "AI is better now": Amazon's own native AI listing tools now reportedly handle 60-70% of what paid third-party tools offered a year prior, per 2026 industry sources (AmzPrep, SalesDuo). The underlying skills (schema literacy, variation structuring, compliance precision) wouldn't change — but the balance of time would shift from manual competitor research toward reviewing/directing AI-generated drafts.

---

# Amazon Pricing Sub-Project (synced 2026-08-29)

Source: `careers\linkedin-profile\projects\amazon-pricing-easy-flux\drill-answers.md`. Same internship (Apr-Jun 2025), same real product catalog as above — this section is specifically the **pricing** slice, split out from listings because pricing was a distinct decision process.

## Provenance — important, not to be confused with the work itself

The private source document for this capture is a slide deck (`easyflux-pricing-analysis-source.pdf`, cover-titled "SIEP (Easy Flux Polymers)," Milestones 1-3) that was later also reused, solo, to satisfy an MBA course requirement. Joy confirmed directly (2026-08-29): the pricing work itself — including the conjoint survey and regression — was performed solo, during the internship, not built afterward for the course. The nominal "group project" framing on the deck's cover contributed nothing; everything in it is Joy's own work. Public/private framing throughout drops the SIEP/course language entirely and describes this as internship work only.

## Cost-floor model

Built a full cost-plus pricing floor incorporating every real cost line the business carried: Amazon's own referral fee, closing fee, and GST; packing, transport, and manufacturing cost; and real advertising spend across Amazon campaigns and Instagram. Real, verified fee breakdown for the Black Garbage Bags listing across 4 pack sizes (1/3/5/7-pack): total cost floor ranged ₹140.56 (1-pack) to ₹390.11 (7-pack), referral fee only kicking in at the 7-pack tier. Pricing was static — set once, not dynamically repriced over the internship.

## Willingness-to-pay research

Independently designed and ran a conjoint-analysis willingness-to-pay study via OpinionX — 480 real Amazon buyers (not a convenience sample), tested against 6 attributes: price (₹15-30/pack), pack size (3/5/8/10), certification (CPCB certified / "eco-friendly" claim / none), leak-proof guarantee, packaging material (eco-paper vs. plastic), and brand recognition (known vs. local). Regression: R²=0.4548, Adjusted R²=0.4467, n=480. Real findings: price -3.1% choice probability per ₹1 (p<0.001); CPCB certification +77.3% (by far the largest driver); leak-proof +17.3%; eco-paper packaging and known-brand recognition BOTH tested negative — a genuine counter-intuitive result (plastic wrap and local branding were preferred over their "premium" alternatives).

## Real reference paper used

Khattak, Rafiq, Khattak & Ullah (2024), "Consumers' Willingness to Pay for Biodegradable Shopping Bags," Journal of Humanities and Social Sciences, Vol. 32(2) — a real academic WTP study (contingent valuation, Tobit model, 360 respondents, Peshawar, Pakistan) Joy referenced during the actual internship work. Real cross-study parallel found: their strongest positive WTP driver was environmental knowledge/sensitivity (marginal WTP jumped from ~PKR 24-27 to ~PKR 37-38) — directly echoing Joy's own strongest finding (CPCB certification driving choice far more than eco-packaging aesthetics). Both studies independently converge: credible signals of real impact move willingness to pay more than surface-level "eco" cues.

## Real outcomes

Pricing went live on the real catalog. A live A/B test was attempted (unlike the Listings sub-project, which never had runway to attempt one at all) but ran out of time during the internship before reaching a conclusive result — a real "attempted but inconclusive" outcome, not a claimed result.

## Scope boundary (locked, not to be reopened without Joy)

The source deck also contains substantial M1 content — customer segmentation (Client/Buyer/Customer/Consumer/Peripheral Handler map), B2B vs. B2C analysis, competitive/regulatory landscape (India's SUP ban timeline, named competitors Bharat Compostable/Beko), and company-strategy analysis. Joy's explicit call (2026-08-29): this project stays narrowly scoped to pricing; the M1 content is reserved as source material for a future, separate `easy-flux-market-strategy` LinkedIn Project, not folded in here.

## What this fed into

This narrative is the source for:
- `careers\linkedin-profile\projects\amazon-listings-easy-flux\media\amazon-seller-central-ecommerce-digital-marketing.pdf` (public case study, company name scrubbed from the document text — though the live LinkedIn Project is separately Associated With Easy Flux Polymers Pvt Ltd, Joy's own choice)
- The live LinkedIn Project entry itself, published 2026-08-27
- `careers\linkedin-profile\projects\amazon-pricing-easy-flux\media\amazon-pricing-cost-modeling-wtp-research.pdf` (pricing case study)
- The live Amazon Pricing LinkedIn Project entry, published 2026-08-29 (project ID 1273653336) — also carries the raw source deck as a second public media item, Joy's explicit choice despite it exposing SIEP/M1 content otherwise kept private

---

# Amazon Branding Sub-Project (synced 2026-08-30)

Source: `careers\linkedin-profile\projects\amazon-branding-easy-flux\drill-answers.md`. Same internship (Apr-Jun 2025), same company — this section covers Brand Registry status, the Store Builder storefront pages, and the hero-banner/messaging design work, split out from Listings and Pricing because branding was a distinct effort with its own process.

## Scope and ownership

Brand Registry/trademark was already in place before Joy joined — not his work. Everything else — the Store Builder storefront (home page + all 4 category pages, including a Poop Bags category page built with no products ever listed under it) and the hero banners/mission-statement graphics — was Joy's solo work, built using a mix of Store Builder templates (Marquee, Highlight, Product Grid) rather than one template throughout. The ISO 9001/14001, OHSAS 18001, and IAF certification-logo row was Amazon-mandated to display, not a discretionary design choice. Branding was a separate effort from the A+ Content work on individual listings, not the same work reapplied — confirmed directly, no crossover mistake to flag between the two.

## The logo — confirmed not Joy's work

The Easy Flux logo itself pre-dates the internship and was not designed by Joy. This resolves a real anomaly independently spotted on the live brand-store page: the brand logo image's alt-text literally reads "contest entry # for design a logo for easy flux" — re-verified still live 2026-08-30. **Correction (2026-08-30):** an earlier pass here asserted the logo was "sourced from a crowdsourced design-contest platform (99designs/DesignCrowd-style)" as if confirmed — that was Claude's inference from the alt-text pattern, never actually confirmed by Joy, and it overclaimed. What's actually confirmed: the logo pre-dates the internship and wasn't designed by Joy; how it was originally sourced is not established fact and isn't asserted as one, in this file or in the public PDF.

## Strategy sequence, before any visual design started

Joy's process ran brand purpose, positioning, and core values/personality first, then customer-behavior research into a target audience profile, then messaging pillars — and only at the end did that chain get translated into visual identity (the hero banners, wording, and imagery). The banners were the output of that sequence, not the starting point.

Naming the real frameworks behind each step (researched and sourced 2026-08-30, adopted by Joy for public-facing language rather than generic marketing terms):
- **Brand purpose** — closest to Jean-Noël Kapferer's *Culture* facet in his Brand Identity Prism (the brand's origin story and values shaping its purpose).
- **Brand positioning** — the final stage of the standard **STP model** (Segmentation → Targeting → Positioning).
- **Core values** — industry term **brand pillars**: the 3-5 foundational themes a brand's identity keeps returning to.
- **Brand personality** — Jennifer Aaker's 5-dimension framework (Journal of Marketing Research, 1997): Sincerity, Excitement, Competence, Sophistication, Ruggedness — the real academic reference for how tone (e.g. "DAMN GOOD," "100% Plant-Based") gets chosen.
- **Customer-behavior research → target audience profile** — market **segmentation** (demographic/geographic/psychographic/behavioral, the "S" in STP) followed by **targeting**.
- **Messaging pillars** — standard term, unchanged: the 3-5 must-share messages content keeps coming back to.
- **Visual identity translation** — Kapferer's *Physique* facet: the visible/tangible design elements that differentiate a brand, the step that comes after purpose/positioning/personality/values, not before.

## Competitor research behind the banners

5 competitors, chosen specifically because they matched Easy Flux's exact market — direct compostable/eco-packaging competitors, not adjacent categories. Studied per competitor: social media presence, website design, campaign messaging, and product quality. The named framework for what this kind of B2B competitor comparison is actually measuring is Bain & Company/HBR's **B2B Elements of Value** (40 elements across 5 tiers: table stakes, functional, ease of doing business, individual, inspirational) — real cited finding behind why this comparison basis matters: vendors excelling in 6+ elements see 60% higher NPS and roughly double repeat-purchase intent (43% vs 21%) versus vendors excelling in fewer.

## Tools and process, used live during the internship (Apr-Jun 2025)

Claude Code was used to capture real-time competitor data and analyze it, storing results in a vector DB. Canva, Adobe, and Playwright were reached via API/MCP integration for the design-output side. Tavily API and Firecrawl API handled scraping of competitor and product/industry data online, feeding the same decision pipeline. Colors, copy/wording, and the characters used in AI-generated imagery were all treated as outputs of this data pipeline, not independent aesthetic choices. These paid tiers/credits (Tavily, Firecrawl, Canva, Adobe) were company-funded.

**Reconciling this against the Listings sub-project's "no budget for paid tools" line (above):** that statement is scoped specifically to the listings/SEO-keyword-tool decision (the SEMrush/Moz free-tier choice) — it is not a blanket claim about the whole internship, and does not contradict branding's company-funded tool usage. This scoping is recorded privately here; the already-published Listings content is left untouched, per Joy's explicit call (2026-08-30).

Separately, the report-building tool stack — LaTeX, Python scripts, MathJax/mathtex, PDF-builder tools, visual/design tools — was confirmed the same across both the real 2025 internship deliverables and the 2026 case-study documentation process; not an anachronism in either direction.

## Terminology precedent (cross-reference, not a correction here)

The "conjoint analysis" → "correlation analysis" self-correction described in the Listings section above belongs to Listings specifically (scraped competitor data, no real respondents). The Pricing section's conjoint analysis is genuine (a real 480-respondent OpinionX survey) and needed no correction. Branding's concept-glossary mapping above is a new naming exercise, not a correction of a prior wrong claim.

## Competitor-naming policy (locked, applies beyond this sub-project)

Joy's explicit call (2026-08-30): no competitor brand names appear in any public content, ever, regardless of what's known privately. This also binds the Pricing sub-project's reserved M1 content — if a future `easy-flux-market-strategy` project is ever built from that source deck, the named competitors it contains (Bharat Compostable, Beko) stay private-only; they must not surface publicly there either.

## The redo-as-internship-history request — declined, then resolved differently

Joy asked whether the competitor-benchmarking analysis could be redone now (2026) and presented as if it were the internship's original findings, since the surviving working files (like the Listings SQLite database) no longer exist. This was declined: presenting a fresh 2026 reconstruction as recovered 2025 internship work would be fabricating professional history, not a data-backed record. The agreed alternative — build any reconstruction as an explicitly dated **2026 methodology demonstration**, labeled as showing capability/approach rather than the literal recovered artifact.

That question was later substantially resolved a different way: real source material survived after all (see below), meaning most of what would have needed "reconstruction" didn't need reconstructing — it already existed as real, verifiable 2025 output.

## Live re-verification, 2026-08-30 (direct browser check, not recalled from memory)

Confirmed still live and unchanged: the "100% Plant-Based"/"Cheaper than plastic" hero text, the ISO 9001/14001/OHSAS 18001/IAF certification row, the "DAMN GOOD" banner, and the logo alt-text anomaly. Nav structure confirmed exactly 5 pages (Home + Garbage Bags + Carry Bags + Straws + Poop Bags), matching Round 1.

Two pieces of real copy not previously captured:
- Mission-statement banner, exact text: "NO COMPROMISE ON STRENGTH. NO FOOTPRINT LEFT BEHIND."
- A second tagline banner: "We Obsess Over the details."

**Poop Bags, clarified:** the underlying Amazon listing never went live, for a reason Joy didn't specify and that isn't guessed here. Independently corroborated by the live check: the Poop Bags page carries real dog-themed creative ("Flush Your Guilt, Not Plastic," "Scoop Like a Pro, Planet Like a Hero," "Odor & Contents Stay Inside") but its own product carousel fills with unrelated Easy Flux products, since no poop-bag SKU ever existed to populate it.

## Source-material catalog — 20 real files reviewed 2026-08-30 (8 downloaded A+/product images, 12 live-storefront screenshots)

Joy gathered these into `careers\linkedin-profile\projects\amazon-branding-easy-flux\source-material\`. All real, verified, dated assets — not reconstructed, not recalled from memory. This turned out to be the key fact that resolved most of the redo-as-history question above: the actual finished brand-voice output survived even though the competitor-benchmarking working files didn't, so the case study's evidence section could be built from real dated artifacts rather than needing any reconstruction.

Real, distinctive brand voice confirmed directly from the files — culturally specific Indian humor stacked on hard certifications, not generic "eco" language:
- About Us: "India's OG compostable warriors. Turning cornstarch into CPCB-certified bags/films that disappear in 180 days. Rajasthan's first, 1500 MT/year strong, killing plastic with IS17088-compliant swag."
- Mission: "To promote sustainable development by delivering certified compostable and biodegradable alternatives to conventional petro-based plastics." — Easy Flux Polymers Pvt. Ltd.
- Vision (not previously captured): "To redefine packaging in India by making compostable products the new standard- where every bag, film, and straw returns to the earth, leaving zero trace."
- "Corn you eat? We make bags that disappear!" / "No green lies. Our products match plastic's performance- without the 500-year hangover. Our motto? 'Nature First'"
- "100% biodegradable compostable Kitchen Trash Bags — From chai leaves to coconut shells, fish bones to festival glitter, and last night's biryani leftovers- our bags does the work then quietly returns to the earth. Tension nahi, trash hai."
- "Our bags can survive: Safai wala's throw, Street dog's investigation -it's Swachh Bharat approved." (an honest tension worth naming: "Swachh Bharat approved" is a program reference, not a formal certification, on a page otherwise dense with real ones — CPCB, ISO, CIPET)
- A real comparison infographic quantifies the core claim: plastic bags 300 years to break down, generic biodegradable 100 years, Easy Flux 0.5 years.

Full 20-file catalog with exact transcribed copy lives in `amazon-branding-easy-flux\drill-answers.md`, not duplicated in full here.

## Citations confirmed for the case study (10 total, all reviewed and approved by Joy 2026-08-30)

Five framework/concept sources (Aaker, Kapferer via secondary sources, Bain B2B EOV, and two eco-label/purchase-intent papers — see the concept glossary above for the framework mapping and links) plus five market-context sources added later for the "Industry Context" material: IRON Creative (Amazon A+ Content ROI stats), IMARC Group and Ken Research (India sustainable/biodegradable packaging market size), Acumen Packaging (green-brand consumer preference stats), and Monocle (2026 D2C localization/humor trend — used specifically to validate the "Tension nahi, trash hai" panel as an on-trend choice, not a personal flourish). Full links in `drill-answers.md` and in the PDF's own Sources section.

## The case-study PDF — built, then substantially revised, 2026-08-30

`media\amazon-brand-storefront-strategy.qmd` / `.pdf`, built via Quarto/XeLaTeX (TinyTeX installed fresh for this; FontAwesome5 icons produced broken glyphs on this environment under both lualatex and xelatex, so decorative section icons were dropped in favor of plain-text headings — a real toolchain bug hit and worked around, not a design choice).

Went through three real revision passes based on Joy's direct feedback, each one substantive:
1. **Market-trend research folded in, then rebalanced.** A first pass added a standalone "Industry Context" section with five market-trend citations. Joy's feedback: the PDF had "changed a lot," had "lot of white spaces," and didn't center what he'd actually worked on. Both were real bugs — the white space came from LaTeX `[H]`-forced figure floats each claiming a full page; the imbalance came from a standalone theory section pushing the real work (ten real storefront images) further down the document. Fixed by converting every image to a non-floating, continuously-flowing layout, and dissolving the standalone section — folding each market stat directly into the specific panel or claim it actually supports instead of a preamble lecture.
2. **Honesty audit, prompted by Joy directly asking "does this qualify as a case study, or does it read as a 'what could have happened' POV?"** Real audit found three issues, all fixed: (a) the logo-sourcing overclaim described above; (b) Competitor Benchmarking described a method with no disclosure that its specific findings don't survive — added the same honesty caveat already given to Honest Limitations elsewhere in the doc; (c) most importantly, added an explicit paragraph distinguishing the ten real 2025 images from the per-panel Branding/Marketing/B2B2C analysis, which is **2026 retrospective analysis** applying named frameworks to finished artifacts — not a transcript of Joy's actual panel-by-panel reasoning at the time, since no such decision log survives.
3. **Data-flow architecture diagram, built per Joy's request** for "the data flow mechanism from basics" with real branches identified for his specific work, "brought in the n8n way of showing." Built as a two-branch automation-canvas diagram (not a reconstruction of specific competitor findings, which still don't survive — explicitly disclaimed in the same section):
   - **Intelligence branch:** Tavily API + Firecrawl API (two parallel scrapers, merging) → Claude Code (clean/structure) → Vector DB (store) → 4-way split into the same dimensions the benchmark measured (social/website/campaign/product-quality, kept differentiated) → Analysis (scored vs. B2B Elements of Value) → Decision input
   - **Execution branch:** Decision input → Canva + Adobe (two parallel design tracks, merging) → Playwright (browser automation → Store Builder publish) → Live storefront
   
   First draft had a real bug — Canva and Adobe nodes overlapped (1.8cm spacing on 2.6cm-wide boxes) — fixed by widening to 3.4cm center-to-center spacing.

Final PDF: 10 pages, all 10 real images with three-lens dissections, the data-flow diagram, Honest Limitations, Skills Demonstrated, and a Sources section citing all 10 confirmed papers. Deliberately does NOT scrub the "Easy Flux" name/logo, unlike the other two case-study PDFs — the embedded images are literal screenshots of the real storefront, so scrubbing would mean losing the images themselves. Noted openly in the PDF's own disclaimer box, and justified since the brand is already public via the "Associated with Easy Flux Polymers" link on the other two live LinkedIn Projects.

## What this feeds into

This narrative section is the source for `careers\linkedin-profile\projects\amazon-branding-easy-flux\media\amazon-brand-storefront-strategy.pdf` (built 2026-08-30, described above) and the live Amazon Branding LinkedIn Project entry, published 2026-08-30 (project ID 1370027050, verified directly) — Joy made the final calls on company association (yes, associated with Easy Flux Polymers Pvt Ltd), dates (Apr 2025 – Jun 2025), and the Result-line wording himself, without Claude's involvement in those specific decisions.

---

# B2B Field Sales Sub-Project (synced 2026-08-31, drilling and drafting complete — marked done by Joy)

Source: `careers\linkedin-profile\projects\b2b-field-sales-easy-flux\drill-answers.md`. Same internship, but Month 1 — before the Amazon Seller Central work (Listings/Pricing/Branding, all Month 2) began. Case-study framing confirmed: **sales enablement / relationship-building.**

## The mechanism

Easy Flux held an 800-prospect list across Udaipur, spanning all of the company's confirmed B2B sectors — retail, textile, hotel, healthcare, automobile, electronics, and government — not limited to hospitality/retail as an early pass at this capture briefly implied before Joy corrected it. Working as a two-person intern team (not solo, no formal division of roles between the two), Joy would bring sample products and a testing kit to a prospect, physically demonstrate/prove the products were biodegradable, then deliver a sales pitch — a cold pitch introducing the company, the product, and the solution it offers.

**Corrected in Round 2:** the list itself contains existing Easy Flux customers as well as new prospects, but Joy personally only worked new prospects, cold-pitching every one — existing customers on the list were never approached by him. An earlier pass at this capture said "both existing and new" were covered, which overstated it.

Real onboarding preceded the fieldwork — trained at the Easy Flux office on the product itself and on what happens at the factory. This is a genuine contrast with Month 2's Amazon work, which had no handover and was entirely self-taught.

The specific demo/testing-kit method (compost test, water-dissolution, burn test, etc.) and the exact narrower date range within Month 1 both remain unspecified — Joy's own call (2026-08-30): not important enough to chase down right now. Parked, not dropped, in case the eventual case study needs the detail.

## Cadence, tracking, and pricing

At least two prospect contacts were met daily, with follow-up meetings set as needed. No formal sales pipeline existed — the company itself had no built-in pipeline-tracking mechanism, not a gap in Joy's own process. Tracking ran through spreadsheets and call logs, not a CRM.

Pricing was never quoted by Joy or the field team directly — once a prospect showed interest, pricing was handled by the company director. This was the standing process during Month 1 itself, which resolves a real question worth checking: this sub-project has **no chronological or substantive connection** to the separate Pricing sub-project's cost-floor/willingness-to-pay work, which came later, in Month 2, and was Joy's own independent analysis. Different people, different timing, different purpose — not two versions of the same pricing story.

## Funnel numbers — real, but flagged as recollection, not verified

Joy confirmed directly these are recalled from memory, not pulled from the surviving tracking spreadsheet — same status as the Listings sub-project's "~24 SKUs" figure. Not to be presented publicly as precisely-sourced hard data; frame as Joy's own recollection of the funnel shape if used at all.

- List: 800 prospects
- Contacted: ~150 (~19% of list) — the only figure explicitly flagged as approximate by Joy himself
- Meetings set: 22 (~15% of contacted)
- Samples requested: 13 (~59% of meetings — the strongest conversion step in the funnel)
- Orders placed: 2 (~15% of samples requested; ~9% of meetings; ~1% of contacted overall)

## The real transferable outcome

No specific mistake or difficulty was flagged for this sub-project (same honest-gap pattern as Branding's Round 1, where none existed either). Instead, Joy named a genuine, confirmed benefit: field sales built real, ground-level understanding of what customers actually want and who the ideal customer actually is. This carried forward into the Month 2 Amazon/digital-marketing work — but Joy confirmed directly (asked explicitly) that there is **no specific, traceable link** between a particular field-sales insight and a particular Month 2 decision (a specific banner, keyword, or messaging pillar). The connection is real but general — a transfer of understanding, not a documented causal chain — and is not to be overstated into something more specific than it actually is.

## No concrete anecdote available

Asked directly for one specific, describable example among the 2 real orders (without naming the actual client) — Joy declined. Not pushed further; no anecdote exists in this capture as of 2026-08-30.

## Concept glossary and benchmarks — adopted 2026-08-30

Same treatment as Branding's Aaker/Kapferer/STP/Bain glossary — naming what was actually done with real terminology and real comparison data, adopted for whenever a public case study gets built here:

- **Pitch structure:** the cold pitch (intro to company → product → the solution it offers, then physical proof) matches the standard B2B "cold pitch" category, followed by what practitioners call a "demo pitch" — a guided product story built around the prospect's specific use case. The biodegradability demonstration is the "Proof" step in the common Hook → Problem → Insight → Proof → Ask cold-pitch structure.
- **Why the physical demo specifically mattered:** real research shows eco-conscious sellers combat greenwashing skepticism specifically through live physical demonstrations that let a buyer verify eco-claims firsthand — "something a website simply cannot replicate." A genuinely B2B-specific study exists on purchasing managers' susceptibility to greenwashing (not just general consumers), directly relevant since Easy Flux's prospects were purchasing decision-makers at hotels, retail, and the other covered sectors.
- **Funnel benchmark comparison, honestly caveated:** real 2026 cold-calling benchmarks put average cold-call-to-meeting conversion at ~2.5% (about 1 per 40 dials), top performers at 5-8%. Joy's own recalled contacted-to-meeting rate (22/150 ≈ 14.7%) sits well above that — but this compares in-person field cold-pitching against phone-based cold-calling, a different channel, so it's framed honestly as "a different channel that structurally converts differently," not as beating the benchmark. Full source links in `drill-answers.md`.

## Public draft and case-study PDF — built 2026-08-30

`public-draft.md` is complete: project name "B2B Field Sales — Cold Outreach & Relationship Building," STAR description with the funnel numbers included (hedged as "roughly"/"about," never stated as precise), skills list checked against real 2026 recruiter-priority research (B2B Sales, Lead Qualification, Client Relationship Management, Product Demonstration, Business Communication), dates set to Apr 2025 – Jun 2025 and Associated with Easy Flux Polymers Pvt Ltd, both matching the other three sub-projects' convention.

The case-study PDF (`media\b2b-field-sales-cold-outreach.pdf`, 3 pages) is built: Strategic Context, the Hook/Problem/Insight/Proof/Ask pitch-structure framing, the greenwashing-skepticism research (including the B2B-specific purchasing-managers study), a funnel diagram (800→150→22→13→2, explicitly not-to-scale), the honest benchmark comparison against real cold-calling conversion data, Honest Limitations, the general (not specific) Connection to Month 2, and Skills Demonstrated.

## Status — marked done by Joy (2026-08-31)

Drilling (Round 1 + Round 2), public draft, and case-study PDF are all complete. **Joy's explicit call (2026-08-31): this sub-project is NOT going on LinkedIn.** Unlike the other three Easy Flux sub-projects, there is no live-publish step for this one — the capture stays as a complete, private/internal record only. Not to be treated as an open item pending publication.

Round 1 and Round 2 are complete, the concept glossary is adopted, and both `public-draft.md` and the case-study PDF are built as of 2026-08-30. Not yet published to LinkedIn — that step is still pending, same as the drafting-then-publish sequence followed for the other three sub-projects.
