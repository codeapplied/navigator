// navigator.db's schema for the Sent-Document log and the Applications
// it hangs off (spec decision 3). navigator.db grew by hand before this;
// this file holds the parts Plan 4 settled, and migrate.ts applies them.

// applications, rebuilt: 'prospect' = preparing, not yet applied, or a
// company approached with no Job (also the standing rows for LinkedIn copy
// and a standalone Resume). Applying to a Job records its posting, so an
// applied Application needs a job_url; an outreach with no Job has none and
// still moves on to its outcome. The old timestamp defaults wrote '%m-0T'
// (day 0); these read the clock properly. company_url is the company's own
// identity (site, LinkedIn) independent of job_url/apply_url, which may be
// an ATS or form link the company can unpublish later.
export const APPLICATIONS_JOB_URL_CHECK = "CHECK (job_url IS NOT NULL OR status <> 'applied')";

export const APPLICATIONS_SQL = `CREATE TABLE applications (
  id           INTEGER PRIMARY KEY,
  job_url      TEXT,
  apply_url    TEXT,
  company      TEXT NOT NULL,
  company_url  TEXT,
  job_title    TEXT NOT NULL,
  location     TEXT,
  ats          TEXT,
  source       TEXT,
  status       TEXT NOT NULL DEFAULT 'applied'
    CHECK (status IN ('prospect','applied','screening','interview','offer','rejected','withdrawn','no_response','skipped')),
  skip_reason  TEXT,
  applied_at   TEXT,
  resume_path  TEXT,
  salary_asked TEXT,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  kind         TEXT NOT NULL DEFAULT 'job' CHECK (kind IN ('job','person')),
  stage        TEXT CHECK (stage IS NULL OR stage IN ('S0','S1','S2','S3','S4','S5','S6')),
  ${APPLICATIONS_JOB_URL_CHECK}
)`;

// #1259: applications also holds the people reached by outreach (79 frozen sent rows point at
// them), so `kind` says which row is a job and which a person, and `stage` is a job's W1 stage
// (S0-S6, docs/agents/apply-process.md). Both are added by ALTER in migrate.ts; a counted job
// reads `WHERE kind = 'job'`. `contacts` holds one row per person, linked to their row.
export const APPLICATIONS_KIND_SQL = "ALTER TABLE applications ADD COLUMN kind TEXT NOT NULL DEFAULT 'job' CHECK (kind IN ('job','person'))";
export const APPLICATIONS_STAGE_SQL = "ALTER TABLE applications ADD COLUMN stage TEXT CHECK (stage IS NULL OR stage IN ('S0','S1','S2','S3','S4','S5','S6'))";
export const CONTACTS_SQL = `CREATE TABLE contacts (
  id               INTEGER PRIMARY KEY,
  application_id   INTEGER NOT NULL UNIQUE REFERENCES applications(id),
  name             TEXT NOT NULL,
  title            TEXT,
  company          TEXT NOT NULL,
  linkedin_url     TEXT,
  site_url         TEXT,
  email            TEXT,
  email_confidence TEXT CHECK (email_confidence IS NULL OR email_confidence IN ('High','Medium','Low')),
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
)`;

export const APPLICATIONS_TOUCH_SQL =`CREATE TRIGGER applications_touch AFTER UPDATE ON applications
  BEGIN UPDATE applications SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ','now') WHERE id = NEW.id; END`;

