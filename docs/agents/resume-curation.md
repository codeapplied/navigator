# Resume Curation

How to build a Selection — no code checks any of this anymore. Everything `check.ts`/`report.ts`/`render.ts`/`build-log.ts` used to enforce mechanically is now your own judgement, every build, from scratch. Treat a Resume as the job seeker's first pitch: it must be honest — CONTEXT.md's Fact, Gap and Claim limit definitions still bind exactly as they did when code enforced them — and it must be convincing enough that the reader wants the next conversation.

## 1. Research this Job specifically

Dispatch parallel research on: what this company actually does and how a role like this one likely gets screened; what wins for this function and seniority level generally (structure, tone, what a screener scans for first). Cross-check at least two independent sources per question — a single source's framing, repeated back, isn't research.

Done when you can say, in your own words, what this specific hiring pipeline is likely optimizing for — not just what the posting literally asked for.

## 2. Pull the posting's requirements verbatim

Read the Job posting itself and list its stated requirements and responsibilities as short phrases. A paraphrase of the target audience ("an outbound sales role") isn't a substitute — you can't map Facts against something that vague.

Done when every requirement/responsibility line from the posting is its own list item.

## 3. Survey the whole Portfolio before choosing anything

Run `citationChecklist()` (`resume/citation-checklist.ts`), then `groupBySection()` on its result to see every confirmed Experience laid out under the Template Section it actually belongs to — not just the entries that look obviously relevant, that's exactly how genuinely relevant material gets missed. `experience.kind` maps to a Section as follows (issue #15):

| kind | Section |
|---|---|
| `job`, `internship` | Experience |
| `project` | Projects and Papers |
| `education` | Academic Qualifications |
| `position` | Positions of Responsibility |
| `achievement` | Extra-Curricular Achievements |

Skills sits outside this table — it's not derived from an Experience at all. Join `skill`/`skill_fact` against `builder_fact` yourself (Reference section, below) to see which skills are actually citable; there's no separate checklist helper for it.

Also query `builder_attribute` in full.

Done when every one of the five kind-derived Sections above has been read from `groupBySection()`'s output (an empty Section is a seen-and-decided omission, not a skipped one), the Skills join has been run, and every confirmed `experience_id` and `attribute_id` has actually been read this build.

## 4. Map each requirement against the full survey

For each requirement from step 2, judge it against everything from step 3, not just the Experiences you're already leaning toward: direct (real substance backs it), adjacent (related but not a strong match), or Gap (CONTEXT.md: "a requirement of a Job that no Fact supports"). This is a judgement call now, not a word-overlap count — read for what a Fact actually demonstrates, not just shared vocabulary.

When two Facts could support the same requirement, prefer whichever needs fewer caveats to state safely (see step 6) over one that's superficially closer in wording but heavily hedged.

## 5. Write bullets, then verify every claim in them

Write the bullet, then check it against the Reference section below before treating it as final — every rule there used to be a blocking code check, and nothing blocks it now except you catching it. A citation you don't verify is indistinguishable, later, from one you never checked.

## 6. Compile and read the real page count — and how full it is

Run `compile()` (`resume/build.ts`) — don't estimate. For a Resume made for a stated Job, the result must be exactly one page; if it isn't, cut in this order: bullets mapped to no requirement, then whole low-relevance Sections/Entries, then bullets mapped only to context terms. Never shorten a bullet to lose a qualifier or truncate a number. A general/full Resume (not tied to a Job) has no page-count constraint — everything else on this page still applies identically.

One page isn't automatically a *full* page. Read the rendered PDF and judge how much of it is content versus white space (margins, section gaps, blank lower page). Research backing this: ~40-50% white space reads as healthy; past ~60% white space (i.e. under ~40% actual content) a resume reads as thin and "may cause recruiters to question your experience," the same way a wall of text past ~70% content reads as unscannable. If the build lands under ~40% filled, that's a sign step 3's Section survey wasn't followed through — go back to it and look again at the Sections/Adjacent-strength matches passed over, rather than shipping a technically-one-page but visibly sparse Resume.

Within a Section, order Entries most-recent-first (by end date, or start date if ongoing) — nothing else enforces this, `entryBlock()` just renders whatever order it's handed.

## 7. Log it

Name the finalized PDF `<role-slug>[-<company-slug>]_navaneeth_6369555936_<UTC-ISO-basic>.pdf` under `data/resumes/` — a role slug (and company slug, for a Job-targeted Selection) in place of the ad hoc names past builds used, so file names stay predictable across builds. `<UTC-ISO-basic>` is `YYYYMMDDTHHMMSSZ`, read from the system clock at write time.

Append one entry to `docs/resume-log.md` (format there) once the Resume is finalized: what was claimed, which Facts backed it, and any Gap you're knowingly leaving unaddressed. This is the only surviving record of what a submitted Resume actually said — nothing else writes it down.

---

## Reference: verifying a bullet's claims

Check every bullet against all of these before moving on. Query fresh each time — don't reuse an earlier read from this conversation; the Portfolio may have changed since.

- **Fact citation**: every cited Fact id resolves in `builder_fact` (`status='confirmed'`). No citation, no bullet.
- **Number provenance**: every number in the bullet text resolves — either a `builder_fact_number` row's `value` for a cited Fact, or it appears literally in that Fact's own `statement`, or (percentages only) it's the floor-rounded share of two of the Fact's own numbers, never rounded up.
- **Precision qualifiers**: a number whose matching `fact_number` is `precision='approx'` needs a hedge word right before it (about/roughly/around/nearly/~). `precision='at_least'` needs "+" or "at least" attached. `basis='recalled'` needs the bullet to say so (recalled/from memory).
- **Ownership ceiling**: if any cited Fact's `ownership='collaborated'`, the bullet can't use a verb that claims sole credit (led, owned, independently, single-handedly, drove, spearheaded, closed, quoted, negotiated) — pick a lower one.
- **Claim limits**: query `builder_claim_limit`/`builder_claim_limit_fact` for every limit guarding a cited Fact. A `pattern` limit — test the regex against your own bullet text yourself. A prose limit — read `must_not_say` and write within it consciously; note in the resume-log entry which limit you checked and how.
- **Self-assessment**: an Attribute's real `kind`/`evidenced`/`limit_offer` (`builder_attribute`) is the only source of truth for whether it's a genuine Opportunity/Threat/Weakness — never your own sense of how strong the case reads.
- **Skills**: only cite a skill linked to a confirmed Fact via `skill_fact` — join `skill`/`skill_fact` against `builder_fact` yourself; there's no separate view for it.
- **Access contract**: query only `builder_*` views, never a base table (`fact`, `experience`, `attribute`, `claim_limit`, `skill` directly) — a base table can hand back unconfirmed or dropped rows.

## Refreshing general research

`docs/agents/resume-authoring.md` (XYZ formula, verb bank, cross-bullet coherence) is a living reference, not re-researched per build — general resume/hiring theory doesn't change week to week, and re-deriving it every time risks two builds landing on contradictory advice. Refresh it only when asked, or when you have a specific reason to think it's stale.
