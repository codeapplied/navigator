# Resume

The Resume branch of `/yaarjoy-navi-write` steps 6–9. Every Resume is one page, whether
it's for a Job or standalone. That's a Fit rule, and `finalize()` refuses
more. A standalone (base) Resume follows these steps identically, with step
2's target discipline in place of a posting.

## Build the Selection

The Selection is a `ResumeContent` (`resume/build.ts`): `person`, plus
`sections` in the order the Resume shows them. The Section types are
`summary`, `experience`, `projects`, `education`, `positions`,
`extracurricular`, `skills`, `tools` and `certifications`. Each appears at
most once and is never empty. There is no Links Section.

- `person`:
  - from `data/navigator.db`'s `profile`: `full_name`, `address` as the
    location, `email`, `phone`
  - `profiles`: the LinkedIn and GitHub URLs in `builder_linkable_artifact`
    with `kind='profile'`
- An Entry's org, title and dates: read fresh from `builder_experience`. A
  hand-typed date once shipped wrong.
- Every claim is `{ text, facts }`. A `link` prints as `[URL]`.
- Within a Section, order Entries most-recent-first (by end date, or start
  date if ongoing). Nothing else orders them.
- Bullets per Entry scale with recency and relevance to the Job:
  - 4–6 for the most recent and most relevant Entry
  - 2–3 for a real but secondary one
  - one line, no XYZ, for an Entry admitted by a hold-back path below

  This is a target band, not a quota: an Entry with less to say stays
  short.

Done when every Bullet passes the Honesty rules in `SKILL.md` and reads
right by [wording.md](wording.md).

## Compile and cut

Run `compile(content, "resume/build/<name>", name)` rather than estimating
length, and read `pages` and `overflowLines`. When the build runs over one
page, cut in this order:

1. Bullets mapped to no Requirement.
2. Whole low-relevance Sections or Entries.
3. Bullets mapped only to context terms.

Cutting a Bullet shorter must keep every qualifier and every number whole.

Two paths hold a Positions of Responsibility or Extra-Curricular entry back
until the rest of bucket 1 is cut. Either one is enough:

- **Trait match** (ADR 0002): `builder_attribute` tags it with a trait this
  role's culture credits, per step 2's research: leadership or initiative for
  a people-facing, leadership-selling or civic-adjacent role. This is
  decided fresh each build: for a purely technical screen the entry is
  first-cut like any other.
- **Outlier recognition** (ADR 0003): it carries a singular, named external
  recognition, such as an award, a competitive or verified record, or a
  notable quantified scale. A true fact that merely has nowhere else to go
  doesn't qualify. The path is role-independent, but strictly backfill: it
  never displaces a Bullet that answers a real Requirement, even a weak one,
  and it gets no pass on the Honesty rules.

Either way, gloss an unfamiliar institution or event in one clause (NCC,
Swachh Bharat, Asia Book of Records), so the reader sees a fit signal
rather than a bare name.

## Fill

One page isn't the same as a full page. Read the PDF and judge content
against white space:
- ~40–50% white space reads as healthy
- under ~40% content reads thin ("may cause recruiters to question your
  experience")
- over ~70% content reads as a wall of text

A build under ~40% filled means step 4's survey wasn't followed through: go
back to the Sections and adjacent matches you passed over.

## Verify

`bun resume/verify.ts resume/build/<name>/<name>.json resume/build/<name>/<name>.pdf`,
as in SKILL.md step 7. With the PDF, it also measures the page. A
`layout-edge` or `layout-gap` finding is a template bug: fix
`resume/template.tex`, rebuild, and add the case to `resume/layout.test.ts`.
Its resolution is that fix, never an acceptance.

## Finalize

On approval, run `finalize(result,
"data/resumes/<role-slug>[-<company-slug>]_navaneeth_6369555936_<UTC-ISO-basic>.pdf")`.
It writes the PDF and the Selection JSON beside it, and refuses anything but
one page. A Job-targeted Resume carries its company slug. Log it with that
`path` and `body: readPdf(path).text` (SKILL.md step 9).
