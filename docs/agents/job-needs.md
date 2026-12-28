# Job-needs tally

The Base Resume's Requirement list comes from two kinds of posting, each counted once (#234, #717):
- the Market sample postings of the target families: GTM engineering / RevOps and Founder's Office / BizOps, confirmed by the job seeker on the target-role map review (`docs/research/target-role-map.md`, 2026-11-02; `TARGET_FAMILIES` in the tally code);
- every Share: a posting the job seeker passes on as a `post` message or a bare Job URL (`CONTEXT.md`, Share), skipped Jobs included.

A need is on the list when at least 20% of those postings state it, never fewer than 2. Job terms (pay, place, shift, visa, travel) are left out. Facts are matched to the list afterwards; a need never joins it because the job seeker has done the work.

## Saving a Share

1. **Read the posting.** URL: the page in the browser (a bare Job URL is already open). Screenshot: its text, read out into `postingText`. Mention: the job seeker's own words are both `source` and the one wording.
2. **List its needs verbatim**: every stated requirement and responsibility as its own short phrase, in the posting's words (`/yaarjoy-navi-write`, `prepare.md` step 2). Each gets a `need`: the `market_code` code it counts under (`sqlite3 -readonly -safe /home/joy/navigator-data/navigator.db "SELECT code, meaning FROM market_code"`), so Shares and the Market sample count together; `add` refuses any other name. A wording no code fits goes to the job seeker before a code is added. A job term (pay, place, shift, visa, travel) is no need: leave it out.
3. **Save it**: pipe the Share into `bun scripts/job-needs/job-needs.ts add` (input shape in its header). A bare Job URL with an `applications` row passes its `applicationId`.
4. **Report in one line**: how many needs were saved and the counts `add` prints. Show the whole list (`list`) as a chat table whenever a Base Resume rebuild starts.

Done when the `add` command prints the Share's id.

## Qualify (W1 S1)

