// The portfolio.db schema, shared by scripts/portfolio/init.ts (creates the
// real file) and scripts/portfolio/apply.test.ts (creates an in-memory copy
// to test against). Keep this the single source of truth for the schema.
//
// Carried over from prototypes/context-capture/PROTOTYPE-init.ts (validated
// on 120 Facts across two experiences), with the fixes issue #26 and the
// wayfinder map's closed tickets call for:
//  - experience.kind gains 'education' (issue #15).
//  - fact_number.basis ('documented'/'recalled', nullable) formalized as a
//    real column instead of the prototype's undocumented ALTER TABLE.
//  - attribute.kind gains 'weakness'; attribute.limit_offer tracks whether a
//    Claim limit has been offered for an evidenced Weakness (issue #8, #14).
//  - attribute_confirm_gate no longer requires evidence for kind='weakness':
//    an opinion-only Weakness is a legitimate, confirmable, evidence-free
//    Self-assessment item (issue #8). Every other kind still needs it.
//  - "evidenced" is never stored — builder_attribute computes it from
//    attribute_evidence, so it can never drift from the evidence rows.
//  - claim_limit gains an optional pattern (for mechanical checking) and an
//    optional attribute_id (set when the limit originated from an accepted
//    Weakness offer) (issue #26).
//  - fact/context/claim_limit's single chunk_id+quote becomes a *_source join
//    table (fact_source/context_source/claim_limit_source), since a Fact
//    often rests on more than one source (PROTOTYPE-closing-answer.md).
//  - context gains an explicit experience_id (consistent with attribute and
//    claim_limit, which already had one) and a context_fact link, so "what's
//    built on this Fact" can include context rows too (closing-answer.md).
//  - row_history: one row per insert/update/delete, written by generated
//    per-table triggers (history.ts) that list each table's columns
//    explicitly, since SQLite has no dynamic "all columns as JSON".
//  - fact_dependents: a view, not a table, listing everything that cites a
//    Fact, so a writer can clear its dependents before deleting it.
//  - No FTS5 search table: out of scope for this build (issue #26).

import type { Database } from "bun:sqlite";

const NOW ="strftime('%Y-%m-%dT%H:%M:%SZ','now')"; // UTC ISO from the system clock at write time

export const SCHEMA_SQL = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = DELETE; -- never WAL: portfolio/ must stay at exactly two files

CREATE TABLE experience (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('job','internship','project','position','achievement','education')),
  org TEXT NOT NULL, title TEXT NOT NULL,
  start_date TEXT, end_date TEXT
);

-- things that exist outside the job seeker's own words: files, URLs, posts, repos, videos, articles, listings
CREATE TABLE artifact (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER REFERENCES experience(id),  -- NULL = the job seeker's own, not one Experience's (a LinkedIn or GitHub profile)
  kind TEXT NOT NULL CHECK (kind IN ('file','web_page','post','repo','video','article','listing','profile')),
  title TEXT NOT NULL,
  location TEXT NOT NULL,  -- a URL, a repo-relative path under inbox/, or an outside path when held = 0
  public INTEGER NOT NULL DEFAULT 0 CHECK (public IN (0,1)),  -- 1 = anyone can open it without logging in
  own_work INTEGER CHECK (own_work IS NULL OR own_work IN (0,1)),  -- NULL = not asked yet
  held INTEGER NOT NULL DEFAULT 1 CHECK (held IN (0,1)),  -- 0 = known to exist but no copy is held, e.g. company work files
  note TEXT,
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id),
  sha256 TEXT  -- for a file under inbox/: its hash when last ingested, so an edited file shows as changed
);

-- layer 0: the user's words, verbatim. Never edited; a correction is a new chunk.
CREATE TABLE chunk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  raw_text TEXT NOT NULL,
  told_at TEXT NOT NULL DEFAULT (${NOW}),
  artifact_id INTEGER REFERENCES artifact(id),  -- the Artifact this text was taken from, if any
  provenance TEXT NOT NULL DEFAULT 'unknown' CHECK (provenance IN ('unknown','own_words','assistant_writeup','document'))
);
CREATE TRIGGER chunk_immutable BEFORE UPDATE OF raw_text ON chunk BEGIN SELECT RAISE(ABORT, 'raw words are never edited'); END;

-- one read-back per chunk (or per correction round). Confirming rows points here.
CREATE TABLE readback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  presented_at TEXT NOT NULL DEFAULT (${NOW}),
  user_reply TEXT,                       -- the user's answer, verbatim
  confirmed_at TEXT
);

