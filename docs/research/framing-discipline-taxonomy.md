# Framing.discipline: controlled vocabulary or free text?

**Question.** In `portfolio.db`, a `Framing` row (one way of telling a Fact/experience, aimed
at a discipline or audience) has a `discipline` text column. No code reads it mechanically —
this repo's own design says the builder does not read stored Framings; they're the agent's
notes, not builder input. Should `discipline` be a controlled/enum tag set or free text?

**Recommendation up front: free text now, with FTS5 added later if retrieval actually gets
hard.** Rationale in full below; the short version is that every primary source that speaks to
this tradeoff conditions "use a controlled vocabulary" on either (a) the value set being
genuinely closed and stable, or (b) something downstream mechanically depending on exact
matches — and this field has neither. The one primary source whose own checklist looks
favorable to controlled classification here (Shirky) is answering a different question
(whether an organizing scheme is worth building at all, not whether a column should reject
values outside a fixed list).

---

## 1. PKM tools' own guidance

### Zettelkasten method — object tags vs. topic tags (primary, first-party)
Source: Christian Tietze, ["The Difference Between Good and Bad Tags"](https://zettelkasten.de/posts/object-tags-vs-topic-tags/), zettelkasten.de (the method's own site).

This is the closest first-party PKM source to a *design* opinion, but it answers a different
question than open-vs-closed vocabulary: it's about tag **granularity/precision**, not about
whether the tag set should be enumerated in advance. Its claim: broad "topic tags" (e.g.
`#diet`) degrade an archive because they pull in everything loosely related and "you cannot
get back to the notes that have an object tag relation — they all get lost in the same mess."
Narrow "object tags" tied to specific things mentioned in the note stay useful as the archive
grows. Applied to `discipline`: the risk isn't free text vs. enum, it's writing an
over-broad label like "business" that swallows unrelated rows. The prototype's actual values
("Data and pricing research", "Sales / revenue operations") are already object-tag-like:
specific, short, descriptive phrases — not broad umbrella terms. **Confidence: primary source,
directly on point for granularity; only indirectly on point for open-vs-closed vocabulary.**

The companion piece on [links vs. tags](https://zettelkasten.de/posts/kinds-of-ties/) — also
first-party — frames tags as the *weak*, low-commitment connection type, used precisely
because they don't require the upfront modeling cost of a formal relation. That argues for
lightweight (free-text) tagging over a maintained taxonomy, though again it's about tags vs.
links, not enum vs. text.

### Obsidian, TiddlyWiki (primary, first-party — limited relevance)
[Obsidian Help — Tags](https://obsidian.md/help/tags) and [TiddlyWiki — Tagging](https://tiddlywiki.com/static/Tagging.html)
document tag *mechanics* (syntax, nesting, case-folding) but neither takes a documented
position on controlled vs. free-form vocabulary design. **No usable claim found here** — noting
the absence rather than passing through a inferred opinion.

### Notion — Select vs. Text properties (primary, first-party, but shallow)
Source: [Notion Help Center — Database properties](https://www.notion.com/help/database-properties).
Notion's own copy: Select/Multi-select = "Choose one option from a list of tags. Useful for
categorization." Text = "Add text that can be formatted. Great for summaries, notes, and
descriptions." This is a real first-party statement that Notion frames Select as the
categorization tool and Text as the open-ended one — but it's a UI-copy-level distinction, not
an argued tradeoff (no stated cost of either choice). **Confidence: primary but thin — states
the intended use, not the reasoning.**

---

## 2. Web-scale categorization theory

### Clay Shirky, "Ontology is Overrated: Categories, Links, and Tags" (primary; 2005 talk transcript)
Original at shirky.com; that page is now squatted, but the essay is preserved verbatim at the
[Wayback Machine, 2010 snapshot](http://web.archive.org/web/20100125131719/http://www.shirky.com:80/writings/ontology_overrated.html)
(fetched and read directly for this research).

This is the most substantive primary source found on *when controlled categorization earns its
cost*. Shirky gives an explicit checklist (his own words) for **when ontological
classification works well**:

> Domain: Small corpus / Formal categories / Stable entities / Restricted entities / Clear edges
> Participants: Expert catalogers / Authoritative source of judgment / Coordinated users / Expert users

— and the inverse list for when it doesn't (large corpus, unstable/unrestricted entities,
uncoordinated/amateur/naive users, no authority). His worked example of a *working* controlled
scheme, DSM-IV, succeeds because it has expert catalogers, an authoritative source (the APA),
and expert users — but he adds: **"This 'people infrastructure' is very expensive, though."**

Applying his own checklist to this database is genuinely double-edged, and worth stating
plainly rather than cherry-picking: a single-author portfolio with low tens to low hundreds of
rows *technically satisfies* "small corpus," and the author is simultaneously the expert
cataloger, the authoritative source, and the expert user — conditions Shirky lists as making
ontology workable. **But** this checklist is about whether it's worth building *some organizing
scheme* for a domain at all (his running contrast is Library-of-Congress-style hierarchies vs.
del.icio.us tagging at Web scale) — not about whether a single database column should be a
closed enum that rejects out-of-list values vs. an open text field. It doesn't settle the
enum-vs-text implementation question; it just says "yes, some deliberate labeling scheme is
worth having here," which this repo has already decided by having the column at all.

Shirky's more directly relevant point is about **cost of maintaining a fixed scheme against an
evolving domain**: "Well-managed, well-groomed organizational schemes get worse with scale,
both because the costs of supporting such schemes at large volumes are prohibitive, and...
scaling over time is also a serious problem." And on tags specifically: "By forgoing formal
classification, tags enable a huge amount of user-produced organizational value, at vanishingly
small cost." **Confidence: primary source, directly on point for "what does control cost /
buy," genuinely mixed signal when applied to this specific case, not a clean verdict either
way.**

### Thomas Vander Wal — coining "folksonomy" (primary, first-party)
Source: [vanderwal.net/folksonomy.html](https://vanderwal.net/folksonomy.html). Vander Wal's
own definition: folksonomy is "personal free tagging of information... for one's own
retrieval." Notably, his original formulation is explicitly about **personal, single-user**
retrieval-oriented tagging (he later distinguished this from purely social tagging) — which is
a closer structural match to this database (single author, tags exist so *that same person or
an agent acting for them* can refind an angle later) than Shirky's multi-user del.icio.us
framing is. This supports free-form tagging for personal-retrieval use cases specifically, on
the coiner's own terms. **Confidence: primary source for the definition; the "personal
retrieval" framing is Vander Wal's own but the applicability to this exact case is my
inference.**

---

## 3. CRM/CMS field-design practice

### Salesforce Help — Picklist fields (primary, first-party)
Source: [Create a Custom Picklist Field](https://help.salesforce.com/s/articleView?id=platform.fields_creating_picklists.htm&language=en_US&type=5),
[Picklist Limitations](https://help.salesforce.com/s/articleView?language=en_US&id=platform.picklist_limitations.htm&type=5).
Salesforce's own docs establish that picklists are admin-governed: adding, editing,
deactivating, or replacing a value is a distinct maintenance operation done through object
management, not by the end user typing a new value inline. This is the real cost side of a
controlled vocabulary — every new category needs a schema-adjacent edit — stated by the vendor
itself, not inferred. Salesforce also documents "Convert a Text Field to a Picklist Field" as a
first-party supported operation: the platform itself provides free-text-to-controlled
promotion as a feature, though its docs describe this as a capability, not as prescribed best
practice sequencing. **Confidence: primary source for the maintenance cost of picklists and for
the existence of a text→picklist conversion path; not a primary source for "you should start
with text and convert later" as a recommended practice — that framing wasn't found stated as
advice, only as a supported mechanism.**

### HubSpot — property field types (primary, first-party, but non-committal)
Source: [Understand property field types in HubSpot](https://knowledge.hubspot.com/properties/property-field-types-in-hubspot).
Documents the mechanical difference between text and dropdown-select properties but does not
state a tradeoff or recommend one over the other. Community/blog content (not first-party)
makes the "text properties rot into inconsistent spellings" argument more forcefully, but that
is not something HubSpot's own docs say — **flagging explicitly: the vivid "SaaS vs Saas vs
software" anecdote is third-party blog content, not HubSpot's own guidance, and I'm not passing
it through as a HubSpot claim.**

---

## 4. Database/schema design literature

### Bill Karwin, *SQL Antipatterns* (Pragmatic Bookshelf, 2010), Ch. 11 "31 Flavors" (primary — read directly from the book)
This is the single most directly-on-point source for the enum-vs-text question as a *schema*
design question (rather than a UX/PKM question). Karwin's antipattern is baking a fixed value
list into the column definition (`CHECK (col IN (...))` or MySQL `ENUM`). His diagnostic
question, verbatim:

> "If you're considering using ENUM, first ask yourself whether the set of values are expected
> to change or even whether they might change. If so, it's probably not a good time to employ
> an ENUM."

And the legitimate-use condition, verbatim:

> "ENUM is most likely to succeed when it would make no sense to alter the set of permitted
> values, such as when a column represents an either/or choice with two mutually exclusive
> values: LEFT/RIGHT, ACTIVE/INACTIVE, ON/OFF, INTERNAL/EXTERNAL, and so on."

`discipline` fails this test on the evidence already in hand: the 7 prototype values aren't a
closed either/or set, they're compound descriptive phrases ("Data and pricing research",
"E-commerce and marketplace operations") that read like short free-text summaries, not members
of an enumerable list, and the set has no natural fixed size — a career can add a disicpline
angle at any time. Karwin's recommended alternative *when you do need enforcement* is a lookup
table + foreign key (queryable metadata, no schema migration to add a value) — but that
recommendation is for cases where enforcement is actually needed, which per the prompt's own
framing (nothing reads this mechanically) is not the case here. **Confidence: primary source,
directly on point, and its own stated test argues against a controlled/enum `discipline`
column.**

### PostgreSQL — enum type documentation (primary, first-party)
Source: [PostgreSQL docs, Enumerated Types](https://www.postgresql.org/docs/current/datatype-enum.html).
Confirms the maintenance cost independently of Karwin: values can be added via `ALTER TYPE`
but **cannot be removed**, and re-ordering requires dropping and recreating the type. This is
Postgres's own documentation of exactly the migration friction Karwin warns about — a second,
independent primary source converging on the same cost. (Checked the Postgres wiki's "[Don't Do
This](https://wiki.postgresql.org/wiki/Don%27t_Do_This)" page specifically for an enum
section — **it does not address enums at all**; I'm not attributing an enum opinion to that
page.) Not directly applicable to this repo (SQLite, not Postgres) but useful as convergent
evidence from a second RDBMS vendor's own docs.

### SQLite — data type philosophy (primary, first-party, and directly applicable since this *is* the engine in use)
Source: [SQLite docs, Datatypes In SQLite](https://www.sqlite.org/datatype3.html). SQLite has
no native ENUM type at all — the only way to constrain a column to a fixed list is a `CHECK`
constraint, which has exactly Karwin's migration cost (changing the allowed set means an
`ALTER TABLE` / constraint rebuild in SQLite, which is more awkward than Postgres's `ALTER
TYPE ... ADD VALUE`). SQLite's docs state its philosophy directly: **"Flexible typing is a
feature of SQLite, not a bug."** SQLite does offer `STRICT` tables (3.37+) for callers who want
rigid typing, but that's about column *type* affinity, not about enumerating allowed string
values — it doesn't give you enum enforcement either. **Confidence: primary source, directly
applicable to this repo's actual engine, and it leans toward flexible/free text as the native
philosophy of the tool being used.**

### "Start free text, promote to controlled tags later" — is this a named, sourced pattern?
**Yes — there is a real, named, primary-sourced pattern, though it's framed as a database
refactoring, not as PKM/tagging advice.** Scott Ambler and Pramod Sadalage, *Refactoring
Databases: Evolutionary Database Design* (Addison-Wesley, 2006), catalog "**Add Lookup Table**"
as a named Data Quality refactoring (book p. 153; catalog entry at
[databaserefactoring.com/AddLookupTable.html](https://databaserefactoring.com/AddLookupTable.html),
the authors' own companion site) — its explicit purpose is creating a lookup table for an
existing (previously unconstrained/free-text-like) column once you know what values actually
recur, and adding referential integrity at that point. This *is* a legitimate, citable, primary
source for "start unconstrained, formalize once patterns emerge" — **but it's stated as a
refactoring for columns needing referential integrity, not specifically for a human-curated
discovery/retrieval label like `discipline`.** Applying it to this case is a reasonable analogy
(the mechanics transfer directly: add a table, backfill, add FK, done incrementally, no
downtime) but I want to be explicit that the book doesn't discuss "discipline tag on a personal
notes field" as its motivating scenario — that extension is my inference, not the book's own
example. Outside this, I could not find a primary source for the "start free, promote to
controlled once patterns emerge" line as commonly repeated in PKM/tagging blog posts — that
phrasing itself appears to be folk wisdom with the Ambler/Sadalage refactoring as its closest
legitimate ancestor, not a direct quote of it.

---

## 5. Free text + FTS as a substitute for controlled-vocabulary filtering

Checked directly: [SQLite FTS5 documentation](https://sqlite.org/fts5.html — official docs).
**No primary source found that addresses this combination directly.** The FTS5 docs describe
external-content tables, tokenizers, and ranking (BM25) as general full-text search machinery;
they do not discuss FTS as a design alternative to a controlled/enum column, and they do not
warn against it either — the topic simply isn't addressed. This means:

- The core capability is real and directly usable: FTS5 can index a free-text `discipline`
  column and support phrase/prefix/token queries ("give me the version aimed at data/analytics
  people" → `MATCH 'data OR analytics'`), which is exactly the retrieval use case described.
- What FTS5 does **not** give you, and no source claims it does, is vocabulary normalization.
  Tokenization and optional stemming will find "data" inside "Data and analytics" and "Data and
  pricing research" alike, but it won't unify a future "analytics" with an earlier "data
  science" the way a controlled tag would. That gap is inference from how FTS5's tokenizer/BM25
  model works (documented mechanics), not a claim any source makes about the enum-vs-FTS
  tradeoff specifically.
- **Confidence: the mechanical FTS5 facts are primary-sourced; the "FTS is a substitute for
  controlled vocabulary at this label's scale" conclusion is my own inference from those facts
  plus Shirky's general point about tagging producing value "at vanishingly small cost" — no
  source ties these two together explicitly.**

---

## Answers to the three specific questions

**1. When does a controlled vocabulary earn its cost, and what does it cost?**
Primary sources converge: it earns its cost when (a) the value set is genuinely closed/stable
(Karwin's either/or test — LEFT/RIGHT, ACTIVE/INACTIVE), or (b) something downstream needs
exact-match enforcement or referential integrity (Karwin's lookup-table solution; Salesforce's
picklist governance model). The cost, independently documented by Postgres (can't remove enum
values, must recreate type to reorder) and by structural analogy in SQLite (CHECK-constraint
rebuilds) and by Salesforce (admin-mediated value maintenance), is migration/maintenance
friction every time the real world adds a category you didn't anticipate. For a low-volume,
single-author, evolving domain — exactly this case — no source found argues control is worth
that cost; Karwin's own diagnostic test says the opposite once you note the domain evolves.

**2. Is "start free text, promote to controlled tags later" real and sourced, or folk wisdom?**
**Real and sourced, but not in the form usually repeated.** The legitimate primary source is
Ambler & Sadalage's named "Add Lookup Table" database refactoring (2006 book + companion
catalog site) — a documented, citable pattern for exactly this migration, with concrete
mechanics. What I could not find a primary source for is the specific PKM/tagging-blog phrasing
of the idea ("tag freely, structure emerges") as anyone's stated methodology — that phrasing
is closest to Shirky's general argument that tagging "extracts a surprising amount of value...
at vanishingly small cost" and to the folksonomy concept generally, but no single primary
source states the "start loose, formalize later" sequencing as an explicit recommendation the
way Ambler & Sadalage do for schema refactoring specifically.

**3. Free text + FTS as a substitute for controlled-vocabulary filtering — any primary source?**
No. SQLite's own FTS5 docs don't address this combination or comparison at all. Everything said
about it above (FTS handles the described retrieval need; FTS doesn't solve vocabulary drift)
is inference from FTS5's documented mechanics, not a claim any primary source makes.

---

## Recommendation for this specific case

Keep `discipline` as free text. Every source that argues *for* controlled vocabularies
conditions it on either a genuinely closed value set (Karwin) or a mechanical downstream
consumer needing exact matches (Karwin's lookup table, Salesforce's picklist governance) —
neither holds here: the prompt confirms nothing reads this field mechanically, and the
prototype's own 7 values already show an open-ended, compound, descriptive style rather than a
small closed set. SQLite's own stated design philosophy ("flexible typing is a feature, not a
bug") reinforces free text as the native choice for the engine actually in use, and there is no
ENUM type to reach for even if you wanted one — only a CHECK constraint with the same migration
friction Postgres documents for its ENUM type. Shirky's checklist is the one source that could
be read as favoring structure here (small corpus, single expert/authoritative cataloger), but
that checklist answers "is an organizing scheme worth having," which this repo has already
settled by having the column — it doesn't argue for closing the value set at the database
level. If, over the "low hundreds of rows over a career" horizon, the same handful of phrasings
keep recurring verbatim, Ambler & Sadalage's "Add Lookup Table" refactoring is a real, documented,
low-drama way to formalize a controlled table at that point without having guessed the
categories upfront. Until then, wire up the existing unused FTS5 table against `discipline` (and
any other free-text Framing fields worth searching) so "find the version aimed at data/analytics
people" is a `MATCH` query rather than a full scan — understanding, per source 5 above, that FTS
solves retrieval, not vocabulary consistency, so occasional rephrasing across rows is an
accepted cost of this choice rather than a problem to design away.
