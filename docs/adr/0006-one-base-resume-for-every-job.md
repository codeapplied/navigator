# One Base Resume for every Job

Every Job gets the Base Resume unchanged, in its India or international version; no Resume is built for a Job. Each tailored Resume cost a full build, verify and review loop, the job seeker wants to apply to more Jobs, and doubts tailoring changes the outcome. Target Jobs carry different titles (GTM Engineer, RevOps, GTM Ops, Sales Engineer, sales, marketing and the like) because companies name the same work differently, and the Jobs share one intersection of work that the job seeker's experience sits inside, so a title is never a reason to rebuild the Resume. Every other Document (Cover letter, Form answer, Outreach message, Gap report) is still written for its Job. Decided by the job seeker on 2026-10-08: "I am not building different resumes for different jobs. I want to have base resumes. And those will be used for jobs."

## Considered options

- **Tailor each Resume from the base** (the rule until 2026-10-07: keep what the posting doesn't touch, swap or reword the rest): rejected for its per-Job cost. Titles vary while the work doesn't, so each tailored copy mostly reshuffles the same Facts.
- **Change only the Summary per Job**: rejected, because it still needs a build, verify and review per Job.
- **A second base per story** (the GTM / Sales / BD Resume of 2026-09-27): retired, because those postings ask for the same work under other titles.

## Consequences

- The Base Resume's Summary and Skills name the function the titles share, since no copy is tuned to one posting's wording. Exact-keyword matching on a single posting is the cost; `docs/research/resume-dimensions-and-storytelling.md` weighs it.
- A Job gets a Fit check instead of a build: each of its Requirements is judged on the base, in the Portfolio but left off the base, or a Gap. It decides apply or skip.
- Each send is a copy of the base's `sent_document` row on the Job's Application (`sendBase()`), carrying that Job's Fit check as its Requirement map. The table holds one Application per row, and the copy keeps every downstream query working without a link table.
- The base is the only way the Resume improves. A rebuild is raised, for the job seeker to decide, when one need is left off the base in three Fit checks, when an outcome pattern bearing on the Resume is confirmed, or when new Facts would beat something on the base. A rebuild replaces both versions together.
- The Requirement-translation and curation tooling now serves the base's builds only.

## Update 2026-11-30 (#1037 D9, #1039)

Sales Engineer is no longer one of the Base Resume's target titles: the job seeker said "sales engineeer shouldnt be included. thats completely different job." The title list in the first paragraph above stands as written on 2026-10-08; read it without "Sales Engineer". The Base aims at two title families, GTM engineering / RevOps and Founder's Office / BizOps. The rest of this decision is unchanged.
