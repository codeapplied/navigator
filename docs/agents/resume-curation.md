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

Summary, Skills, Tools and Certifications sit outside this table. `builder_skill` lists each Skill (an ability: CRM data hygiene) and Tool (a named product: Pipedrive) with the confirmed Fact that shows it; only those can print. The Selection picks which Sections appear and in what order (`ResumeContent.sections`).

Also query `builder_attribute` in full.

Done when every one of the five kind-derived Sections above has been read from `groupBySection()`'s output (an empty Section is a seen-and-decided omission, not a skipped one), the Skills join has been run, and every confirmed `experience_id` and `attribute_id` has actually been read this build.

## 4. Map each Requirement against the full survey

For each Requirement from step 2, judge it against everything from step 3, not just the Experiences you're already leaning toward: direct (real substance backs it), adjacent (related but not a strong match), or Gap (CONTEXT.md: "a Requirement that no Fact supports, at its literal wording or a valid Requirement translation of it"). This is a judgement call now, not a word-overlap count — read for what a Fact actually demonstrates, not just shared vocabulary.

Before marking a literal-wording mismatch a Gap, check for a Requirement translation: name the concrete task, decision or output the Requirement is actually screening for (not the tool's brand name), then check whether a Fact demonstrates that same task, decision or output in specifics. If it does, it resolves the Requirement like a direct match would; if you can only point at a shared category label ("both are CRMs") without the specifics to back it, that's not a translation — leave it a Gap. There's no fixed limit on how far the wording can shift (a hop count is the wrong shape of rule here — real skill relatedness doesn't fall on a discrete scale); the structural-match test is the only bound. A translated Bullet still names the literal substitute (Pipedrive, Hunter, Clay, …) alongside the category it's framed under — ATS platforms still hard-filter on literal keywords alongside semantic matching, so the category framing has to add to the literal term, not replace it.

Once a Requirement is resolved — directly or via translation — make a second, bottom-up pass: sweep step 3's full survey for every other confirmed Fact sharing that same underlying category, not just the one Fact that resolved it. A single strong match (Pipedrive for "CRM") is often the entry point into a cluster of related, uncited work (data enrichment via Hunter/Clay, outreach tooling, …) that survives its own read against the coherence rule in `resume-authoring.md` even though no single Requirement asked for it by name. Render each surviving Fact as its own Bullet by default, gated by that coherence rule; fold two into one Bullet's "how" clause only when they demonstrate the same competency from the same angle and would otherwise read as padding split across lines.

When two Facts could support the same requirement, prefer whichever needs fewer caveats to state safely (see step 6) over one that's superficially closer in wording but heavily hedged.

## 5. Write bullets, then verify every claim in them

