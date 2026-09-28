// freelance/freelance.db's schema (freelance spec, decisions 4-11): Gigs and
// the Proposals made on them, and the platform profile record in three
// layers: the profile's account state, its published versions, and weekly
// stats. Clients and Engagements are added at the first contract (decision
// 17). Every timestamp is UTC ISO (YYYY-MM-DDTHH:MM:SSZ).

export const PROPOSAL_STATUSES = ["prospect", "sent", "skipped", "viewed", "interview", "won", "lost", "no_response"] as const;
export type ProposalStatus = (typeof PROPOSAL_STATUSES)[number];

const statusList = PROPOSAL_STATUSES.map((s) => `'${s}'`).join(",");

export const SCHEMA_SQL = [
  // One row per platform account. The account-state columns are updated in
  // place; state_read_at says when they were last read from the account.
  `CREATE TABLE platform_profile (
  id                 INTEGER PRIMARY KEY,
  platform           TEXT NOT NULL,               -- 'upwork'
  url                TEXT NOT NULL UNIQUE,        -- the public profile URL
  account_created_on TEXT,                        -- YYYY-MM-DD; NULL until known
  first_proposal_at  TEXT,                        -- starts Upwork's 90-day rule; set by the first sent Proposal
  visibility         TEXT,                        -- as the platform shows it: 'public', 'upwork_only', 'private'
  approval_status    TEXT,
  id_verification    TEXT,                        -- 'verified' / 'unverified'
  badges             TEXT NOT NULL DEFAULT '[]',  -- JSON: [{name, since}]
  completeness_pct   INTEGER,
  connects_balance   INTEGER,
  observed_limits    TEXT NOT NULL DEFAULT '{}',  -- JSON: {field: {limit, checkedOn}}, what the editor actually accepted
  state_read_at      TEXT,
  created_at         TEXT NOT NULL
)`,
  // One row per published change: a full snapshot of every section as JSON.
  // 'captured' = read from the live account (version 0); 'written' = a
  // Platform profile logged in navigator.db's sent_document.
  `CREATE TABLE profile_version (
  id                  INTEGER PRIMARY KEY,
  platform_profile_id INTEGER NOT NULL REFERENCES platform_profile(id),
  published_at        TEXT NOT NULL,
  source              TEXT NOT NULL CHECK (source IN ('captured','written')),
  sent_document_id    INTEGER,                    -- navigator.db sent_document.id; another database, so not a foreign key
  reason              TEXT NOT NULL,
  snapshot            TEXT NOT NULL,              -- JSON: every section as published
  CHECK ((source = 'written') = (sent_document_id IS NOT NULL))
)`,
  `CREATE TRIGGER profile_version_frozen BEFORE UPDATE ON profile_version
  BEGIN SELECT RAISE(ABORT, 'a profile version is never edited: capture a new one'); END`,
  `CREATE TRIGGER profile_version_kept BEFORE DELETE ON profile_version
  BEGIN SELECT RAISE(ABORT, 'a profile version is never removed'); END`,
  // Weekly numbers from the platform's stats page; raw keeps the whole read.
  `CREATE TABLE stats_snapshot (
  id                  INTEGER PRIMARY KEY,
  platform_profile_id INTEGER NOT NULL REFERENCES platform_profile(id),
  taken_at            TEXT NOT NULL,
  period              TEXT NOT NULL,              -- the window the platform reported, e.g. 'last_7_days'
  profile_views       INTEGER,
  invites             INTEGER,
  proposals_sent      INTEGER,
  proposals_viewed    INTEGER,
  interviews          INTEGER,
  hires               INTEGER,
  connects_balance    INTEGER,
  connects_spent      INTEGER,
  earnings_12m        REAL,
  jss                 INTEGER,
  raw                 TEXT NOT NULL DEFAULT '{}'
)`,
  // A posted piece of freelance work. platform 'direct' = a request with no
  // platform. posting_text keeps the posting as captured, since a Gig can be
  // taken down.
  `CREATE TABLE gig (
  id           INTEGER PRIMARY KEY,
  platform     TEXT NOT NULL,
  url          TEXT NOT NULL UNIQUE,
  title        TEXT NOT NULL,
  client_name  TEXT,
  budget_type  TEXT CHECK (budget_type IN ('fixed','hourly')),
  budget_min   REAL,
  budget_max   REAL,
  currency     TEXT,
  posted_at    TEXT,
  invite       INTEGER NOT NULL DEFAULT 0 CHECK (invite IN (0,1)),
  posting_text TEXT,
  captured_at  TEXT NOT NULL
)`,
  // The job seeker's bid on one Gig. A platform Proposal records the profile
  // version live when it was sent, so outcomes can be tied to a version.
  `CREATE TABLE proposal (
  id                  INTEGER PRIMARY KEY,
  gig_id              INTEGER NOT NULL UNIQUE REFERENCES gig(id),
  platform_profile_id INTEGER REFERENCES platform_profile(id),  -- NULL for a direct Gig
  profile_version_id  INTEGER REFERENCES profile_version(id),
  status              TEXT NOT NULL DEFAULT 'prospect' CHECK (status IN (${statusList})),
  skip_reason         TEXT,
  bid_amount          REAL,
  bid_type            TEXT CHECK (bid_type IN ('fixed','hourly')),
  connects_spent      INTEGER,
  sent_at             TEXT,
  outcome_at          TEXT,                       -- when it was won, lost or went unanswered
  notes               TEXT,
  created_at          TEXT NOT NULL,
  updated_at          TEXT NOT NULL,
  CHECK ((status = 'skipped') = (skip_reason IS NOT NULL)),
  CHECK (status IN ('prospect','skipped') OR sent_at IS NOT NULL),
  CHECK (sent_at IS NULL OR platform_profile_id IS NULL OR profile_version_id IS NOT NULL),
  CHECK ((status IN ('won','lost','no_response')) = (outcome_at IS NOT NULL))
)`,
];

export const TABLES = ["platform_profile", "profile_version", "stats_snapshot", "gig", "proposal"] as const;
