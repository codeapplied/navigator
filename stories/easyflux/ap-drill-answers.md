# Amazon Pricing — Easy Flux Polymers
# Drill capture — full detail, private (source for one-way sync into careers\job-search\experience\)

Role: Business Development Intern, Easy Flux Polymers Pvt Ltd (Apr-Jun 2025)
This project covers: pricing logic for the Amazon Seller Central catalog — split out from `amazon-listings-easy-flux` since pricing was a distinct decision process from title/content/compliance work.
Ownership: solo — Joy built and ran the pricing model himself; the business set real cost/floor constraints (see Round 1 Q2 below), it did not do the work.

## Already known (from amazon-listings-easy-flux drill-answers.md, not to be re-derived)
- Joy built his own pricing logic — explicitly NOT just using Amazon's native "Automate Pricing" repricer tool as-is.
- Same account/context as Listings: live Seller Central credentials handed over, no training, no mentor, no budget for paid tools, ~2-month internship window (Apr-Jun 2025).
- Same real product catalog: Blue Garbage Bags, Eco-Friendly Drinking Straws, Biodegradable Compostable Carry Bags (real ASINs/SKUs already verified in the Listings capture — reusable here, not to be re-verified from scratch).

## Real source document (private provenance only — 2026-08-29): easyflux-pricing-analysis-source.pdf

**This document's own cover framing ("SIEP," Milestones 1-3, a nominal group-project submission) is NOT to be used anywhere in the public-facing framing or the experience.db capture.** Joy's direct correction (2026-08-29): "ignore SIEP, nothing to do with course project submission. This is internship work and this goes into experience." The slide deck happens to be the physical source document, but the work it documents is 100% real Easy Flux internship work, solo, and should be captured and described purely as that — no course/coursework/group-project language anywhere downstream of this file.

**Authorship — confirmed directly by Joy (2026-08-29), not to be reopened:** the pricing work in this document originated solo at the Easy Flux internship, including the M3 conjoint survey and regression (run during the internship, not built afterward). Joy's own words: "whatever work I did at internship is something which I showed in the course project work. So everything is done by me in this even if it is shown that it is a group project." The nominal "group" contributed nothing.

**Real content found in the document, by milestone:**
- **M1** — Customer segmentation (Client/Buyer/Customer/Consumer/Peripheral Handler stakeholder map), a detailed B2B vs. B2C comparison table (primary driver, barriers, buying style, hidden friction, perceived value win), a competitor/regulatory-context analysis (India's single-use-plastic ban timeline 2002-2022, real enforcement-gap findings by state, named compostable competitors "Bharat Compostable" and "Beko"), and a company-strategy analysis (why B2B over B2C for now, what the company optimizes for/rejects).
- **M2** — A real, itemized Amazon fee breakdown for the actual "Easy-Flux Black Garbage Bags" listing across all 4 pack sizes (1/3/5/7-pack): base price, shipping charge (₹59.66 flat), closing fee, GST on closing fee, marketing cost (₹40 flat), referral fee (only charged on the 7-pack), referral fee GST, and a computed total — a genuine cost-structure/margin analysis, not just competitor price-matching. Also a 5-stage customer purchase-journey map (Discovery/Comparison/Purchase/Post-purchase/Advocacy) with what to track at each stage.
- **M3** — A real conjoint analysis study: survey built and run via OpinionX (real screenshots), 480 observations, attributes tested = price (₹15-30/pack), pack size (3/5/8/10), certification (CPCB Certified / "eco-friendly" claim / none), leak-proof guarantee (Y/N), packaging (eco-paper vs. plastic wrap), brand (known vs. local). Real regression output: R²=0.4548, Adjusted R²=0.4467; price coefficient -0.031 (p<0.001, highly significant — each ₹1 increase drops choice probability ~3.1%); CPCB certification +0.773 (the single largest effect, ~30% importance); leak-proof +0.173 (~23-24% importance); eco-paper packaging actually NEGATIVE (-0.156 to -0.032 depending on model) — consumers preferred plastic wrap over eco-paper packaging, a genuinely counter-intuitive finding; known brand also negative (-0.123 to -₹5.04) — local brand preferred over known brand. Includes a secondary methodology-comparison section (Tobit/CVM vs. Van Westendorp for willingness-to-pay estimation) and a comparative benchmark against a real published paper on Peshawar, Pakistan biodegradable-bag WTP. Ends with 3-year demand/revenue/pricing-strategy projections and GTM recommendations (premium eco-brand positioning, push 10-bag bundles, lead with "Certified Compostable"/"Leak-Proof Guaranteed" messaging).

## Resolved (2026-08-29)

Joy confirmed directly: the M3 conjoint survey (OpinionX, 480 observations) and its regression analysis were run DURING the internship, not built afterward for the course. This means the whole document — M1 strategy analysis, M2 real fee breakdown, M3 conjoint study/regression/GTM recommendations — reflects real work performed at Easy Flux Polymers, solo, later reused (by Joy alone) to satisfy an MBA course requirement. Not to be reopened.

## Drill Q&A — Round 1 (answered 2026-08-29)

1. **Static pricing.** Set once, not repriced/adjusted over the internship — no live repricing cadence.
2. **Constraints — a real, full cost-stack price floor**, not just Amazon's own fees. Inputs: Amazon's own charges (referral fee, closing fee, GST — matches the real M2 fee-breakdown table found in the source document), packing cost, transport cost, manufacturing ("making") charges, AND real marketing/ad spend — specifically Amazon campaign ad costs and Instagram ad costs. The "Marketing" line item seen in the source document's fee table represents this real ad spend, not a placeholder. Business-set floor inputs, Joy-built and Joy-run model.
3. **Real outcome — an honest, specific learning, not a polished claim:** basic pricing mechanics (the fee/cost-plus math) were not sufficient to build good revenue/demand projections. Understanding real economies of scale — how costs and margins actually shift with volume — was the deeper, harder thing that mattered and that Joy identified as the real gap. A genuine "here's what I learned I didn't fully understand yet" finding, not smoothed into false confidence.
4. **SIEP framing dropped entirely** — see the provenance note above. Not part of this capture's public or private framing beyond noting where the physical source file came from.

## Scope decision (2026-08-29) — locked

Joy confirmed: this project stays narrowly scoped to pricing (cost-floor model + WTP/conjoint study), matching its original split-out purpose. It does NOT expand to cover the source document's M1 content. The M1 material — customer segmentation (Client/Buyer/Customer/Consumer/Peripheral Handler map), B2B vs. B2C comparison, competitive/regulatory landscape (India's SUP ban timeline, named competitors Bharat Compostable/Beko), and company-strategy analysis (why B2B over B2C, what the company optimizes for/rejects) — is real, captured above, and reserved as source material for a SEPARATE future LinkedIn Project (a market/competitive-strategy project), not to be folded into this one. Same applies to M2's purchase-journey map and M3's 3-year demand/GTM projections — real, captured above, but out of scope for this project's public framing; `public-draft.md`'s STAR description correctly stays narrow to the cost-model + WTP-study work only.

