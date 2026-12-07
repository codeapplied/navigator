# The scenario method replaces the honesty gates on Resume lines

The Resume writer was gated by checks that capped what it could say at what the job seeker had already told it: every claim cites a Fact, every number resolves to a Fact number, hedges and the ownership verb ceiling follow the Fact, a line without a Fact needs drilled Line evidence, Skills need a linked Fact, and `verify` listed about 33 finding codes for them. The job seeker, 2026-12-07: "honesty needs to go away, this keeps constraining about building the resume. I know i need to be honest. On default, if i am prompting and instructing something and sharing information with you, that's me being honest." And: "you should not limit your knowledge to what i said, and what i have shared. It's about you doing the heavy lifting in the rightful and data driven decisions."

We replace the gates with the scenario method (`.claude/skills/yaarjoy-navi-write/SKILL.md`, Scenario method). Claude brings outside knowledge, simulates 3 or 4 likely versions of how the work went, the job seeker picks the exact one, and the pick is saved as the record (a confirmed Fact through a Read-back). A scenario the job seeker has not picked never prints as fact. That one line is the confirmation step; it limits what prints, not what Claude may know or propose.

`verify` keeps only what gets a page rejected by sight or by a parser: page count, layout, the parse check, links that open, line lengths, and the pattern Claim limits (a banned title). The prose Claim limits are no longer counted by `verify`; the writer reads them for the Experiences it cites.

Reverses #815 (a Resume line may rest on drilled Line evidence), #812 (the Line evidence gate), #1043 (H6, no "estimated" word), #1010 D21 (H8, repeated verbs), #1056 (H7's Fact-backing gate and #1066's family step with it), #1035 D1's `profile-*` checks, #1073's `--limits` and `summarizeProse`, #1103's viewpoint check, and #1045's "a Fact must back every line". Supersedes the Fact-citation, number-provenance, hedge and ownership-ceiling halves of ADR 0004 and spec decision 16; the rest of ADR 0004 stands.

## Considered options

- **Keep the gates, loosen each one**: rejected. Each gate was loosened before (#1043, #1045, #1056) and each time the writer was still capped at what was said; the pattern, not the single rule, was the complaint.
- **Drop every check, including the claim limits**: rejected. Some Claim limits protect the employer's code and names, competitor names, company-owned content and the job title record (limits 6, 11, 23, 34, 36, 39 to 46). Those are disclosure rules, not the honesty gate the job seeker asked to remove (the parent chat, 2026-12-07, on the build's question).
- **Scenarios printed as drafts for the job seeker to approve whole**: rejected. A pick between versions is easier to answer than an approval of one, and it saves the exact version as the record.

## Consequences

- A Resume line may cite no Fact. The record is the job seeker's pick, saved as a Fact through `yaarjoy-navi-ingest`; until then the line does not print.
- Disclosure rules stay as "what a Sent Document shows": Links, pattern Claim limits, prose Claim limits read by hand, no Self-assessment in a Sent Document, Motivation and Learnings only as before (SKILL.md).
- ADR 0008 holds: Claude's analysis and its scenarios are prompts, never a source. A scenario becomes a Fact only in the job seeker's own pick.
- The tender tool's 2026-09-01 ban on a time-saved figure is lifted (#1134 D5): a figure prints only from a picked scenario. Claim limits 1 and 5 in the Portfolio still say otherwise until a Read-back updates them.
- The line drill (`docs/agents/line-drill.md`) and its agents and scripts stay as tools, not gates.
- Sent and Private Documents still follow different rules for what they show (ADR 0004).
