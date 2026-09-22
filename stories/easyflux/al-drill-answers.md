# Amazon Product Listings — Easy Flux Polymers
# Drill capture — full detail, private (source for one-way sync into careers\job-search\experience\)

Role: Business Development Intern, Easy Flux Polymers Pvt Ltd (Apr-Jun 2025)
This project covers: month 2 of the internship — Amazon Seller Central listings work
Ownership: solo, no team

## Drill Q&A — Round 1

1. Account setup: Seller account already existed (company-owned), Joy did not set it up — was given credentials, worked within an existing account.
2. Listing volume: SKU count not yet known — to be pulled from the live listings later. Method was bulk upload, NOT manual one-by-one entry.
3. Listing content ownership: everything — titles, bullets/descriptions, images, backend keywords all personally owned. (Follow-up needed: image sourcing/creation method, exact bulk-upload mechanism.)
4. Fulfillment: FBA and Easy Ship both used — decision already made before Joy's involvement (not his call).
5. Listing types: both A+ Content and plain listings used.
6. Pricing: built own pricing logic (not Amazon's native Automate Pricing tool as-is) — process not yet detailed.
7. Compliance: CPCB/ISO compostable-labeling requirements DID come up, and were put on listings where necessary — specifics not yet detailed.
8. Tools: keyword research tools + spreadsheets used — specific tool names not yet given.
9. Outcomes: brand image improved, new listings went live, ranking/visibility improved (live listings still up — real data can be pulled). Sales impact unknown — internship ended before results were visible.

## Drill Q&A — Round 2

1. Bulk upload: Seller Central's native flat-file template (Inventory → Add Products via Upload) — confirmed, matches standard Amazon India mechanism.
2. Images: Joy created them himself, using Canva + Claude (AI-assisted).
3. A+ Content: built himself.
4. Pricing logic: OUT OF SCOPE for this project — split into a separate project, `amazon-pricing-easy-flux` (see linkedin-profile\projects\README.md). Not to be drilled here.
5. Compliance labeling (CPCB cert / ISO 17088 claims): the certification data/text was HANDED to Joy (not sourced by him) — he applied it to listings where necessary. Confirmed for real on the live listings (see below).
6. Keyword research: no paid/pro tools — competitor listing analysis + free tiers of SEMrush, Moz, Amazon's own keyword tool, and Ubersuggest.
7. Live listings shared by Joy — real, publicly verifiable Amazon.in URLs (not company-confidential, public consumer listings):
   - Brand store: https://www.amazon.in/stores/EasyFlux/page/FEA3B840-C465-430B-97D8-C951888C7FC0 (page didn't render full content on fetch — revisit)
   - Product 1: Blue Garbage Bags, ASIN B0F6ZK5R8D — https://www.amazon.in/Easy-Flux-Blue-Garbage-Bags-Multipurpose/dp/B0F6ZK5R8D
   - Product 2: Eco-Friendly Drinking Straws, ASIN B0F6YPSPM5 — https://www.amazon.in/EasyFlux-Eco-Friendly-Premium-Drinking-Straws/dp/B0F6YPSPM5
   - Product 3: Biodegradable Compostable Carry Bags, ASIN B0822QSNQB — https://www.amazon.in/Easy-Flux-Biodegradable-Compostable-Polymers-Carry/dp/B0822QSNQB
   - Variation axes confirmed live: bundle quantity (3/5/7 packs) and size — not every product has both axes.

## Real listing data pulled (2026-08-26, via live Amazon.in pages)

**Product 1 — Blue Garbage Bags (B0F6ZK5R8D)**
- Title: "Blue Garbage Bags - Certified Compostable | 105 bags (Pack of 7) | Medium(M)-19x21 | For Dry & Wet waste- Multipurpose | Strong and Durable Dustbin/Trash Leakproof Bags"
- Bundle variants: 3-pack (₹230), 5-pack (₹280), 7-pack (₹390) — 1 size only (Medium 19x21) → 3 SKUs
- Compliance bullet (live, verbatim): "ECO-CONSCIOUS DESIGN: Made from natural cornstarch and certified by CPCB, these biodegradable garbage bags decompose naturally- perfect for reducing plastic waste"
- Material: PLA, Net Quantity 15 Count (per unit), Capacity 50 Cubic Inches

**Product 2 — Eco-Friendly Drinking Straws (B0F6YPSPM5)**
- Title: "EasyFlux Eco-Friendly Premium Drinking Straws 150 PCS (Pack of 3) - 100% Biodegradable | Non-Bendable White, 8\" Long, 8 mm | 50 Per Pack | Juices, Smoothies, Cocktails, House Parties, Cafe, Hotels"
- Bundle variants: 3/5/7 packs × size variants: 6mm (Small) / 8mm (Medium) → up to 6 SKUs
- Compliance bullet (live, verbatim): "Originating from Nature: our products are petrochemical-free, contain no microplastics, and produce no pollution. They are made of PLA and modified corn starch, and meet the IS/ISO 17088 standards. Compared to traditional plastics, this material reduces CO2 emissions by 60%"
- FLAG: this listing's last 3 bullets are copy-pasted verbatim from the Garbage Bags listing, including the phrase "Biodegradable Compostable Garbage Bags" on a drinking-straws product — a real content error still live on the page. Worth telling Joy directly, not silently noting.

**Product 3 — Biodegradable Compostable Carry Bags (B0822QSNQB)**
- Title: "Easy-Flux Eco-Friendly Compostable Corn-Starch Carry Bag | Biodegradable Carry Bags for Multi-Purpose Use | White Polythene Replacement, 13 x 16, Pack of 60, Bulk Disposable Solution for Shops"
- No variation selector found — single SKU (fixed Pack of 60)
- Compliance bullet (live, verbatim): "Certified Eco-Friendly Bags: Approved by the CPCB (Central Pollution Control Board) and manufactured as per IS/ISO 17088 standards, these multi purpose eco carry bag meet stringent quality and environmental safety requirements."

**Running SKU count (from these 3 parent listings only):** at least 3 + up to 6 + 1 = 10 SKUs. Brand store page didn't render full catalog (JS-heavy, needs retry) — may be more products beyond these 3.

## Correction (2026-08-26): full catalog scope

Joy confirmed 4 product categories, not 3 — Garbage Bags, Carry Bags, Straws, **Poop Bags**. Storefront also shows color variants (Blue/Black garbage bags), a scented variant, a second Carry Bag size (16x20), Transparent Grocery bags, and Gusset bags — Joy confirmed he added all of these himself, none were someone else's work added later.

## WASTE_BAG.xlsm — Amazon bulk-upload flat file (checked 2026-08-26)

Joy downloaded this fresh today from Seller Central (not an old saved copy — no historical raw multi-row data survived from a year ago). It's the real category-specific ("WASTE_BAG") bulk-upload template, 266 columns, matching the "Inventory → Add Products via Upload" mechanism confirmed earlier. One real data row (row 7) was pre-filled by Amazon as an example, reflecting one of Joy's actual live SKUs — not template placeholder data (row 6 is Amazon's own generic placeholder, "Adidas Blue Sneakers"/"Sony").

Confirmed from that real row:
- A 5th distinct garbage-bag SKU not seen before: **Scented Blue Garbage Bags, Medium, 45 pcs (Pack of 3), 19"x21"**, SKU `4M-K1V0-91UR`, ASIN `B0F66W7KWS`
- Fulfillment Channel Code: `AMAZON_IN` (i.e. FBA) — matches Joy's answer
- Item Condition: New
- Product Description + Bullet Point 1 text match verbatim what's live on the Garbage Bags listing page — confirms the flat-file IS the real mechanism behind what's published, not a separate draft process

## Learning context (2026-08-26)

Confirmed: no original working files survive — Joy handed everything over at the end of the internship, and the WASTE_BAG.xlsm above is a fresh re-download, not archived work.

Important Capabilities-layer detail: Joy taught himself the entire bulk-upload flat-file process (266-column Amazon template, category-specific attributes, variation themes) — no mentor, no handover training, self-directed learning under a solo constraint. Genuinely relevant given "proof of work matters in my field" — this is a real, provable self-teaching capability, not just execution.

## Round 3 answers (2026-08-26)

1. Poop Bags: never actually listed as a product — Joy only built the brand-store category page for it, no live SKUs exist under it. NOTE: this is storefront/brand-page work, not listings work — belongs under `amazon-branding-easy-flux`, not this project. Flagged, not moved yet (that project hasn't started).
2. Straws listing copy-paste error (reused Garbage Bags bullet text verbatim, including "Garbage Bags" wording on a Straws product): confirmed — Joy's own mistake, still live a year later.
3. **Media/Proof-of-Work — important ownership correction:** screenshots of the live Amazon listings themselves are NOT usable as public Proof of Work — the product content, photography, and storefront now belong to the company, even though Joy built them. This matches the standing no-company-data rule, extended to visual assets, not just text. What Joy DOES want to show publicly is the backend PROCESS — how he actually did the work — not the company-owned end product.

This changes the media plan: no listing/storefront screenshots in the public draft. Proof-of-Work media needs to be something Joy owns the rights to — e.g. his own process write-up, a genericized workflow description, or a self-made diagram of the method — not captures of Easy Flux's live commercial content.

## Round 4 — Data-backed listing-decision methodology (2026-08-26)

Every listing parameter (title confirmed as the worked example; scope of other elements — bullets, keywords — not yet confirmed as going through the same depth) went through a data-backed decision process, not intuition:

1. **Data collection:** captured competitor data across multiple tools (SEMrush, Moz, Amazon's native keyword tool, Ubersuggest) — title text, SEO/keyword signals, star rating, review count, and sales-proxy signals (Best Seller Rank, since real unit sales aren't visible to third parties).
2. **Structured storage:** used Claude Code to build and populate a database — one row per competitor listing.
3. **Analysis:** ran regression/correlation analysis on the structured dataset to find which title/keyword features associated with higher rating, more reviews, or better BSR. Joy initially said "conjoint analysis, regression" but was unsure of exact terms — dry-run reconstruction concluded regression/correlation is the defensible term; true conjoint analysis needs primary survey/choice data, which competitor-listing scraping doesn't produce. Joy confirmed this matches.
4. **Decision:** used the analysis to choose title keywords, structure, and lead claims.

**That database no longer exists** — handed over at end of internship, same as the working files generally. No artifact to recover, unlike the WASTE_BAG.xlsm template.

## Honest comparison to professional agency practice (researched 2026-08-26)

Real agency/practitioner sources confirm: competitor tracking + structuring that data to inform decisions (not guessing) IS standard professional practice — Joy's DB + regression approach is arguably a step deeper than most solo/freelancer guides describe (which mostly stop at spreadsheet tracking).

What full agency practice adds that Joy's approach didn't include:
- **Paid competitive-intelligence tools** (Helium 10, Jungle Scout, SellerApp) vs. Joy's free-tier general SEO tools (SEMrush, Moz, Ubersuggest)
- **Live A/B testing** via Amazon's "Manage Your Experiments" — testing real variants of an already-live listing against live traffic, needing 8-10 weeks of data. Joy's method was inferential (analyzing competitors' existing public signals pre-launch), not experimental (testing his own listing post-launch) — likely unavailable to him anyway, since new listings need traffic history to qualify, and a 2-month internship doesn't fit an 8-10 week test cycle.

**Honest framing for the case study:** the pre-launch inferential/analytical layer was real and went deeper than typical solo practice; the live-experimental layer (full agency parity) wasn't part of this work. State this plainly rather than implying full agency-level practice.

Sources: [SalesDuo](https://salesduo.com/blog/amazon-listing-optimization-agencies/), [Jungle Scout A/B testing](https://www.junglescout.com/resources/articles/amazon-ab-testing/), [Jungle Scout competitor analysis](https://www.junglescout.com/resources/articles/amazon-competitor-analysis/)

## Open item — pending (2026-08-26)

Case study now built around 4 real throughlines: data-backed decision-making under uncertainty, compliance-accuracy stakes, deliberate tool selection, new AI-driven data methods. Joy flagged a 5th angle — specific skills/habits he had to actively **unlearn** to do this well — but couldn't recall a concrete example on the spot. He'll provide it later; add into the case study once given, don't guess an example in the meantime.

## Technical reconstruction methodology (2026-08-26)

Joy explicitly authorized deeper technical reconstruction: "if i didnt mention it specifically, doesnt matter- you know the context. follow the flow and understand what would have happened." Applied to expand the case study's technical granularity — same dry-run method already validated for the regression-vs-conjoint-analysis question earlier.

**Reconstructed (plausible shape, confirmed-in-spirit by Joy's general patterns, NOT individually verified against a surviving artifact — the database itself no longer exists):**
- Claude Code pipeline mechanics: SEMrush/Moz CSV export (free-tier export is real, confirmed via product knowledge) + manual entry for Amazon's native tool/Ubersuggest (no free-tier bulk export, confirmed via product knowledge) → single SQLite table, one row per competitor listing → Python correlation pass → ranked keyword output reused across every SKU in a product line
- This SQLite + Python pattern matches Joy's OWN established tooling habits elsewhere in Nujoy (resume.db, tracker.db, experience.db all follow this exact pattern) — a reasonable, consistent inference, not an arbitrary guess

**Grounded in real confirmed data (not reconstructed):**
- `variation_theme` field mechanics: real value patterns confirmed from WASTE_BAG.xlsm's row-1 settings blob (e.g. `SIZE_NAME/ITEM_PACKAGE_QUANTITY`, `COLOR_NAME/ITEM_PACKAGE_QUANTITY`). Applied ITEM_PACKAGE_QUANTITY-only to Garbage Bags (matches the live page's single radiogroup observed earlier) and SIZE_NAME/ITEM_PACKAGE_QUANTITY to Straws (matches the live page's two radiogroups observed earlier) — inference from real observed UI behavior, not invented
- Compliance claim location: confirmed real from live-page bullet text captured earlier (Bullet Point 1 carries the CPCB/ISO claim) — the "must agree across bullets + description + any compliance field" framing is reasonable extrapolation of the accuracy requirement, not confirmed as Amazon's exact schema behavior
- Fulfillment Channel Code = `AMAZON_IN`, Item Condition = `New` — both directly confirmed from the real xlsm row 7

**If Joy corrects any reconstructed technical claim on read, treat as a real correction and fix — these are informed inference, not verified fact, despite reading confidently in the PDF per his explicit instruction to write it that way.**