// One row per Sent Document the job seeker approved (the kinds below are the
// Sent ones; a Private Document is never logged). JSON columns hold what the
// Document claimed and what backed it at approval time. Append-only: a later
// version is a new row whose supersedes_id names this one. A row belongs to
// exactly one of an Application, a Proposal or a platform profile (ADR 0005);
// the last two live in freelance.db, so they aren't foreign keys and
// log.ts checks them.
export const SENT_DOCUMENT_SQL = [
  `CREATE TABLE sent_document (
  id                  INTEGER PRIMARY KEY,
  application_id      INTEGER REFERENCES applications(id),
  proposal_id         INTEGER,     -- freelance.db proposal.id, for a Proposal letter
  platform_profile_id INTEGER,     -- freelance.db platform_profile.id, for a Platform profile
  kind            TEXT NOT NULL CHECK (kind IN ('resume','cover_letter','form_answer','outreach_message','linkedin_copy','case_study','proposal_letter','platform_profile','booking_page')),
  created_at      TEXT NOT NULL,   -- UTC ISO: when the job seeker approved it
  sent_at         TEXT,            -- UTC ISO: when it was submitted or sent; NULL = approved, not sent
  supersedes_id   INTEGER REFERENCES sent_document(id),
  path            TEXT,            -- repo-relative file for a PDF or markdown Document; NULL for plain text
  sha256          TEXT,            -- the file's hash at approval
  body            TEXT NOT NULL,   -- the text as sent: the plain text itself, or the text read out of the PDF
  content         TEXT NOT NULL,   -- JSON: the ResumeContent or DocumentContent, every claim with its cited ids
  facts_snapshot  TEXT NOT NULL,   -- JSON: [{id, statement, ownership, numbers}] as at approval
  framings        TEXT NOT NULL,   -- JSON: [{framingId, experienceId, discipline}]
  findings        TEXT NOT NULL,   -- JSON: verify's findings left at approval, each with its resolution
  gaps            TEXT NOT NULL,   -- JSON: [Requirement text] left unaddressed on purpose
  translations    TEXT NOT NULL,   -- JSON: [{requirement, category, substitute, facts}]
  limits_checked  TEXT NOT NULL,   -- JSON: [{claimLimitId, how}]
  note            TEXT,
  section_survey  TEXT,            -- JSON: a Resume's [{section, used, leftOut: [{id, reason, facts}]}]; NULL for other kinds and for Resumes logged before the survey
  requirement_map TEXT,            -- JSON: a Resume's [{requirement, verdict, facts}], every Requirement it was mapped against; NULL for other kinds and for Resumes logged before the map
  review_choices  TEXT,            -- JSON: a Resume's In/Out choices from its review page [{workstreamId, label, status, reason, who, facts}]; NULL before #230
  CHECK ((path IS NULL) = (sha256 IS NULL)),
  CHECK ((kind = 'proposal_letter') = (proposal_id IS NOT NULL)),
  CHECK ((kind = 'platform_profile') = (platform_profile_id IS NOT NULL)),
  CHECK ((kind IN ('proposal_letter','platform_profile')) = (application_id IS NULL))
)`,
  `CREATE TRIGGER sent_document_frozen BEFORE UPDATE OF id, application_id, proposal_id, platform_profile_id, kind, created_at, supersedes_id, path, sha256, body, content, facts_snapshot, framings, findings, gaps, translations, limits_checked, note, section_survey, requirement_map, review_choices ON sent_document
  BEGIN SELECT RAISE(ABORT, 'a logged Document is never edited: log a new one that supersedes it'); END`,
  `CREATE TRIGGER sent_document_sent_once BEFORE UPDATE OF sent_at ON sent_document WHEN OLD.sent_at IS NOT NULL
  BEGIN SELECT RAISE(ABORT, 'sent_at is already set'); END`,
  `CREATE TRIGGER sent_document_kept BEFORE DELETE ON sent_document
  BEGIN SELECT RAISE(ABORT, 'a logged Document is never removed'); END`,
];

// The job-needs tally (#234): every posting the job seeker shares, by the
// `post` chat word or a bare Job URL, with each need it states in its own
// words, each under a market_code code. The Base Resume's Requirement list is
// computed from these rows and the target families' market sample (#717,
// scripts/job-needs/job-needs.ts), never from the job seeker's history.
// A share is a URL, a screenshot (its text read out into posting_text) or a
// mention with no posting behind it; a mention still counts, marked. A share
// may have no Application: a mention often names no company.
// A need the Base Resume stops aiming at (#1040): kept out of the list, its Shares and counts untouched.
export const NEED_DROPPED_SQL = `CREATE TABLE need_dropped (
  need       TEXT PRIMARY KEY REFERENCES market_code(code),
  dropped_at TEXT NOT NULL        -- UTC ISO, read from the clock at write time
)`;

