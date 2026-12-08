# Deal-breakers replay set (#1154)

12 labelled inputs for the years rule, market `india`. Run the new way by giving a fresh model the rule table and each input, then prove each quote with `grep -F -q`. Real inputs 1-4 come from chats of 2026-11-18 and 2026-11-19; 2 and 3 are the Tabhi.ai posting as copied from the page and as cleaned (kept in the git-ignored `scratch/`, not in git). 5-12 are constructed to probe fragility, not frequency.

| # | Input | True | Old script (2026-12-08) | New way (fresh Sonnet, 2026-12-08) |
|---|---|---|---|---|
| 1 | "Two to three years of experience in growth, demand generation, or revenue operations." | skip | pass ✗ | skip ✓ |
| 2 | Tabhi.ai, page copy (one line, literal `\n`): "2+ years of hands-on experience" | skip | pass ✗ | skip ✓ |
| 3 | Tabhi.ai, cleaned text | skip | skip ✓ | skip ✓ |
| 4 | "Must-haves: 4+ years of work experience in any customer-facing sales/BD role." | skip | skip ✓ | skip ✓ |
| 5 | "Sid has 20 years of experience building revenue systems. The role needs no prior experience." | pass | skip ✗ | pass ✓ |
| 6 | "at least three years of experience" | skip | pass ✗ | skip ✓ |
| 7 | "experience of 4 years" | skip | pass ✗ | skip ✓ |
| 8 | "5–8 years of experience in RevOps" | skip | skip ✓ | skip ✓ |
| 9 | "2–5 years of experience required" | skip | skip ✓ | skip ✓ |
| 10 | "5-8 years of experience" | skip | skip ✓ | skip ✓ |
| 11 | "Minimum 3 years' experience" | skip | skip ✓ | skip ✓ |
| 12 | "3+ yrs exp" | skip | skip ✓ | skip ✓ |

Old script: 7 of 12 right. New way: 12 of 12 right, and `grep -F` found every quote it gave.

Limits: one read per input; the reader sometimes quoted the whole file (input 2) before the figure, so a quote check proves the quote exists, not that it is the right line; a hit the model skips is not caught (option b of #1152).
