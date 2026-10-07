# One Base Resume for every Job

Every Job gets the Base Resume unchanged, in its India or international version; no Resume is built for a Job. Each tailored Resume cost a full build, verify and review loop, the job seeker wants to apply to more Jobs, and doubts tailoring changes the outcome. Jobs titled GTM engineering, sales, marketing and the like ask for much the same work, so one Resume serves them all. Every other Document (Cover letter, Form answer, Outreach message) is still written for its Job.

## Considered options

- **Tailor each Resume from the base** (the rule until 2026-10-07): rejected for its per-Job cost.
- **Change only the Summary per Job**: rejected, because it still needs a build, verify and review per Job.
- **A second base per story** (sales, marketing): rejected, because those postings ask for the same work under other titles.

## Consequences

- A Job gets a Fit check instead of a build: each of its Requirements is judged on the base, in the Portfolio but left off the base, or a Gap. It decides apply or skip.
- Each send is a copy of the base's `sent_document` row on the Job's Application (`sendBase()`), carrying that Job's Fit check as its Requirement map. The table holds one Application per row, and the copy keeps every downstream query working without a link table.
- The base is the only way the Resume improves. A rebuild is raised, for the job seeker to decide, when one need is left off the base in three Fit checks, when an outcome pattern bearing on the Resume is confirmed, or when new Facts would beat something on the base. A rebuild replaces both versions together.
- The Requirement-translation and curation tooling now serves the base's builds only.
