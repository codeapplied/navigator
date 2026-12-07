# Sent and Private Documents follow different honesty rules

> Partly superseded by ADR 0011 (#1134): the Fact-citation, number-provenance, hedge and ownership-ceiling rules no longer gate a Resume line. The Sent/Private split and what a Sent Document shows stand.

The builder used to produce one kind of output, a Resume, and every rule bound it the same way: every claim cites a Fact, Claim limits apply, and Self-assessment is never shown. When it grew to eight Document kinds, a single rule set stopped fitting. A Story card or Gap report exists so the job seeker can prepare, and a Claim limit such as "never say the sales team used the tracker's backend" hides exactly the truth they need to rehearse an honest answer to that question in an interview. We split Documents into Sent (someone other than the job seeker reads it: Resume, Cover letter, Form answer, Outreach message, LinkedIn copy, Case study) and Private (only the job seeker reads it: Story card, Gap report). Every Document still cites a Fact for every factual claim. Only Sent Documents obey Claim limits, keep Self-assessment out, carry motivation only in the job seeker's own confirmed words, and are logged against their Application.

## Considered options

- **One rule set for every Document**, the old Resume rules extended to every kind: rejected, because it makes Private Documents useless for interview preparation and hides weaknesses from the one reader who needs to see them.
- **Rules set per Document kind**, eight separate profiles: rejected as more to maintain than the difference needs. The real line is who reads the Document, not what kind it is.

## Consequences

- Fact citation stays universal, except for Resume lines (amended by #812, 2026-11-06): a Resume line may rest on Line evidence that passed the Line drill, confirmed by the Approve press, instead of a confirmed Fact. Every other kind still cites a Fact. A Private Document can drop Claim limits but never invent. A future agent shouldn't read "Private" as "unbound".
- Self-assessment stays out of Sent Documents, except a Resume's Profile statements (amended by #1035, 2026-11-29, D1): a line of the job seeker's own on what they can do or are focused on, kept on a Read-back, may print in the Summary's profile line and behind a Skills item, in "can do" or "focused on" wording only. It carries no past-tense event, number, ownership verb or experience claim, and every Claim limit still binds it. Bullets keep a Fact or drilled Line evidence. The job seeker asked for it: "these should be used as part of my profile."
- A new Document kind must be classed as Sent or Private when it's added. If anyone other than the job seeker could read it, it is Sent.
- Moving a Private Document's text into a Sent one, for example turning a Story card into a Form answer, re-applies the Sent rules to that text.
