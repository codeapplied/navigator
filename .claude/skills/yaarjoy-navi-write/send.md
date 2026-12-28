# Write: step 9, save, log, send

Part of `yaarjoy-navi-write` (core: [SKILL.md](SKILL.md)). Step 9, including Applying.

## 9. On approval: save, log, send

Use the approval reply, verbatim, as the words for every write.

1. **Framings**: for each Experience whose lead or Bullet order this
   Document improved, run `saveFraming(<reply>, { experienceId, discipline,
   lead, bullets })`, where `bullets` holds each Bullet's Fact ids in order.
   Use the exact discipline name you started from, so the saved Framing is
   improved in place rather than copied.
2. **File**:
   - Resume: `finalize()` ([resume.md](resume.md)).
   - Cover letter PDF: `keep(result, "data/documents/<name>.pdf")`.
   - Markdown kind: write the rendered text to `data/documents/<name>.md`.
3. **Log** (Sent only): `logDocument(openNavigator(), {...})`
   (`scripts/documents/log.ts`) with:
   - `createdAt` now, and step 1's `applicationId`, `proposalId` or
     `platformProfileId`
   - `body` (the text as sent: `renderText()`, or `readPdf(path).text`),
     `content`, and `path` for a file
   - `factsSnapshot(<portfolio db>, factIdsOf(content))`
   - the Framings used, with their ids
   - every remaining finding with its resolution
   - the Gaps left open, each translation, and each scenario picked
   - for a Resume, `sectionSurvey(<portfolio db>, verdicts)`: one verdict
     per Section (step 4's four, plus Skills and Tools by `builder_skill`
     id), each listing the ids used and each id left out with its reason
     (Gap, too thin, superseded by a stronger Fact, no trait or outlier
     path) and the Fact ids that drove the call. A Section with nothing in
     it gets an empty verdict.
   - for a Resume, `requirementMap`: step 5's whole mapping, one
     `{ requirement, verdict, facts }` per Requirement (`direct`,
     `adjacent`, `translated` or `gap`, a Gap with no Facts)
   - for a Resume, `reviewChoices`: one `{ workstreamId, label, status,
     reason, who, facts }` per Out Workstream and per In the job seeker
     chose, from the review page; `who` is `job seeker`, `rule` or `Claude`
   - `supersedesId` when this replaces an earlier version for the same
     Application, Proposal or platform profile

   A Private Document is not logged. A freelance kind then follows
   [freelance.md](../../../docs/archive/gig/write-freelance.md)'s "After logging".
4. Commit the file, if any. The database writes need no commit (CLAUDE.md,
   "Live databases").

**Applying**: fill the form from this chat in its
own tab (`yaarjoy-navi-browser`, Filling a page), from the approved
answers and the `profile` columns. Read every field back from the page;
the upload and Submit each wait for the job seeker's go in chat; after
Submit, read the site's confirmation, and its time is the `<now>` below.

When the job seeker gives the go-ahead to Submit or Send, and it's done,
record the send in the same step, with one `<now>` for every write:
- run `markSent(db, <id>, <now>)` for every Document logged on this
  Application that went out with it
- record the Base Resume, when it went too, with `sendBase()` after its Fit
  check ([resume.md](resume.md))
- if the Application was `prospect` and this was the application itself,
  set its status to `applied` and its `applied_at` to `<now>`
- **B7. Each Application records its title family** (moved unchanged from
  the Quality bar, #1045; research B7, the job seeker, 2026-10-08, #83): the
  row has `title_family` (GTM engineering / RevOps, or Founder's Office /
  BizOps) before it is `applied`, so `/yaarjoy-navi-log-outcome` can compare
  screening by family. The Cover letter, Form answers and Outreach message
  carry the posting's own title and top Requirements (ADR 0006).

An Application set to `applied` with no Document marked sent on it is a
send left unrecorded: find what went out and record it before moving on.

Done when a Sent Document has its `sent_document` row, or a Private
Document has its file.