export const JOB_NEEDS_SQL = [
  `CREATE TABLE posting_share (
  id             INTEGER PRIMARY KEY,
  application_id INTEGER REFERENCES applications(id),
  kind           TEXT NOT NULL CHECK (kind IN ('url','screenshot','mention')),
  source         TEXT NOT NULL,   -- the URL; for a screenshot, what it showed and where; for a mention, the job seeker's words
  company        TEXT,
  job_title      TEXT,
  posting_text   TEXT,            -- the posting as read (a screenshot's text); NULL for a mention
  shared_at      TEXT NOT NULL,   -- UTC ISO, read from the clock at write time
  CHECK (kind <> 'url' OR source LIKE 'http%')
)`,
  `CREATE TABLE posting_need (
  id       INTEGER PRIMARY KEY,
  share_id INTEGER NOT NULL REFERENCES posting_share(id),
  wording  TEXT NOT NULL,         -- the need as the posting (or mention) states it, verbatim
  need     TEXT NOT NULL,         -- the group Claude files it under; the job seeker checks the grouping at review
  UNIQUE (share_id, wording)
)`,
  `CREATE TRIGGER posting_need_wording_kept BEFORE UPDATE OF share_id, wording ON posting_need
  BEGIN SELECT RAISE(ABORT, 'a saved wording is never edited: only its need group changes'); END`,
];

// The target-role map's market sample (#710): live postings pulled from
// company job-board feeds, kept apart from Shares. Only the target families'
// postings count toward the Requirement list (#717). A Share counted in the
// sample points back to it (share_id), so the tally counts it once, as the
// job seeker's.
// Each need takes one code from market_code, the fixed list drafted from the
// first postings and frozen; market_code.tag is the job seeker's step-4 call.
export const MARKET_SQL = [
  `CREATE TABLE market_code (
  code     TEXT PRIMARY KEY,      -- short need name, e.g. 'crm-admin'
  meaning  TEXT NOT NULL,         -- plain words: what a posting asks for under this code
  tag      TEXT CHECK (tag IN ('knockout','closable_gap','strength')),  -- NULL until the job seeker tags it
  added_at TEXT NOT NULL          -- UTC ISO
)`,
  `CREATE TABLE market_posting (
  id           INTEGER PRIMARY KEY,
  url          TEXT UNIQUE CHECK (url IS NULL OR url LIKE 'http%'),  -- NULL only for a screenshot or mention Share
  feed         TEXT NOT NULL CHECK (feed IN ('ashby','greenhouse','lever','personio','share','other')),
  company      TEXT NOT NULL,
  job_title    TEXT NOT NULL,
  family       TEXT NOT NULL,     -- one of the role families, or 'wildcard: <name>'
  market       TEXT NOT NULL CHECK (market IN ('india','abroad')),
  location     TEXT,
  years_asked  TEXT,              -- as the posting says it, e.g. '1-2', '2+'; NULL when not stated
  salary       TEXT,              -- as shown; NULL when not shown
  posted_at    TEXT,              -- UTC ISO from the feed; NULL when the feed gives none
  posting_text TEXT,              -- the posting as pulled; NULL only for a mention Share
  share_id     INTEGER UNIQUE REFERENCES posting_share(id),  -- set when this posting is one of the job seeker's Shares; a Share counts once
  pulled_at    TEXT NOT NULL,     -- UTC ISO, read from the clock at write time
  CHECK (share_id IS NOT NULL OR (url IS NOT NULL AND posting_text IS NOT NULL))
)`,
  `CREATE TABLE market_need (
  id         INTEGER PRIMARY KEY,
  posting_id INTEGER NOT NULL REFERENCES market_posting(id),
  kind       TEXT NOT NULL CHECK (kind IN ('work','must','nice','term')),
  wording    TEXT NOT NULL,       -- the need as the posting states it, verbatim
  code       TEXT NOT NULL REFERENCES market_code(code),
  UNIQUE (posting_id, wording)
)`,
  `CREATE TRIGGER market_need_wording_kept BEFORE UPDATE OF posting_id, wording ON market_need
  BEGIN SELECT RAISE(ABORT, 'a saved wording is never edited: only its code changes'); END`,
];