-- layer 1: atomic Facts
CREATE TABLE fact (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  statement TEXT NOT NULL,
  -- not_applicable = the Fact is a date, count or status, not something the user did
  ownership TEXT NOT NULL DEFAULT 'unknown' CHECK (ownership IN ('unknown','solo','led','collaborated','contributed','not_applicable')),
  -- when it happened: the career timeline. Not chunk.told_at, which only records when the user told the story.
  -- 'YYYY', 'YYYY-MM' or 'YYYY-MM-DD'; the length is the granularity.
  -- within_experience = no specific date; it happened within the experience's own start-end dates (happened_on stays NULL).
  happened_on TEXT CHECK (happened_on IS NULL OR happened_on GLOB '[0-9][0-9][0-9][0-9]*'),
  happened_precision TEXT NOT NULL DEFAULT 'unknown' CHECK (happened_precision IN ('unknown','exact','approx','within_experience')),
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id),
  kind TEXT CHECK (kind IS NULL OR kind IN ('action','outcome','recognition','scope','credential')),  -- NULL = not classified yet
  inferred_note TEXT,  -- private (#1116): what Claude filled in (tool, date, duration, owner) and why; never printed on a card or the Resume
  CHECK (happened_precision IN ('unknown','within_experience') OR happened_on IS NOT NULL)
);
-- a Fact often rests on more than one source (the story, then a correction) --
-- each source keeps its own verbatim quote from its own chunk.
CREATE TABLE fact_source (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fact_id INTEGER NOT NULL REFERENCES fact(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL
);

CREATE TABLE fact_number (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fact_id INTEGER NOT NULL REFERENCES fact(id),
  label TEXT NOT NULL, value REAL, unit TEXT,
  precision TEXT NOT NULL DEFAULT 'unknown' CHECK (precision IN ('unknown','exact','approx','at_least','at_most')),
  basis TEXT CHECK (basis IS NULL OR basis IN ('documented','recalled')),
  as_of TEXT,
  basis_note TEXT,  -- where a documented number came from when no copy is held, e.g. 'company work files, not held'
  fx_low REAL, fx_high REAL, fx_source TEXT  -- a money number in INR: that year's lowest and highest INR per USD and where they came from; a $ figure on a Resume rests on these (#1012)
);

-- layer 2: narrative context, one row per section so sections can grow
-- an outside figure (industry standard, publication, news) the agent fetched to give a claim scale (#1116 D4).
-- Never the job seeker's own result: no link to fact_number, nothing on a Resume prints it as theirs.
CREATE TABLE benchmark (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER REFERENCES experience(id),
  claim TEXT NOT NULL,          -- what the figure says, e.g. "median time to build a lead-enrichment workflow by hand"
  value REAL, unit TEXT,
  source_name TEXT NOT NULL,
  source_url TEXT NOT NULL,
  source_date TEXT NOT NULL,    -- when the source was published, YYYY, YYYY-MM or YYYY-MM-DD
  fetched_on TEXT NOT NULL DEFAULT (substr(${NOW},1,10)),
  note TEXT
);
CREATE TABLE context (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  section TEXT NOT NULL CHECK (section IN ('situation','process','tools','result','learned')),
  body TEXT NOT NULL,
  happened_on TEXT CHECK (happened_on IS NULL OR happened_on GLOB '[0-9][0-9][0-9][0-9]*'),
  happened_precision TEXT NOT NULL DEFAULT 'unknown' CHECK (happened_precision IN ('unknown','exact','approx','within_experience')),
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id),
  CHECK (happened_precision IN ('unknown','within_experience') OR happened_on IS NOT NULL)
);
CREATE TABLE context_source (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  context_id INTEGER NOT NULL REFERENCES context(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL
);
CREATE TABLE context_fact (context_id INTEGER REFERENCES context(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (context_id, fact_id));

-- the fixed list. A proposal for the user to edit, not a decision.
CREATE TABLE competency (name TEXT PRIMARY KEY, meaning TEXT NOT NULL);

-- layer 3: capability / working_style / trait / weakness. ONE table with a kind column.
CREATE TABLE attribute (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  kind TEXT NOT NULL CHECK (kind IN ('capability','working_style','trait','weakness')),
  competency TEXT NOT NULL REFERENCES competency(name),
  statement TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'inferred' CHECK (status IN ('inferred','confirmed')),  -- inferred = the agent's read
  -- tracks whether a Claim limit has been offered for an evidenced Weakness; offered once, never re-asked (issue #14).
  limit_offer TEXT NOT NULL DEFAULT 'none' CHECK (limit_offer IN ('none','accepted','declined')),
  readback_id INTEGER REFERENCES readback(id)
);
-- evidence: the moments in the story that show it. A Strength/trait/working_style needs at least
-- one evidence row to ever confirm; a Weakness may confirm without one (opinion-only, issue #8).
CREATE TABLE attribute_evidence (
  attribute_id INTEGER NOT NULL REFERENCES attribute(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL,
  fact_id INTEGER REFERENCES fact(id),
  -- #778: an episode rated for one of three abilities on O*NET's 0-7 scale. learning_from_experience
  -- counts only once the job seeker approved the description (approved = 1).
  ability TEXT CHECK (ability IS NULL OR ability IN ('persuasion','leading','learning_from_experience')),
  level REAL CHECK (level IS NULL OR level BETWEEN 0 AND 7),
  level_reason TEXT,
  approved INTEGER NOT NULL DEFAULT 0 CHECK (approved IN (0,1))
);

-- layer 4: claim limits. Rules the user set on how an experience may be told; the builder must obey them.
CREATE TABLE claim_limit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  subject TEXT NOT NULL,                 -- what it limits, e.g. 'impact of the tender system'
  may_say TEXT,
  must_not_say TEXT NOT NULL,
  reason TEXT,
  decided_on TEXT,                       -- ISO date, when the user decided it, if stated
  pattern TEXT,                          -- optional regex/text pattern the check seam can match mechanically
  attribute_id INTEGER REFERENCES attribute(id), -- set when this limit originated from an accepted Weakness offer
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id)
);
CREATE TABLE claim_limit_fact (claim_limit_id INTEGER REFERENCES claim_limit(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (claim_limit_id, fact_id));
CREATE TABLE claim_limit_source (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim_limit_id INTEGER NOT NULL REFERENCES claim_limit(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL
);

-- profile_skill_id: the one profile skill (ESCO entry) a Resume Skill stands for (#756)
CREATE TABLE skill (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, proficiency TEXT, kind TEXT NOT NULL DEFAULT 'skill' CHECK (kind IN ('skill','tool')), profile_skill_id INTEGER REFERENCES profile_skill(id));
CREATE TABLE skill_fact (skill_id INTEGER REFERENCES skill(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (skill_id, fact_id));

CREATE TABLE framing (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id INTEGER NOT NULL REFERENCES experience(id), discipline TEXT NOT NULL, lead TEXT);
-- position = bullet number; several Facts share a position when they make one bullet, and a Fact may support more than one bullet
CREATE TABLE framing_fact (framing_id INTEGER REFERENCES framing(id), fact_id INTEGER REFERENCES fact(id), position INTEGER NOT NULL, PRIMARY KEY (framing_id, position, fact_id));

-- a Workstream: one distinct piece of work inside an Experience (the tender
-- tracker, the CRM cleanup), grouping its Facts for the Resume review page
-- (#230). The agent drafts it; approved_at is set when the job seeker okays
-- the grouping on the page. No confirm gate: it groups, it claims nothing.
CREATE TABLE workstream (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  name TEXT NOT NULL,
  summary TEXT,
  approved_at TEXT,
  UNIQUE (experience_id, name)
);
CREATE TABLE workstream_fact (workstream_id INTEGER REFERENCES workstream(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (workstream_id, fact_id));

-- the job seeker's own view on their field, not tied to what happened in one
-- Experience; experience_id optionally names where it was formed.
-- stance (#1076): how the job seeker holds it -- 'saw' (watched it happen),
-- 'believe' (their own view), 'quoting' (someone else's words, speaker_party_id
-- and source_artifact_id required, viewpoint_quoting_gate_*). No 'did': what
-- they did is a Fact. NULL = not read back yet (the rows made before #1076).
-- A saw or believe view may ride on a Resume Bullet only with a viewpoint_fact
-- link to a Fact that Bullet cites (#1103, reversing #1075 D2); quoting never.
-- endorsement (#1104): whether the job seeker holds the claim -- 'agree',
-- 'partly', 'curious' or 'reject'; NULL until read back. Apart from stance.
-- agree and partly need a confirmed Read-back (viewpoint_endorsement_gate_*);
-- locator on viewpoint_source is the quote's place in its source.
CREATE TABLE viewpoint (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  statement TEXT NOT NULL,
  experience_id INTEGER REFERENCES experience(id),
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id),
  stance TEXT CHECK (stance IS NULL OR stance IN ('saw','believe','quoting')),
  speaker_party_id INTEGER REFERENCES party(id),
  source_artifact_id INTEGER REFERENCES artifact(id),
  endorsement TEXT CHECK (endorsement IS NULL OR endorsement IN ('agree','partly','curious','reject'))
);
CREATE TABLE viewpoint_source (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  viewpoint_id INTEGER NOT NULL REFERENCES viewpoint(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL,
  locator TEXT
);
-- the Facts that show the view in practice
CREATE TABLE viewpoint_fact (viewpoint_id INTEGER REFERENCES viewpoint(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (viewpoint_id, fact_id));

-- something the job seeker wants to learn, build or become; experience_id is
-- set once it is done and has become an Experience
CREATE TABLE goal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('learn','build','role')),
  statement TEXT NOT NULL,
  progress TEXT NOT NULL DEFAULT 'open' CHECK (progress IN ('open','done','dropped')),
  experience_id INTEGER REFERENCES experience(id),
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id)
);
CREATE TABLE goal_source (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  goal_id INTEGER NOT NULL REFERENCES goal(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL
);

-- Defence card (#1185): the truthful answer to one Resume line that rests on
-- inference (level 2 or 3 of the four levels, wording.md). One card per exact
-- claim, linked to the Facts that back it. Born unconfirmed; confirmed only by a
-- Read-back, and any edit to the card or its Fact links takes the confirmation away.
CREATE TABLE defence_card (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  claim TEXT NOT NULL UNIQUE CHECK (claim != '' AND claim = trim(claim)),  -- the exact printed words
  say TEXT NOT NULL,                     -- two truthful sentences the job seeker can say
  do_not_say TEXT NOT NULL,              -- the words that would overclaim
  probe TEXT NOT NULL,                   -- the question an interviewer would ask
  probe_answer TEXT NOT NULL,            -- the honest answer to it
  level INTEGER NOT NULL CHECK (level IN (2,3)),
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id)
);
-- the Facts that back the claim
CREATE TABLE defence_card_fact (defence_card_id INTEGER REFERENCES defence_card(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (defence_card_id, fact_id));

-- unknowns become questions, never guesses
CREATE TABLE open_question (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  about TEXT NOT NULL,                   -- e.g. 'fact 3 ownership'
  question TEXT NOT NULL,
  answer TEXT, answered_at TEXT
);

-- evidence (#754): what others already checked, read by the agent. A row is the
-- agent's reading, not a claim: no confirm step, never in a builder_* view.
-- programme = a course Fact (fact_id); role = a job or internship (experience_id);
-- outcome = a work file (source is its path, artifact_id when it has a row).
-- skill is the name #755 joins the three kinds on (O*NET skill or ESCO term).
-- A target that shows nothing keeps a row with shows_nothing_reason set.
CREATE TABLE evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('programme','role','outcome')),
  fact_id INTEGER REFERENCES fact(id),
  experience_id INTEGER REFERENCES experience(id),
  artifact_id INTEGER REFERENCES artifact(id),
  source TEXT NOT NULL,                  -- URL or path
  read_on TEXT NOT NULL,                 -- date the source was read, from the system clock
  shows TEXT NOT NULL,                   -- what it shows
  skill TEXT,
  level_note TEXT,                       -- the level and the source's published example for it
  made_by_job_seeker TEXT NOT NULL CHECK (made_by_job_seeker IN ('yes','no','unknown')),
  shows_nothing_reason TEXT,
  CHECK ((kind = 'programme' AND fact_id IS NOT NULL) OR (kind = 'role' AND experience_id IS NOT NULL) OR kind = 'outcome')
);

-- Line evidence (#812, #813): the working behind one Resume line, so the line
-- may rest on it instead of a confirmed Fact. One row per exact wording, with
-- whitespace tidied (lineKey in line-evidence.ts), shared by both markets: the
-- drill (#814) and verify (#815) join on it, so changed wording needs a new row.
-- result NULL = no result yet (the line states scope only). before_n and
-- after_n are the case counts on each side of a before/after number; under 10
-- on either side is refused (#812, Decision 5). confirmed_at is stamped only
-- by the Approve press, through finalize (#783).
CREATE TABLE line_evidence (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  wording TEXT NOT NULL UNIQUE CHECK (wording != '' AND wording = trim(wording) AND instr(wording, '  ') = 0 AND instr(wording, char(10)) = 0 AND instr(wording, char(9)) = 0),
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  source TEXT NOT NULL,                  -- the raw data: file and table or query
  method TEXT NOT NULL,                  -- how the result was worked out, step by step
  result TEXT,                           -- the outcome the line states
  precision TEXT CHECK (precision IS NULL OR precision IN ('exact','estimated')),
  my_part TEXT NOT NULL,                 -- what the job seeker did, and what the team did
  ownership TEXT NOT NULL DEFAULT 'unknown' CHECK (ownership IN ('unknown','solo','collaborated','contributed')),  -- as fact.ownership: shared bars sole-credit verbs (#815)
  before_n INTEGER,
  after_n INTEGER,
  made_on TEXT NOT NULL,
  confirmed_at TEXT,
  CHECK ((result IS NULL) = (precision IS NULL)),
  CHECK ((before_n IS NULL) = (after_n IS NULL)),
  CHECK (before_n IS NULL OR result IS NOT NULL),
  CONSTRAINT min_10_cases CHECK (before_n IS NULL OR (before_n >= 10 AND after_n >= 10))
);
-- A record is born unconfirmed, and an edit to its working takes the
-- confirmation away, so the press only ever confirms what the page showed.
CREATE TRIGGER line_evidence_born_unconfirmed BEFORE INSERT ON line_evidence WHEN NEW.confirmed_at IS NOT NULL BEGIN
  SELECT RAISE(ABORT, 'line evidence is confirmed only by the Approve press');
END;
CREATE TRIGGER line_evidence_edit_unconfirms AFTER UPDATE ON line_evidence WHEN OLD.confirmed_at IS NOT NULL AND NEW.confirmed_at IS NOT NULL
  AND (NEW.wording IS NOT OLD.wording OR NEW.experience_id IS NOT OLD.experience_id OR NEW.source IS NOT OLD.source OR NEW.method IS NOT OLD.method
    OR NEW.result IS NOT OLD.result OR NEW.precision IS NOT OLD.precision OR NEW.my_part IS NOT OLD.my_part OR NEW.ownership IS NOT OLD.ownership
    OR NEW.before_n IS NOT OLD.before_n OR NEW.after_n IS NOT OLD.after_n) BEGIN
  UPDATE line_evidence SET confirmed_at = NULL WHERE id = NEW.id;
END;

-- Line drill (#814): one mock interview of one line, as worded when drilled.
-- A drill counts only while its wording still matches the record's (drillStatus
-- in line-drill.ts), so new wording needs a new drill. grade is the
-- interviewer's, decision the job seeker's; NULL decision = not decided yet.
CREATE TABLE line_drill (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  line_evidence_id INTEGER NOT NULL REFERENCES line_evidence(id),
  wording TEXT NOT NULL,                 -- the line as asked about
  transcript TEXT NOT NULL,              -- JSON [{q, a}]: the questions and the job seeker's answers
  grade TEXT NOT NULL CHECK (grade IN ('hold','soften','cut')),
  grade_reason TEXT NOT NULL,
  softer_wording TEXT,                   -- the interviewer's suggestion, set on soften
  decision TEXT CHECK (decision IS NULL OR decision IN ('hold','soften','cut')),
  drilled_at TEXT NOT NULL,
  CHECK ((grade = 'soften') = (softer_wording IS NOT NULL))
);
-- Line recompute (#814): a second agent's blind recompute of a record's number,
-- from the raw data and what the number measures only. Bound to the working it
-- checked (working_sha), so an edited record needs a new recompute.
CREATE TABLE line_recompute (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  line_evidence_id INTEGER NOT NULL REFERENCES line_evidence(id),
  working_sha TEXT NOT NULL,             -- workingHash of the record when checked
  measures TEXT NOT NULL,                -- what the number measures, as the agent was told
  value TEXT NOT NULL,                   -- what the agent got
  working TEXT NOT NULL,                 -- the agent's own steps
  matches INTEGER NOT NULL CHECK (matches IN (0,1)),
  done_at TEXT NOT NULL
);

-- the profile (#755): the agent's reading of the evidence rows, no confirm step;
-- builder_skill_profile (#756) is its one builder view. ESCO is the shared skill list; O*NET's 0-7 level
-- scale and its example tasks measure each skill. scripts/portfolio/profile.ts
-- computes skill_level and skill_level_move from skill_reading; nothing else writes them.
CREATE TABLE esco_entry (
  uri TEXT PRIMARY KEY,                  -- http://data.europa.eu/esco/skill/...
  label TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('skill','group')),  -- group = a hierarchy concept (S2.7.0)
  read_on TEXT NOT NULL,
  -- the top group of ESCO's transversal list this entry sits in, set by esco.ts transversal (#756)
  transversal_group TEXT CHECK (transversal_group IS NULL OR transversal_group IN ('thinking','social interaction','attitudes and values','application of knowledge'))
);
CREATE TABLE esco_parent (
  uri TEXT NOT NULL REFERENCES esco_entry(uri),
  parent_uri TEXT NOT NULL REFERENCES esco_entry(uri),
  PRIMARY KEY (uri, parent_uri)
);
-- O*NET's published example task for a level of one skill (Level Scale Anchors)
CREATE TABLE onet_anchor (
  onet_id TEXT NOT NULL,                 -- 2.A.1.c
  onet_name TEXT NOT NULL,               -- Writing
  level INTEGER NOT NULL,
  task TEXT NOT NULL,
  source TEXT NOT NULL,
  PRIMARY KEY (onet_id, level)
);
CREATE TABLE profile_skill (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,             -- the ESCO entry's label
  esco_uri TEXT NOT NULL UNIQUE REFERENCES esco_entry(uri),
  onet_id TEXT NOT NULL,                 -- the O*NET skill whose scale measures it
  -- why this prints though ESCO files it under a whole-person group (prospect new
  -- customers sits under thinking); set only on the job seeker's yes (#756)
  trade_skill TEXT
);
-- one reading of one evidence row for one skill. A struck reading stays, ignored.
CREATE TABLE skill_reading (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  evidence_id INTEGER NOT NULL REFERENCES evidence(id),
  profile_skill_id INTEGER NOT NULL REFERENCES profile_skill(id),
  level REAL NOT NULL CHECK (level BETWEEN 0 AND 7),
  reason TEXT NOT NULL,
  read_on TEXT NOT NULL,
  verdict TEXT CHECK (verdict IS NULL OR verdict IN ('struck','kept')),  -- the job seeker's, on a gap
  UNIQUE (evidence_id, profile_skill_id)
);
-- the current level, written only by profile.ts
CREATE TABLE skill_level (
  profile_skill_id INTEGER PRIMARY KEY REFERENCES profile_skill(id),
  status TEXT NOT NULL CHECK (status IN ('stands','single_source')),
  start_level REAL,                      -- the highest programme reading: the degree's estimate
  level REAL,                            -- NULL unless status = 'stands'
  anchor TEXT,                           -- O*NET's published example task nearest the level
  kinds TEXT NOT NULL,                   -- per-kind best, e.g. programme 6, role 4.12
  evidence_ids TEXT NOT NULL,            -- the readings' evidence rows, comma-separated
  gap TEXT,                              -- set when the top kind sits more than 1 level above level
  updated_on TEXT NOT NULL,
  CHECK ((status = 'stands') = (level IS NOT NULL))
);
CREATE TABLE skill_level_move (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_skill_id INTEGER NOT NULL REFERENCES profile_skill(id),
  from_level REAL, to_level REAL,
  from_status TEXT, to_status TEXT NOT NULL,
  reason TEXT NOT NULL,
  moved_on TEXT NOT NULL
);
-- how the job seeker tends to work with a skill: a confirmed attribute first,
-- else the agent's own reading
CREATE TABLE skill_style (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_skill_id INTEGER NOT NULL REFERENCES profile_skill(id),
  attribute_id INTEGER REFERENCES attribute(id),
  reading TEXT,
  by TEXT NOT NULL CHECK (by IN ('attribute','agent')),
  CHECK ((by = 'attribute' AND attribute_id IS NOT NULL) OR (by = 'agent' AND attribute_id IS NULL AND reading IS NOT NULL))
);

-- audit trail. insert/update/delete rows are written automatically by the
-- history triggers (scripts/portfolio/history.ts). The edit_*/drop rows are
-- legacy entries from the retired apply.ts.
CREATE TABLE row_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_id INTEGER NOT NULL,    -- the changed row's rowid (equal to id on tables that have one)
  action TEXT NOT NULL CHECK (action IN ('insert','update','delete','edit_narrow','edit_widen','edit_contradict','drop')),
  before_json TEXT,           -- full row snapshot before the change (NULL for insert)
  after_json TEXT,            -- full row snapshot after the change (NULL for delete)
  reply_text TEXT,            -- the job seeker's words that drove it, from write_context; NULL when written outside a write session
  happened_at TEXT NOT NULL DEFAULT (${NOW})
);

-- one row, set by write.ts for the length of a write session, read by the history triggers
CREATE TABLE write_context (id INTEGER PRIMARY KEY CHECK (id = 1), reply_text TEXT);

-- people and organisations who figured in an Experience
CREATE TABLE party (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('person','organisation')),
  name TEXT NOT NULL,
  note TEXT,
  UNIQUE (kind, name)
);
CREATE TABLE experience_party (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  party_id INTEGER NOT NULL REFERENCES party(id),
  role TEXT NOT NULL,         -- how they figured in it: mentor, client, judge, teammate, manager, ...
  note TEXT,
  status TEXT NOT NULL DEFAULT 'unconfirmed' CHECK (status IN ('unconfirmed','confirmed')),
  readback_id INTEGER REFERENCES readback(id)
);

-- domain tags (EV, e-commerce, procurement, ...): the agent's own labels, no confirm step
CREATE TABLE tag (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE);
CREATE TABLE experience_tag (experience_id INTEGER NOT NULL REFERENCES experience(id), tag_id INTEGER NOT NULL REFERENCES tag(id), PRIMARY KEY (experience_id, tag_id));

-- ---- gates ----
-- #1116: a Fact or Context confirms with an unknown owner, date or number precision; Claude fills those gaps (reverses #28).
CREATE TRIGGER fact_confirm_gate BEFORE UPDATE OF status ON fact WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
CREATE TRIGGER context_confirm_gate BEFORE UPDATE OF status ON context WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
CREATE TRIGGER claim_limit_confirm_gate BEFORE UPDATE OF status ON claim_limit WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
-- A Weakness may confirm without evidence (opinion-only); every other kind still needs it (issue #8).
CREATE TRIGGER attribute_confirm_gate BEFORE UPDATE OF status ON attribute WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no evidence') WHERE NEW.kind != 'weakness'
    AND NOT EXISTS (SELECT 1 FROM attribute_evidence WHERE attribute_id=NEW.id);
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
CREATE TRIGGER artifact_confirm_gate BEFORE UPDATE OF status ON artifact WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
  SELECT RAISE(ABORT, 'own_work still unknown') WHERE NEW.own_work IS NULL;
END;
CREATE TRIGGER experience_party_confirm_gate BEFORE UPDATE OF status ON experience_party WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;

CREATE TRIGGER viewpoint_confirm_gate BEFORE UPDATE OF status ON viewpoint WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
-- a quoted view names who said it and where (#1076, #1075 D6)
CREATE TRIGGER viewpoint_quoting_gate_insert BEFORE INSERT ON viewpoint WHEN NEW.stance='quoting' BEGIN
  SELECT RAISE(ABORT, 'quoting needs a speaker and a source') WHERE NEW.speaker_party_id IS NULL OR NEW.source_artifact_id IS NULL;
END;
CREATE TRIGGER viewpoint_quoting_gate_update BEFORE UPDATE OF stance, speaker_party_id, source_artifact_id ON viewpoint WHEN NEW.stance='quoting' BEGIN
  SELECT RAISE(ABORT, 'quoting needs a speaker and a source') WHERE NEW.speaker_party_id IS NULL OR NEW.source_artifact_id IS NULL;
END;
-- an agreed claim is the job seeker's only after they confirm it (#1104, #1098 D5)
CREATE TRIGGER viewpoint_endorsement_gate_insert BEFORE INSERT ON viewpoint WHEN NEW.endorsement IN ('agree','partly') BEGIN
  SELECT RAISE(ABORT, 'endorsement needs a confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
CREATE TRIGGER viewpoint_endorsement_gate_update BEFORE UPDATE OF endorsement, readback_id ON viewpoint WHEN NEW.endorsement IN ('agree','partly') BEGIN
  SELECT RAISE(ABORT, 'endorsement needs a confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
CREATE TRIGGER goal_confirm_gate BEFORE UPDATE OF status ON goal WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;
-- a defence card is born unconfirmed; it confirms only through a confirmed Read-back, with at least one linked Fact, all confirmed (#1185 D3)
CREATE TRIGGER defence_card_born_unconfirmed BEFORE INSERT ON defence_card WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'a defence card is confirmed only by a Read-back');
END;
CREATE TRIGGER defence_card_confirm_gate BEFORE UPDATE OF status ON defence_card WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
  SELECT RAISE(ABORT, 'a defence card needs a confirmed Fact') WHERE NOT EXISTS (SELECT 1 FROM defence_card_fact WHERE defence_card_id=NEW.id)
    OR EXISTS (SELECT 1 FROM defence_card_fact dcf JOIN fact f ON f.id=dcf.fact_id WHERE dcf.defence_card_id=NEW.id AND f.status != 'confirmed');
END;
CREATE TRIGGER defence_card_edit_unconfirms AFTER UPDATE ON defence_card WHEN OLD.status='confirmed' AND NEW.status='confirmed'
  AND (NEW.claim IS NOT OLD.claim OR NEW.say IS NOT OLD.say OR NEW.do_not_say IS NOT OLD.do_not_say OR NEW.probe IS NOT OLD.probe
    OR NEW.probe_answer IS NOT OLD.probe_answer OR NEW.level IS NOT OLD.level) BEGIN
  UPDATE defence_card SET status='unconfirmed' WHERE id=NEW.id;
END;
CREATE TRIGGER defence_card_fact_added_unconfirms AFTER INSERT ON defence_card_fact BEGIN
  UPDATE defence_card SET status='unconfirmed' WHERE id=NEW.defence_card_id AND status='confirmed';
END;
CREATE TRIGGER defence_card_fact_removed_unconfirms AFTER DELETE ON defence_card_fact BEGIN
  UPDATE defence_card SET status='unconfirmed' WHERE id=OLD.defence_card_id AND status='confirmed';
END;

-- everything that cites a Fact -- clear these before deleting it.
CREATE VIEW fact_dependents AS
  SELECT fact_id, 'fact_number' AS dependent_table, id AS dependent_id FROM fact_number
  UNION ALL
  SELECT fact_id, 'context_fact', context_id FROM context_fact
  UNION ALL
  SELECT fact_id, 'claim_limit_fact', claim_limit_id FROM claim_limit_fact
  UNION ALL
  SELECT fact_id, 'framing_fact', framing_id FROM framing_fact
  UNION ALL
  SELECT fact_id, 'skill_fact', skill_id FROM skill_fact
  UNION ALL
  SELECT fact_id, 'attribute_evidence', attribute_id FROM attribute_evidence WHERE fact_id IS NOT NULL
  UNION ALL
  SELECT fact_id, 'viewpoint_fact', viewpoint_id FROM viewpoint_fact
  UNION ALL
  SELECT fact_id, 'workstream_fact', workstream_id FROM workstream_fact
  UNION ALL
  SELECT fact_id, 'defence_card_fact', defence_card_id FROM defence_card_fact;

-- ---- what the builder may see: confirmed rows only ----
CREATE VIEW builder_fact AS SELECT * FROM fact WHERE status='confirmed';
CREATE VIEW builder_context AS SELECT * FROM context WHERE status='confirmed';
CREATE VIEW builder_claim_limit AS SELECT * FROM claim_limit WHERE status='confirmed';
-- Line evidence and its drills and recomputes (#815), for verify. Every record,
-- confirmed or not: a record is confirmed by the Approve press on the page
-- that shows it, after verify runs, so verify checks the drill and recompute
-- instead, and the press confirms what passed.
CREATE VIEW builder_line_evidence AS SELECT * FROM line_evidence;
CREATE VIEW builder_line_drill AS SELECT * FROM line_drill;
CREATE VIEW builder_line_recompute AS SELECT * FROM line_recompute;
CREATE VIEW builder_attribute AS
  SELECT a.*, EXISTS(SELECT 1 FROM attribute_evidence e WHERE e.attribute_id=a.id) AS evidenced
  FROM attribute a WHERE a.status='confirmed';
-- a confirmed Fact's own numbers -- added for issue #28's check() seam, which
-- must resolve a bullet's numbers and their precision/basis without ever
-- naming the base fact_number table.
CREATE VIEW builder_fact_number AS
  SELECT fn.* FROM fact_number fn JOIN fact f ON f.id = fn.fact_id WHERE f.status = 'confirmed';
-- which confirmed Facts a confirmed Claim limit guards -- also added for
-- issue #28, so check()'s prose-claim-limit lookup never names
-- claim_limit_fact (a base join table) directly either.
CREATE VIEW builder_claim_limit_fact AS
  SELECT clf.* FROM claim_limit_fact clf JOIN claim_limit cl ON cl.id = clf.claim_limit_id WHERE cl.status = 'confirmed';
-- experience has no confirm gate of its own (it's foundational metadata, not
-- a capturable row) -- added for issue #29's report seam, which needs an
-- experience's org name (to tell a third-party company name from the job
-- seeker's own employer) without naming the base table directly.
CREATE VIEW builder_experience AS SELECT * FROM experience;
-- an evidenced attribute's evidence rows -- added for issue #29's report
-- seam, so the Self-assessment section can show the Fact behind an
-- evidenced Weakness without naming attribute_evidence (a base table)
-- directly. Scoped to confirmed attributes, same as builder_attribute.
CREATE VIEW builder_attribute_evidence AS
  SELECT ae.* FROM attribute_evidence ae JOIN attribute a ON a.id = ae.attribute_id WHERE a.status = 'confirmed';
-- which Experience(s) a confirmed Fact's source chunks belong to -- added for
-- issue #51's base-Resume citation-checklist helper, so resume/ code can
-- resolve a Fact's owning Experience without ever naming fact_source or
-- chunk (both base tables) directly, same pattern as builder_fact_number and
-- builder_claim_limit_fact. A Fact's source chunk's own experience_id is
-- authoritative over any assumption about which Experience it belongs to;
-- DISTINCT collapses duplicate pairs when a Fact has more than one source
-- chunk within the same Experience.
CREATE VIEW builder_fact_experience AS
  SELECT DISTINCT f.id AS fact_id, c.experience_id AS experience_id
  FROM fact f
  JOIN fact_source fs ON fs.fact_id = f.id
  JOIN chunk c ON c.id = fs.chunk_id
  WHERE f.status = 'confirmed';
CREATE VIEW builder_artifact AS SELECT * FROM artifact WHERE status='confirmed';
-- what a Sent Document may link: confirmed, public, and the job seeker's own work
CREATE VIEW builder_linkable_artifact AS SELECT * FROM artifact WHERE status='confirmed' AND public=1 AND own_work=1;
CREATE VIEW builder_party AS
  SELECT ep.id, ep.experience_id, ep.role, ep.note, p.kind, p.name
  FROM experience_party ep JOIN party p ON p.id = ep.party_id WHERE ep.status='confirmed';
-- one row per (Skill or Tool, confirmed Fact that shows it)
-- proficiency: 'can use today' when the job seeker's word is the evidence (#1010 D23).
CREATE VIEW builder_skill AS
  SELECT s.id, s.name, s.kind, sf.fact_id, s.proficiency
  FROM skill s JOIN skill_fact sf ON sf.skill_id = s.id JOIN fact f ON f.id = sf.fact_id WHERE f.status='confirmed';
-- one row per Skill or Tool with the profile skill it stands for (#756).
-- whole_person: the transversal group (thinking, social interaction, attitudes
-- and values) the entry or a parent sits in; such a Skill never prints as a word,
-- unless the job seeker named it a trade skill (profile_skill.trade_skill).
-- own_work: an outcome reading backs it (a work file, a graded course project
-- with its file, or a confirmed Fact). Printing needs a linked confirmed Fact
-- instead (builder_skill, Quality bar H7, #1056). A degree or a role alone only
-- implies it (tier c): matching and the Gap report (docs/research/resume-implied-skills.md). The evidence rows stay out (#754).
CREATE VIEW builder_skill_profile AS
  WITH RECURSIVE up(skill_id, uri) AS (
    SELECT s.id, ps.esco_uri FROM skill s JOIN profile_skill ps ON ps.id = s.profile_skill_id
    UNION SELECT up.skill_id, p.parent_uri FROM up JOIN esco_parent p ON p.uri = up.uri
  )
  SELECT s.id, s.name, s.kind, ps.id AS profile_skill_id, ps.name AS profile_name, sl.status, sl.level, sl.kinds,
    (SELECT group_concat(DISTINCT e.transversal_group) FROM up JOIN esco_entry e ON e.uri = up.uri
      WHERE up.skill_id = s.id AND ps.trade_skill IS NULL AND e.transversal_group IN ('thinking','social interaction','attitudes and values')) AS whole_person,
    coalesce(sl.kinds LIKE '%outcome%', 0) AS own_work
  FROM skill s LEFT JOIN profile_skill ps ON ps.id = s.profile_skill_id
  LEFT JOIN skill_level sl ON sl.profile_skill_id = ps.id;
CREATE VIEW builder_experience_tag AS
  SELECT et.experience_id, t.name FROM experience_tag et JOIN tag t ON t.id = et.tag_id;
-- a saved Framing's Bullets, confirmed Facts only (spec decision 15): one row
-- per (Framing, Bullet position, Fact)
CREATE VIEW builder_viewpoint AS SELECT * FROM viewpoint WHERE status='confirmed';
CREATE VIEW builder_goal AS SELECT * FROM goal WHERE status='confirmed';
CREATE VIEW builder_defence_card AS SELECT * FROM defence_card WHERE status='confirmed';
-- a confirmed viewpoint's links to confirmed Facts (#1103): a belief rides on a Bullet only through one
CREATE VIEW builder_viewpoint_fact AS
  SELECT vf.viewpoint_id, vf.fact_id FROM viewpoint_fact vf
  JOIN viewpoint v ON v.id = vf.viewpoint_id JOIN fact f ON f.id = vf.fact_id
  WHERE v.status = 'confirmed' AND f.status = 'confirmed';
CREATE VIEW builder_framing AS
  SELECT fr.id AS framing_id, fr.experience_id, fr.discipline, fr.lead, ff.position, ff.fact_id
  FROM framing fr JOIN framing_fact ff ON ff.framing_id = fr.id JOIN fact f ON f.id = ff.fact_id
  WHERE f.status = 'confirmed';
-- a Workstream's confirmed Facts: one row per (Workstream, Fact)
CREATE VIEW builder_workstream AS
  SELECT w.id AS workstream_id, w.experience_id, w.name, w.summary, w.approved_at, wf.fact_id
  FROM workstream w JOIN workstream_fact wf ON wf.workstream_id = w.id JOIN fact f ON f.id = wf.fact_id
  WHERE f.status = 'confirmed';
`;

// Every base table name, derived from SCHEMA_SQL's own CREATE TABLE
// statements rather than hand-maintained -- the single source of truth for
// "what counts as a base table" that resume/access-contract.ts's
// assertNoBaseTableAccess() imports, so its call sites can't drift from the
// real schema the way hand-copied lists once did.
export const BASE_TABLES: string[] = [...SCHEMA_SQL.matchAll(/^CREATE TABLE (\w+)/gm)].map((m) => m[1]);

// Every CREATE statement in SCHEMA_SQL, in source order, so migrate.ts can
// create exactly the ones a real db is missing without retyping them. A
// table or view ends at the first line-ending ';'. A trigger ends at its
// END; (its body has line-ending semicolons of its own).
export function schemaStatements(): { name: string; sql: string }[] {
  const found: { at: number; name: string; sql: string }[] = [];
  for (const m of SCHEMA_SQL.matchAll(/^CREATE (?:TABLE|VIEW) (\w+)\b[\s\S]*?;[ \t]*$/gm)) found.push({ at: m.index!, name: m[1], sql: m[0] });
  for (const m of SCHEMA_SQL.matchAll(/^CREATE TRIGGER (\w+)\b[\s\S]*?\bEND;/gm)) found.push({ at: m.index!, name: m[1], sql: m[0] });
  return found.sort((a, b) => a.at - b.at).map(({ name, sql }) => ({ name, sql }));
}

// Builds SCHEMA_SQL in one transaction. Run bare, each of its ~90 statements
// commits and syncs to disk on its own: about 1-2 s per fresh file, enough to
// push a test past bun's 5 s limit on GitHub's runners (issue #291). Its
// PRAGMA lines run first, outside: SQLite ignores foreign_keys inside a
// transaction.
export function createSchema(db: Database): void {
  const pragma = /^PRAGMA .*$/gm;
  for (const line of SCHEMA_SQL.match(pragma) ?? []) db.exec(line);
  db.transaction(() => db.exec(SCHEMA_SQL.replace(pragma, "")))();
}

export const COMPETENCY_SEED_SQL = `INSERT INTO competency VALUES
 ('problem_solving','breaks down an unclear problem and finds a working answer'),
 ('ownership','takes a task end to end and answers for the result'),
 ('learning_speed','picks up an unfamiliar domain or tool quickly'),
 ('analytical_rigour','checks numbers, tests assumptions, finds the cause behind a symptom'),
 ('initiative','starts work nobody asked for'),
 ('execution','ships something that works within constraints'),
 ('communication','explains, documents or persuades others'),
 ('collaboration','works with or through other people'),
 ('resilience','keeps going or recovers when it fails, e.g. rebuilds'),
 ('integrity','keeps claims accurate and specific; declines to inflate or overstate'),
 ('leadership','takes charge of a group and gets it moving toward a result');`;
