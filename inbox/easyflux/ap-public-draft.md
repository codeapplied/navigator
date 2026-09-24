# Amazon Pricing — Easy Flux Polymers — LinkedIn Project draft
# Public-safe version. All content is real internship work (Apr-Jun 2025) — no course/coursework
# framing anywhere here, per Joy's direct correction (the source document happens to also have been
# reused for an MBA course submission, but that is not part of this project's story).

Status: **PUBLISHED to LinkedIn (2026-08-29)** — verified live via direct page check

## Live, as actually posted (verified 2026-08-29)
- Project list page: https://www.linkedin.com/in/joypalnavaneeth/details/projects/ (project ID 1273653336)
- Title, dates (Apr 2025 – Jun 2025), and description all match this draft exactly
- **Associated with Easy Flux Polymers Pvt Ltd**
- **Skills tag shows 6 total**: "Market Research, Data Analysis, +4 skills" — not an exact match to the 5 locked here, same LinkedIn normalization pattern seen on the other two projects
- **Media — 2 items live**: (1) "Case Study — Amazon Pricing Strategy & WTP Research" (our built PDF), (2) "pricing stratergy" [sic] — the raw, unscrubbed source deck (`easyflux-pricing-analysis-source.pdf`). Joy's explicit call (2026-08-29): publishing the raw deck is fine, despite it exposing the SIEP/course cover slide and the M1 content reserved for a future `easy-flux-market-strategy` project — not to be treated as a mistake

## Project name
Amazon Pricing Strategy — Cost Modeling & Willingness-to-Pay Research

## Description (STAR format, matching the convention set by amazon-listings-easy-flux and pla-lattice-3d-printing)

**Situation:** A B2B compostable-packaging manufacturer needed a defensible price for its Amazon catalog — one grounded in more than fee arithmetic. There was no pricing team, no existing study, and no template to work from.

**Task:** Own pricing end to end: build a real cost floor across every fee and cost line the business actually carried, then find out what customers would actually pay for the product's real differentiators, rather than pricing on cost assumptions alone.

**Action:** I built a full cost-plus model covering Amazon's own referral fee, closing fee, and GST, plus packing, transport, manufacturing cost, and real advertising spend across Amazon campaigns and Instagram — to set an accurate price floor. I then independently designed and ran a willingness-to-pay study (conjoint analysis, 480 real respondents via OpinionX) testing which attributes — price, pack size, eco-certification, leak-proof guarantee, packaging type, brand recognition — actually drove purchase choice, and ran a regression analysis (R²=0.45) to translate that into demand and pricing-strategy recommendations.

**Result:** The pricing went live on the real catalog, anchored to a real cost floor and informed by genuine willingness-to-pay evidence rather than assumption. I attempted a live A/B test to validate it further, but ran out of time in the internship to reach a conclusive result from it — certification turned out to matter far more to purchase choice than eco-friendly packaging itself, a real, counter-intuitive finding the data surfaced rather than confirmed. The honest gap I found: the cost-plus mechanics alone couldn't model how margins would actually behave at different volumes — a real, well-recognized distinction between static pricing and the volume-dependent economics real pricing strategy has to solve, and the clearest thing I'd build out further next.

Note: bold labels are markdown for reading here — paste into LinkedIn as plain "Situation:" etc. labels, same convention as the other projects.

## Skills to tag (draft)
- Pricing Strategy
- Market Research
- Data Analysis
- Financial Modeling
- Strategic Thinking

## Dates
Apr 2025 – Jun 2025 (internship window — matches amazon-listings-easy-flux; pricing work was not confined to a narrower sub-window, per the static/set-once nature confirmed by Joy)

## Market-trend grounding for this framing (background research, 2026-08-29)
- Simon-Kucher explicitly frames combining a cost floor with willingness-to-pay research as the sophisticated pricing move — cost-plus alone "leaves money on the table," while value-based/WTP pricing finds the ceiling. This project's two-model structure (real cost floor + real WTP study) matches that practitioner framing directly, not a stretch.
- Practitioner guidance (Umbrex, GLG) frames conjoint analysis credibly as "measuring which attributes drive purchase choice to inform pricing," not as a bare statistical flex — the description above follows that: what was measured, and what decision it informed, not just naming the method.
- Sample size (480) and an honestly-reported, moderate R² (0.45, not an inflated "near-perfect" figure) are themselves credibility signals per pricing-research practitioner sources — kept as real to avoid inviting the "does this actually work" push back.
- The "cost mechanics vs. economies of scale" self-assessment maps directly onto a real, named concept (fixed-cost absorption/unit economics at scale) — not a vague admission. Worth keeping this framing precise in the case study rather than softening it into generic "I learned a lot."
- Full research agent report available in this session if deeper sourcing is needed later.

## Media
- [x] Case study PDF built and rendered — `media\amazon-pricing-cost-modeling-wtp-research.qmd`/`.pdf` (4 pages): same visual style as the other two projects. Real bug found and fixed: the default Latin Modern font has no ₹ glyph (rendered as missing-character boxes) — switched to `\setmainfont{Arial}`, matching the font already proven to work in this pipeline for the master CV. Includes: real fee-breakdown table (4 pack sizes), real attribute/levels table (what the conjoint study actually tested), a real attribute-importance bar chart (`charts\attribute_importance.pdf`, sourced from the deck's own importance-% table), Outcomes section (pricing went live, A/B test attempted but time-constrained), and a "Benchmarked Against Published Research" section citing Khattak et al. (2024) — the real WTP paper Joy referenced during the internship.
- [x] Reference paper moved into the project — `media\khattak-et-al-2024-wtp-biodegradable-bags-peshawar.pdf`

## Still open
- Final skills list confirmation
- Scope decision locked — see `drill-answers.md`: stays narrow to pricing; M1 market/competitor/company-strategy content reserved for a future `easy-flux-market-strategy` project