// The job seeker's review of market-sample postings, a batch at a time (#714,
// target-role map step 3). One row per posting shown in a batch: Claude's read
// and call, then the job seeker's own call and their rank of the batch's jobs.
// call_shown_first = 1 when Claude's call was on screen before the job seeker
// answered (batch 1), so that answer can't test Claude's read. A posting may be
// shown again in a later batch (the prediction test, #716). An APPLY pick links
// its prospect Application; the posting never becomes a Share, and a verdict
// doesn't change what the Requirement list counts.
export const MARKET_REVIEW_SQL = `CREATE TABLE market_review (
  id               INTEGER PRIMARY KEY,
  posting_id       INTEGER NOT NULL REFERENCES market_posting(id),
  batch            INTEGER NOT NULL CHECK (batch >= 1),
  claude_call      TEXT NOT NULL CHECK (claude_call IN ('APPLY','STRETCH','MAYBE','SKIP')),
  claude_read      TEXT NOT NULL,     -- JSON: {plain, facts, strengths, stretch, knockout, reason, yearsNote}, as shown on the card
  call_shown_first INTEGER NOT NULL CHECK (call_shown_first IN (0,1)),
  seeker_call      TEXT CHECK (seeker_call IN ('APPLY','STRETCH','MAYBE','SKIP')),  -- NULL when the job seeker left it unanswered
  rank             INTEGER CHECK (rank >= 1),          -- 1 = the job they want most in the batch; NULL in batch 1 (no ranking then)
  want             INTEGER CHECK (want BETWEEN -2 AND 2),  -- batch 1's want slider; NULL when untouched or not asked
  why              TEXT NOT NULL DEFAULT '[]',  -- JSON: what decided it (work, place, pay, company, level, shift)
  resume_check     TEXT NOT NULL DEFAULT '[]',  -- JSON: [{need, mine, you, line}], the job seeker's answer per asked line
  note             TEXT,
  application_id   INTEGER REFERENCES applications(id),  -- set for an APPLY pick
  reviewed_at      TEXT NOT NULL,     -- UTC ISO, read from the clock at save time
  UNIQUE (batch, posting_id),
  UNIQUE (batch, rank)
)`;

// The job scorecard (#982, parent #980 D10): one per Application, the outcomes
// and weighted traits with 1-5 anchors in the company's own words, each anchor
// quoting the page it came from. Saved with the Application so every round of
// every answer is read against the same card.
export const JOB_SCORECARD_SQL = `CREATE TABLE job_scorecard (
  application_id INTEGER PRIMARY KEY REFERENCES applications(id),
  scorecard      TEXT NOT NULL,     -- JSON, shape and rules in scripts/documents/scorecard.ts
  created_at     TEXT NOT NULL      -- UTC ISO, read from the clock at write time
)`;

