-- portfolio.db's schema as of 2026-09-24, before schema v2. Used by migrate.test.ts.
CREATE TABLE experience (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('job','internship','project','position','achievement','education')),
  org TEXT NOT NULL, title TEXT NOT NULL,
  start_date TEXT, end_date TEXT
);

CREATE TABLE chunk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  experience_id INTEGER NOT NULL REFERENCES experience(id),
  raw_text TEXT NOT NULL,
  told_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TRIGGER chunk_immutable BEFORE UPDATE OF raw_text ON chunk BEGIN SELECT RAISE(ABORT, 'raw words are never edited'); END;

CREATE TABLE readback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  presented_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now')),
  user_reply TEXT,                       -- the user's answer, verbatim
  confirmed_at TEXT
);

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
  CHECK (happened_precision IN ('unknown','within_experience') OR happened_on IS NOT NULL)
);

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
  as_of TEXT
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

CREATE TABLE competency (name TEXT PRIMARY KEY, meaning TEXT NOT NULL);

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

CREATE TABLE attribute_evidence (
  attribute_id INTEGER NOT NULL REFERENCES attribute(id),
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  quote TEXT NOT NULL,
  fact_id INTEGER REFERENCES fact(id)
);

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

CREATE TABLE skill (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL UNIQUE, proficiency TEXT);

CREATE TABLE skill_fact (skill_id INTEGER REFERENCES skill(id), fact_id INTEGER REFERENCES fact(id), PRIMARY KEY (skill_id, fact_id));

CREATE TABLE framing (id INTEGER PRIMARY KEY AUTOINCREMENT, experience_id INTEGER NOT NULL REFERENCES experience(id), discipline TEXT NOT NULL, lead TEXT);

CREATE TABLE framing_fact (framing_id INTEGER REFERENCES framing(id), fact_id INTEGER REFERENCES fact(id), position INTEGER NOT NULL, PRIMARY KEY (framing_id, position, fact_id));

CREATE TABLE open_question (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  chunk_id INTEGER NOT NULL REFERENCES chunk(id),
  about TEXT NOT NULL,                   -- e.g. 'fact 3 ownership'
  question TEXT NOT NULL,
  answer TEXT, answered_at TEXT
);

CREATE TABLE row_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  row_id INTEGER NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('edit_narrow','edit_widen','edit_contradict','drop')),
  before_json TEXT,           -- full row snapshot before the change (NULL for add)
  after_json TEXT,            -- full row snapshot after the change (NULL for drop)
  reply_text TEXT NOT NULL,   -- the user's own words, verbatim, that drove this change
  happened_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE TRIGGER fact_confirm_gate BEFORE UPDATE OF status ON fact WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
  SELECT RAISE(ABORT, 'ownership still unknown') WHERE NEW.ownership='unknown';
  SELECT RAISE(ABORT, 'date still unknown') WHERE NEW.happened_precision='unknown';
  SELECT RAISE(ABORT, 'a number has unknown precision') WHERE EXISTS (SELECT 1 FROM fact_number WHERE fact_id=NEW.id AND precision='unknown');
END;

CREATE TRIGGER context_confirm_gate BEFORE UPDATE OF status ON context WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
  SELECT RAISE(ABORT, 'date still unknown') WHERE NEW.happened_precision='unknown';
END;

CREATE TRIGGER claim_limit_confirm_gate BEFORE UPDATE OF status ON claim_limit WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;

CREATE TRIGGER attribute_confirm_gate BEFORE UPDATE OF status ON attribute WHEN NEW.status='confirmed' BEGIN
  SELECT RAISE(ABORT, 'no evidence') WHERE NEW.kind != 'weakness'
    AND NOT EXISTS (SELECT 1 FROM attribute_evidence WHERE attribute_id=NEW.id);
  SELECT RAISE(ABORT, 'no confirmed read-back') WHERE NEW.readback_id IS NULL
    OR (SELECT confirmed_at FROM readback WHERE id=NEW.readback_id) IS NULL;
END;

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
  SELECT fact_id, 'attribute_evidence', attribute_id FROM attribute_evidence WHERE fact_id IS NOT NULL;

CREATE VIEW builder_fact AS SELECT * FROM fact WHERE status='confirmed';

CREATE VIEW builder_context AS SELECT * FROM context WHERE status='confirmed';

CREATE VIEW builder_claim_limit AS SELECT * FROM claim_limit WHERE status='confirmed';

CREATE VIEW builder_attribute AS
  SELECT a.*, EXISTS(SELECT 1 FROM attribute_evidence e WHERE e.attribute_id=a.id) AS evidenced
  FROM attribute a WHERE a.status='confirmed';

CREATE VIEW builder_fact_number AS SELECT fn.* FROM fact_number fn JOIN fact f ON f.id = fn.fact_id WHERE f.status = 'confirmed';

CREATE VIEW builder_claim_limit_fact AS SELECT clf.* FROM claim_limit_fact clf JOIN claim_limit cl ON cl.id = clf.claim_limit_id WHERE cl.status = 'confirmed';

CREATE VIEW builder_experience AS SELECT * FROM experience;

CREATE VIEW builder_attribute_evidence AS
  SELECT ae.* FROM attribute_evidence ae JOIN attribute a ON a.id = ae.attribute_id WHERE a.status = 'confirmed';

CREATE VIEW builder_fact_experience AS
  SELECT DISTINCT f.id AS fact_id, c.experience_id AS experience_id
  FROM fact f
  JOIN fact_source fs ON fs.fact_id = f.id
  JOIN chunk c ON c.id = fs.chunk_id
  WHERE f.status = 'confirmed';