## Real reference paper (2026-08-29): khattak-et-al-2024-wtp-biodegradable-bags-peshawar.pdf

Joy referenced this paper during the real internship work (it appears as a screenshot in the source deck's Peshawar comparison slide). Full citation confirmed by reading it: Khattak, M.S., Rafiq, M., Khattak, N.R., & Ullah, I. (2024). "Consumers' Willingness to Pay for Biodegradable Shopping Bags." *The Journal of Humanities and Social Sciences*, University of Peshawar, Vol. 32(2), 73-86.

Real method and findings: contingent valuation method (not conjoint), Tobit model with marginal analysis (censored regression, needed because some respondents had zero WTP), 360 face-to-face respondents across 3 Peshawar market areas. Average WTP: PKR 30-40 per biodegradable bag. Real, usable comparison points: income was NEGATIVELY correlated with marginal WTP (opposite of most prior literature, a finding the paper itself flags as unexpected); environmental sensitivity and knowledge of plastic's harms were the strongest positive drivers — marginal WTP rose from ~PKR 24-27 (no awareness/knowledge) to ~PKR 37-38 (has awareness/knowledge), a bigger swing than income produced; education had a statistically significant but practically negligible effect (~PKR 35 flat across all education levels). Demographic controls used: age, income, occupation, education, family size, marital status, gender, environmental sensitivity, knowledge, information — a broader demographic model than Joy's own conjoint study, which tested product attributes (price, certification, packaging, etc.) rather than respondent demographics.

**Key cross-study insight (2026-08-29):** Khattak et al.'s "environmental knowledge/sensitivity is the strongest positive WTP driver" finding directly parallels Joy's own strongest result — CPCB certification (a credible signal of real impact) driving purchase choice far more than eco-friendly packaging's surface appearance (which was actually negative). Two independent studies, different countries/methods, converging on the same real insight: credible signals of genuine impact move willingness to pay more than aesthetic "eco" cues. This is a stronger, more relevant parallel than the income-correlation finding, and now leads the case study's benchmark section.

## Round 2 answers (2026-08-29) — outcome and sample quality

- **Pricing went live.** The cost-floor-anchored pricing was actually implemented on the real Amazon listings, not just modeled.
- **A/B testing was attempted, not skipped.** Unlike the Amazon Listings sub-project (which never had the runway to attempt live A/B testing at all), pricing specifically DID attempt it — but ran into real time constraints during the 2-month internship and could not reach a conclusive decision from it before the internship ended. A real, honest "tried and ran out of time" finding, not a "never got to it."
- **Sample was real Amazon buyers.** The 480 conjoint respondents were real Amazon buyers, not a convenience sample (e.g., classmates/social network) — a genuine credibility strength, not just an assumed one.

## Media decision (2026-08-29) — locked

Joy uploaded the raw, unscrubbed source deck (`easyflux-pricing-analysis-source.pdf`) as a second live media item on the LinkedIn Project, titled "pricing stratergy." I flagged that this exposes content deliberately scoped out (the SIEP/course cover slide, the full M1 customer/competitor/company-strategy content reserved for the future `easy-flux-market-strategy` project). Joy's explicit call: the raw deck being public is fine — not to be reopened or treated as a mistake needing correction.

## Round 1 complete — ready for research + drafting