The one home for the checks that decide whether a Job is worth a run (#1258, from #1257 M2): open, place, posted date, deal-breakers, quick fit. `docs/agents/apply-process.md` S1, Finding jobs below, and the Fit check (`.claude/skills/yaarjoy-navi-write/resume.md`, step 0) point here. Run it after the Share is saved, and end on one table for the job seeker:

| Open | Place | Posted | Deal-breakers | Quick fit |
|---|---|---|---|---|

1. **Still open?** (#688) `bun scripts/job-needs/liveness.ts <url>` asks the site's feed (Greenhouse, Lever, Ashby, Workday). It prints `open`, `closed` or `unknown` with an evidence line.
   - `unknown`, whether `via: none` (no feed; Breezy, Keka, custom pages) or a failed feed: read the page in the laptop Chrome (`yaarjoy-navi-browser`) and pipe its text into `bun scripts/job-needs/liveness.ts <url> --page`; act on that result.
   - `closed`: show the evidence line to the job seeker; on their ok, set the Application `skipped` with a `skip_reason` ("posting closed: <evidence>") and stop. The Share stays saved and counts (#234).
   - Still `unknown`: go on, and tell the job seeker "couldn't confirm open" beside the page's link.
2. **Posted date, on the employer's own page** (its job board or feed, e.g. Ashby's `publishedAt`), never a listing site's: listing sites showed SigNoz's AI GTM Engineer as posted 2026-12-20 when SigNoz had posted it 2026-07-20 (2026-12-23). A "last N days" ask keeps only roles the employer's date puts in range; the rest are listed as older.
3. **Status and place on the employer's own page** (listing sites showed Trademo's closed role as open and Nometria's in-office role as Remote, 2026-11-19): read the employer's own page or application form for office days and place. A place the job seeker can't take is `skip suggested`.
4. **Deal-breakers**: the rules in `docs/agents/deal-breakers.md` (#689), run as the Fit check's step 1b.
5. **Study the job, then the quick fit** (the job seeker, 2026-12-24: "further going I dont want you to judge from job titles alone. I want you to dig in and study the job"). A title never decides fit, never makes a role "not a fit", and never earns `skip suggested`; neither does a target-family label. Before any fit word:
   - read the whole posting: what the person does day to day, what they own, the outcomes they are measured on, the team and who they report to, must-haves against nice-to-haves;
   - read what the company's own pages say the role is for (stage, customers, product), and the poster's words when it came from a post;
   - a post or careers page listing several roles: study each role's own posting before naming any of them as close or far;
   - then judge by the work: does the posting's work share an outcome with the role scorecards (`docs/role-scorecards/`) and the umbrella (`docs/agents/people-outreach.md`, The umbrella), and how far would it step the job seeker up.

   The quick fit is one line quoting the posting's body against the current Base Resume's printed lines (Finding jobs, step 2), naming the posting line it rests on. A role whose posting cannot be read is "not studied yet", never far. The full Fit check is S3.

Done when the job seeker says apply or skip.

The closed-phrase list is adapted from career-ops `check-liveness.mjs` (MIT, santifer/career-ops).

## Finding jobs (#687)

On a `find jobs` message, career-ops's scan (kept trial in `~/trials/career-ops`, #683) reads the public job feeds of the companies in its `portals.yml` (Lever, Greenhouse, Ashby, SmartRecruiters; Indian cities and Remote; GTM / BD / ops titles). Only its finding step is used: no scoring, no CV, no tracker, no form filling. The job seeker's CV never goes into it.

1. Run `cd ~/trials/career-ops && node scan.mjs --quiet --json`. It saves its seen-jobs list (`data/scan-history.tsv`), so a repeat scan lists only jobs not seen before. `--dry-run` previews without saving; do not use it for the real run.
2. The receipt's `added_urls` are the new jobs. Look each URL up in `data/pipeline.md`: its line holds `url | company | title | location | posted`. Show them as a table (company, title, location, posted, link). `added: 0`: say "no new jobs".
   - **Read each posting's body** before listing it (the scan matches titles only; a "Growth Manager" title held a restaurant field-sales role, 2026-11-19). Open the URL, read responsibilities and requirements, and add a `Fit` column: one line from the body against the current Base Resume's printed lines (`pdftotext data/resumes/current/Navaneeth-Joypal-Resume-I.pdf -`; the Experience rows alone undersold the job seeker, 2026-11-19), ending `skip suggested` when the body's work is clearly not theirs. This is a quick read, not the Fit check in step 3; the job seeker still decides every pick.
   - **Field sales** (#1275): a body that describes field sales is listed `skip suggested`, its Fit line quoting the body line it rests on. The signal is the work, never the title (no title filter in `portals.yml`, the job seeker's pick 2026-12-24): visiting restaurants or merchants to onboard or grow them, a territory, beat or "assigned city", daily visits on the ground. Worked example, Swiggy "Growth Manager I" (Application 127, 2026-12-24): "This role is Consultative & On-Field", under "A Growth Manager owns the acquisition and engagement of single-outlet independent restaurants across an assigned city". The job seeker still decides: they applied to it anyway.
   - **Open, Place, Posted**: run Qualify's steps 1-3 (above) on each row before listing it, and add `Open`, `Place` and `Posted` columns beside `Fit`. A closed job, or a place the job seeker can't take, is listed with `skip suggested`, never dropped silently.
3. The job seeker picks one; the others wait on the next-jobs list (`docs/agents/apply-process.md`, One job at a time). The pick starts W1 at S0. A job not picked stays seen and is not listed again.
4. A company missing from the list, or a dead feed (`errors` in the receipt): edit `portals.yml` only on the job seeker's ok.

A daily timer (`install-scan-schedule.sh`) is not installed; it is a separate ask.

## Fixing the grouping

When the job seeker says two needs are one, merge them with `regroup <from> <to>`. When one code holds two needs, move each stray wording with `move <wording> <to>`. Both change Shares and the Market sample alike, and `<to>` must be a `market_code` code. Only the code changes: a saved wording is never edited.

When the Base Resume stops aiming at a need, `drop <need>` (#1040): `list` shows it under "Not aimed at" instead of "On the list" or "Rare", and Fit checks call it "not aimed at", never a Gap. Shares, wordings and counts stay; nothing in the tally changes but the list.
