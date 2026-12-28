# Write: the Sweep, Resume corrections

Part of `yaarjoy-navi-write` (core: [SKILL.md](SKILL.md)). Entered from step 8 of [write.md](write.md).

### Sweep (Resume only, #1168)

A critique names a flaw on one printed line; the same flaw can sit in rows the
Resume doesn't show, and a stronger Fact can sit unused. The Sweep is the same
correction, read against the stored data, so one fix is not made while its
twins stay. Other kinds skip it.

**Enters** from a Resume correction, typed in chat or sent from the review page
(a Comment on a Changes card, an item in Your list), when it touches a claim: a
number, who did it, scope, a tool, verb strength. A typo or layout fix skips it;
say "Sweep: skipped, <why>" in the reply.

1. **Start from raw rows**: the line's Fact ids in `portfolio.db` as stored
   (base tables, the flaw may hide in an unconfirmed row), and the `inbox/`
   files they came from. Read them whole, not the printed line. Also read the
   line's **Line evidence** record: `loadLineEvidence(db).get(lineKey(<line>))`
   (exact wording only), with its `source`, `result`, `ownership`,
   `confirmed_at` and `lineStatus(db, record).recompute`
   (`lineStatus` is in `scripts/portfolio/line-drill.ts`; `loadLineEvidence` and
   `lineKey` are in `scripts/portfolio/line-evidence.ts`).
2. **Job A, the same flaw elsewhere**: `fact_dependents` for each Fact on the
   line, then a search of Facts, Experiences, Workstreams, Attributes,
   Viewpoints, `line_evidence` (every record's `wording`, `result`, `source`)
   and `inbox/` by the corrected number, noun, tool and wording. The wording
   search is how a number printed in a different line finds its record, since
   `lineKey` matches whole lines. Read rows not on the Resume first: they are
   the ones the job seeker cannot see.
   - **A number's Line evidence comes first.** Before a number is called "no
     Fact", search `line_evidence` for it. A hit is **keep**, with the record's
     id, when the record is confirmed (`confirmed_at` set), its `lineStatus`
     recompute `matches` (a blind recompute of its current working), and the
     printed claim is the record's own (same number, same measure). A hit that
     is unconfirmed, has no matching recompute, or words the claim differently
     is **ask**: new wording needs a new recompute (`docs/agents/line-drill.md`).
3. **Job B, a stronger or fuller Fact**: `citationChecklist(db)` for the
   Experience's confirmed Facts, `bun scripts/portfolio/profile.ts candidates`
   for a skill own work backs and no Skill names. Offer only a confirmed
   Fact, with its source (Fact id, inbox file). An unconfirmed row waits for a
   Read-back (`yaarjoy-navi-ingest`).
4. **A changed number** goes to `yaarjoy-navi-blind-recompute` (Sonnet, the
   file path and what the number measures, `docs/agents/line-drill.md`); the
   answer is compared with the line before the row is written.
5. **One sweep table**, in chat (it answers a correction, so it is not part of
   step 8's review-page list), beside the correction's reply: one row per Fact
   on the line and per hit found (a hit that covers several Facts of one kind
   may share a row, counted as one hit), columns *row* (Fact id, Line evidence
   id written `LE<id>`, or file), *on
   the Resume or hidden*, *found*, *verdict change*, *keep or ask*, *reason*.
   Nothing in the draft or in storage changes until the job seeker answers it.

Done when every Fact on the line, the line's Line evidence record and every hit
from steps 2 and 3 (Line evidence hits included) has a row, and the table is
answered. Proof: count the rows needed, N (Facts on the line, Line evidence
records and other hits), and save the table as `<drafts folder>/sweep.md`;
`grep -c '^| ' <that file>` must print N+1 for one table (the header counts).
Then write the job seeker's answer into each *ask* cell; `grep -c '| ask |'
<that file>` must print 0 before step 6. Any other count, an empty output or an
error: stop and ask. Then go to step 6 with the answers.