How many Bullets an Entry gets scales with how recent and how relevant it is to the stated Job, not a fixed count: 4-6 for the most recent/most relevant Entry, 2-3 for a real but secondary one, 1 line (no XYZ) for a character-signaling or outlier-recognition Entry admitted under step 6 (convergent guidance across Novoresume, Resume.io and ResumeWorded; TopResume's flat 3-5 regardless of recency is the one outlier against this scaling). This is a target band, not a quota to fill — an Entry with genuinely less to say stays short rather than padding to hit the range.

Write the bullet, then check it against the Reference section below before treating it as final — every rule there used to be a blocking code check, and nothing blocks it now except you catching it. A citation you don't verify is indistinguishable, later, from one you never checked.

## 6. Compile and read the real page count — and how full it is

Run `compile()` (`resume/build.ts`) — don't estimate. Every Resume is one page, for a stated Job or not; `overflowLines` says how far a build ran over. Cut in this order: bullets mapped to no requirement, then whole low-relevance Sections/Entries, then bullets mapped only to context terms. Never shorten a bullet to lose a qualifier or truncate a number.

A Positions of Responsibility or Extra-Curricular Achievements entry that maps to no Requirement isn't automatically first-cut material — two independent paths can hold it back until everything else in the "no requirement" bucket is cut first, not before it:

- **Trait match** (docs/adr/0002): check `builder_attribute` for a trait tagged on it (leadership, initiative, …). If that trait is one this role's culture would credit — a people-facing, leadership-selling or civic-adjacent role, per step 1's research — it survives. For a role this signal plainly won't reach (a purely technical/deep-specialist screen), it's still first-cuttable like any other unmapped bullet. This path isn't a Fit rule (CONTEXT.md: binds every Resume regardless of Job) — it's conditional on the role, decided fresh each build.
- **Outlier recognition** (docs/adr/0003): with no matching trait and no Requirement connection at all, it can still survive if it carries a singular, named external recognition — an award, a competitive or verified record, a notable quantified scale — not merely an honest fact that happens to have nowhere else to go. This path is role-independent (the recognition either exists or it doesn't) but stays strictly backfill: it never displaces a bullet answering a real Requirement, even a weak one, and it doesn't get a pass on step 5's citation/number/ownership checks just because it skipped Requirement-mapping.

Either way, a reader unfamiliar with the entry's own institution or event (NCC, Swachh Bharat, Asia Book of Records) reads it as a fit signal only when it's glossed in one clause, not left as a bare name.

One page isn't automatically a *full* page. Read the rendered PDF and judge how much of it is content versus white space (margins, section gaps, blank lower page). Research backing this: ~40-50% white space reads as healthy; past ~60% white space (i.e. under ~40% actual content) a resume reads as thin and "may cause recruiters to question your experience," the same way a wall of text past ~70% content reads as unscannable. If the build lands under ~40% filled, that's a sign step 3's Section survey wasn't followed through — go back to it and look again at the Sections/Adjacent-strength matches passed over, rather than shipping a technically-one-page but visibly sparse Resume.

Within a Section, order Entries most-recent-first (by end date, or start date if ongoing) — nothing else enforces this, `entryBlock()` just renders whatever order it's handed.

Once the page is final, run `bun resume/verify.ts <build>/<name>.json <build>/<name>.pdf`. It reports, and never blocks. Read every finding and fix the Resume or accept it on purpose. A `claim-limit-prose` line is a limit only you can check; say how you checked it in the log entry.

## 7. Log it

Write the finalized Resume with `finalize(result, "data/resumes/<role-slug>[-<company-slug>]_navaneeth_6369555936_<UTC-ISO-basic>.pdf")` (it writes the Selection JSON beside it) — a role slug (and company slug, for a Job-targeted Selection) in place of the ad hoc names past builds used, so file names stay predictable across builds. `<UTC-ISO-basic>` is `YYYYMMDDTHHMMSSZ`, read from the system clock at write time.

Append one entry to `docs/resume-log.md` (format there) once the Resume is finalized: what was claimed, which Facts backed it, any Gap you're knowingly leaving unaddressed, and any Requirement resolved via a Requirement translation rather than a literal match (the Requirement's own wording, the category it was translated to, and the Fact/substitute that resolved it) — a translated Gap-resolution needs the same audit trail a real Gap does, or a later reader can't tell "covered" from "never checked." This is the only surviving record of what a submitted Resume actually said — nothing else writes it down.

---

## Reference: verifying a bullet's claims

Check every bullet against all of these before moving on. Query fresh each time — don't reuse an earlier read from this conversation; the Portfolio may have changed since.

- **Fact citation**: every cited Fact id resolves in `builder_fact` (`status='confirmed'`). No citation, no bullet.
- **Requirement translation**: if the bullet answers a Requirement under a different word than the posting used, the cited Fact must demonstrate the same concrete task/decision/output the Requirement is testing for, stated in specifics — not just a shared category label. The bullet still names the literal substitute (tool/method actually used) alongside the category it's framed under; a category word standing alone with no literal name anywhere in the bullet fails this check.
- **Number provenance**: every number in the bullet text resolves — either a `builder_fact_number` row's `value` for a cited Fact, or it appears literally in that Fact's own `statement`, or (percentages only) it's the floor-rounded share of two of the Fact's own numbers, never rounded up.
- **Precision qualifiers**: a number whose matching `fact_number` is `precision='approx'` needs a hedge word right before it (about/roughly/around/nearly/~). `precision='at_least'` needs "+" or "at least" attached. `basis='recalled'` needs the bullet to say so (recalled/from memory).
- **Ownership ceiling**: if any cited Fact's `ownership='collaborated'`, the bullet can't use a verb that claims sole credit (led, owned, independently, single-handedly, drove, spearheaded, closed, quoted, negotiated) — pick a lower one. Check `ownership` per Fact, not once for the whole Experience — an Experience with some `collaborated` Facts can still hold real `solo` ones (a past build wrote off all of NSS Film Fest as collaborated-only and missed a solo-ownership creative-direction Fact sitting in the same survey).
- **Claim limits**: query `builder_claim_limit`/`builder_claim_limit_fact` for every limit guarding a cited Fact. A `pattern` limit — test the regex against your own bullet text yourself. A prose limit — read `must_not_say` and write within it consciously; note in the resume-log entry which limit you checked and how.
- **Self-assessment**: an Attribute's real `kind`/`evidenced`/`limit_offer` (`builder_attribute`) is the only source of truth for whether it's a genuine Opportunity/Threat/Weakness — never your own sense of how strong the case reads.
- **Skills and Tools**: an item prints only when `builder_skill` lists it, with its `kind` matching the Section (`skill` for Skills, `tool` for Tools).
- **Links**: a Bullet, Entry or certification `link`, and the contact line's profiles, come only from `builder_linkable_artifact`. A public rebuild is described as a rebuild (Claim limits 6 and 36).
- **Access contract**: query only `builder_*` views, never a base table (`fact`, `experience`, `attribute`, `claim_limit`, `skill` directly) — a base table can hand back unconfirmed or dropped rows.

## Refreshing general research

`docs/agents/resume-authoring.md` (XYZ formula, verb bank, cross-bullet coherence) is a living reference, not re-researched per build — general resume/hiring theory doesn't change week to week, and re-deriving it every time risks two builds landing on contradictory advice. Refresh it only when asked, or when you have a specific reason to think it's stale.
