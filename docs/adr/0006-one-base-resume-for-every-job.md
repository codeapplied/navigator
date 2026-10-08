# One Base Resume for every Job, never tailored per Job

The Base Resume is sent unchanged to every Job the job seeker applies to. Their target Jobs carry different titles (GTM Engineer, RevOps, GTM Ops, Sales Engineer and the like) because companies name the same work differently, and the Jobs share one intersection of work that their experience sits inside. So a title is no reason to rebuild the Resume: the effort goes into getting one Base Resume right, in its `india` and `international` versions, and every Job gets that. Per-Job work moves off the Resume: the fit check against the posting (apply or skip), the Gap report, and the Cover letter, Form answers and Outreach messages are still written for each Job. Decided by the job seeker on 2026-10-08: "I am not building different resumes for different jobs. I want to have base resumes. And those will be used for jobs."

## Considered options

- **Tailor a Resume per Job from the Base Resume** (the design until now: keep what the posting doesn't touch, swap or reword the rest): rejected. Titles vary while the work doesn't, so each tailored copy mostly reshuffles the same Facts, and every copy is one more Resume to build, review and keep consistent.
- **A second Base Resume for sales and BD Jobs** (the GTM / Sales / BD Resume of 2026-09-27): retired. Those Jobs fall in the same bucket.

## Consequences

- The Base Resume's Summary and Skills have to name the function the titles share, since no copy is tuned to one posting's wording. Exact-keyword matching on a single posting is the cost; `docs/research/resume-dimensions-and-storytelling.md` weighs it.
- A Job's Application logs a copy of the current Base Resume's `sent_document` row when it is sent, as `sent_document` 19 did for 7.
- The tailoring steps in `/yaarjoy-navi-write` (`resume.md` "Building for a Job", the Summary's per-Job role noun) are retired by an edit to that skill.
