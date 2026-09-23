# Resume Curation

Procedure for building a Selection (`resume/selection.ts`) targeted at one Job: which confirmed Experiences and Bullets make the cut, and why. Consult it *before* writing a Selection, not after — `check.ts` and `report.ts` only grade what the Selection already contains; neither one widens the search for you.

## 1. Requirements come from the posting, not a paraphrase

Read the Job posting itself and pull its stated requirements and responsibilities into a flat list of short phrases. A free-text description of the target audience ("tailor for an outbound sales role") is not a substitute — it gives `report.ts`'s requirement mapping nothing to classify against, and the report comes back empty.

Done when every requirement/responsibility line from the posting is its own list item.

## 2. Survey every confirmed Experience and Attribute before choosing

Query `builder_experience` and `builder_attribute` in full — not only the entries that look obviously relevant. Read `portfolio/portfolio.md` first if you haven't this session.

Done when every confirmed `experience_id` and `attribute_id` has actually been read this build, not recalled from a prior one.

## 3. Map each requirement: direct, adjacent, or Gap

Check each requirement from step 1 against the full survey from step 2 — not just the Experiences you're already leaning toward. Classify the way `report.ts` does: direct (a Bullet or Fact shares real substance), adjacent (related but not a strong match), or Gap (CONTEXT.md: "a requirement of a Job that no Fact supports").

Write every classification into the Selection itself: covered requirements as `assessment` entries, uncovered ones as `gaps`. A requirement you decided about but didn't record is indistinguishable, to `check.ts`'s report, from one you never considered.

## 4. Prefer the least-hedged Fact when two could make the same point

When more than one confirmed Fact could support a requirement, prefer whichever carries fewer `check.ts` cautions — fewer claim-limit flags, no recalled/approximate numbers, no shared-credit caveats — over one that's superficially closer in wording but needs several qualifiers to say safely. A confidently stated adjacent match reads stronger than a heavily hedged direct one.

## 5. The Skills section has no seam yet

`render.ts` can't populate Skills from real Portfolio data (issue #56). Don't hand-write a workaround for one build — leave it out and let it show as a Gap like any other unmet requirement.