// The Question bank (#981, parent #980 D2, D7, D8, D11): every form question
// word for word, and every round of its answer. question is one row per
// question per Application; answer_version is one row per round, kept, never
// replaced (the Draft rule, latest file only, is unchanged). A version
// carries the tags the next Application's starting-version search reads:
// question type, Title family, company stage, industry.
export const QUESTION_BANK_SQL = [
  `CREATE TABLE question (
  id             INTEGER PRIMARY KEY,
  application_id INTEGER NOT NULL REFERENCES applications(id),
  text           TEXT NOT NULL,     -- the question word for word
  char_limit     INTEGER CHECK (char_limit IS NULL OR char_limit >= 1),  -- NULL when the form sets none
  type           TEXT NOT NULL CHECK (type IN ('knockout','motivation','behaviour','skill','logistics')),
  created_at     TEXT NOT NULL,     -- UTC ISO, read from the clock at write time
  UNIQUE (application_id, text)
)`,
  `CREATE TABLE answer_version (
  id               INTEGER PRIMARY KEY,
  question_id      INTEGER NOT NULL REFERENCES question(id),
  round            INTEGER NOT NULL CHECK (round >= 1),
  text             TEXT NOT NULL,
  changed          TEXT,            -- what changed since the previous round
  why              TEXT,            -- why it changed
  inferred_traits  TEXT NOT NULL DEFAULT '[]',  -- JSON: the traits the blind reader named
  scores           TEXT NOT NULL DEFAULT '{}',  -- JSON: the reader's score per trait (0 = no action shown, 1-5 by the scorecard's anchors)
  score            REAL,            -- the scores' mean (weighted by the scorecard when the reader ran); the reuse search's tie-break
  adjective_count  INTEGER,         -- self-praising adjectives the blind reader counted (#982, parent D3); NULL = not read yet
  review           TEXT,            -- JSON: the reader's full output, evidence quotes and the adjectives found
  approved_at      TEXT,            -- UTC ISO: when the job seeker approved this round; NULL = not yet
  moves_note       TEXT,            -- private "why it's worded this way" (parent D5); never sent
  sent_document_id INTEGER REFERENCES sent_document(id),  -- set when this version went out
  sent_at          TEXT,            -- UTC ISO; NULL = not sent
  reply            TEXT CHECK (reply IN ('replied','none')),  -- the Application's reply outcome; NULL = not known yet
  question_type    TEXT NOT NULL CHECK (question_type IN ('knockout','motivation','behaviour','skill','logistics')),
  title_family     TEXT,
  company_stage    TEXT,
  industry         TEXT,
  created_at       TEXT NOT NULL,   -- UTC ISO, read from the clock at write time
  UNIQUE (question_id, round)
)`,
];

// The PR reviewers' finds (#1382 D6): one row per find a finder reported, with the checker's verdict and, once
// Claude acts, its fate, so each finder's precision shows on real PRs (scripts/review/findings.ts). A re-review of
// the same PR is a new round. report_no is the find's number in the posted comment (several finds may share one);
// NULL when the checker dropped it. fate: fixed (the PR changed), not real (kept as is: the find was wrong),
// choice (the job seeker picked; neither right nor wrong).
export const REVIEW_FINDINGS_SQL = `CREATE TABLE review_findings (
  id             INTEGER PRIMARY KEY,
  repo           TEXT NOT NULL CHECK (repo IN ('navigator','claude-config')),
  pr             INTEGER NOT NULL CHECK (pr >= 1),
  round          INTEGER NOT NULL CHECK (round >= 1),
  finder         TEXT NOT NULL CHECK (finder IN ('code','spec')),
  find_id        TEXT NOT NULL,     -- the finder's own id, code-<k> or spec-<k>
  sure           TEXT NOT NULL CHECK (sure IN ('sure','unsure')),
  place          TEXT NOT NULL,     -- file:line, or the issue and box
  claim          TEXT NOT NULL,     -- what goes wrong, in the finder's words
  model          TEXT,              -- review-model.ts's pick for the run
  verdict        TEXT NOT NULL CHECK (verdict IN ('kept','dropped')),
  verdict_reason TEXT NOT NULL,
  report_no      INTEGER CHECK (report_no IS NULL OR report_no >= 1),
  fate           TEXT CHECK (fate IN ('fixed','not real','choice')),
  fate_note      TEXT,              -- the commit, the reason or the option, from the decision stamp
  found_at       TEXT NOT NULL,     -- UTC ISO, read from the clock at write time
  fate_at        TEXT,
  UNIQUE (repo, pr, round, find_id),
  CHECK ((verdict = 'kept') = (report_no IS NOT NULL)),
  CHECK (fate IS NULL OR verdict = 'kept')
)`;
