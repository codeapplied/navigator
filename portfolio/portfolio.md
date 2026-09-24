# portfolio.db

The Portfolio: raw stories, and the Facts, narrative context, capabilities,
working style, traits and Claim limits taken from them, arranged as a
timeline (see `CONTEXT.md`). Schema in `scripts/portfolio/schema.ts`, created
by `scripts/portfolio/init.ts`. The only writer is `scripts/portfolio/apply.ts`
(see "Adding data" below) — never edit this file's rows any other way.

`portfolio/` holds exactly two files, this one and `portfolio.db`. Nothing
else goes here; scratch code, gate tests and reference data live under
`scripts/portfolio/` instead.

## The confirm rule

Nothing is a Fact, a piece of context, a Claim limit or a Self-assessment item
until the user confirms it. A row starts `unconfirmed` (`fact`/`context`/
`claim_limit`) or `inferred` (`attribute` — the agent's own read). It becomes
`confirmed` only through a **Read-back** (`readback.confirmed_at` set) that the
row points at via its own `readback_id`. Confirmation is decided **per row**,
not per read-back round: several rows can point at the same `readback_id`,
and one round can leave some rows confirmed and others still open.

A `BEFORE UPDATE OF status` trigger on each of the four confirmable tables
enforces this and refuses confirmation while anything is still unresolved:

| table | also blocks confirmation on |
|---|---|
| `fact` | `ownership='unknown'`; `happened_precision='unknown'`; any linked `fact_number` with `precision='unknown'` |
| `context` | `happened_precision='unknown'` |
| `claim_limit` | (read-back only) |
| `attribute` | no cited evidence — **except** `kind='weakness'`: an opinion-only Weakness confirms with none |

That exception is deliberate (wayfinder map issue #8): a Weakness the user
states without evidence is still a real Self-assessment item, just an opinion
rather than something evidenced. `builder_attribute.evidenced` (computed, see
below) tells them apart — never trust `limit_offer` or the row's `kind` alone
for that.

## Tables

**`experience`** — one row per job/internship/project/position/achievement/
education. Everything else hangs off an `experience_id` (`chunk`, `context`,
`attribute`, `claim_limit`, `framing` directly; `fact` transitively through
its sources).

**`chunk`** — the user's words, verbatim, layer 0. Immutable
(`chunk_immutable` trigger blocks any edit to `raw_text`); a correction is
always a *new* chunk, never a rewrite. **`readback`** — one row per
read-back round for a chunk; `confirmed_at` is what the four confirm-gates
check for.

**`fact`** — layer 1, one atomic claim (`statement`, `ownership`,
`happened_on`/`happened_precision`). A Fact's source quotes live in
**`fact_source`** (`fact_id`, `chunk_id`, `quote`) — a Fact often rests on
more than one source (the original story, then a correction), so this is a
join table, not a single column on `fact`. **`fact_number`** holds a Fact's
numbers (`value`, `unit`, `precision`: `exact`/`approx`/`at_least`/`at_most`,
`basis`: `documented`/`recalled`, nullable `as_of` for a snapshot figure).

**`context`** — layer 2, narrative context (`section`:
`situation`/`process`/`tools`/`result`/`learned`, `body`). Sourced the same
way as `fact`, via **`context_source`**. **`context_fact`** links a context
row to the Facts it discusses, so a Fact's dependents include any context
built on it.

**`competency`** — the fixed label list `attribute.competency` draws from
(problem_solving, ownership, learning_speed, analytical_rigour, initiative,
execution, communication, collaboration, resilience, integrity, leadership).
A proposal the user can extend, not a closed decision — but an `attribute`
can't cite a name that isn't on it.

**`attribute`** — layer 3, one table for capability / working_style / trait
/ weakness (`kind`), each tied to a `competency` and an `experience`.
`limit_offer` (`none`/`accepted`/`declined`) tracks whether the agent has
already offered a Claim limit for an evidenced Weakness — offer once, never
re-ask (wayfinder issue #14). **`attribute_evidence`** cites the chunk quote
(and optionally the `fact_id`) that shows it.

**`claim_limit`** — layer 4, a rule the user set on how an experience may be
told (`subject`, `may_say`, `must_not_say`). `pattern` is an optional
regex/text pattern a check seam can match mechanically; most limits are prose
and need agent judgement instead. `attribute_id` is set when the limit
originated from an accepted Weakness offer. **`claim_limit_fact`** ties a
limit to the Facts it guards; **`claim_limit_source`** to its source quotes.

**`skill`** / **`skill_fact`** — a skill only prints on a Resume once linked
to at least one confirmed Fact via `skill_fact`; `proficiency` is captured
but never printed (report-only).

**`framing`** / **`framing_fact`** — a saved bullet selection and order for
one discipline (`position` = bullet number; several Facts can share a
position, one Fact can appear in several Framings). The builder never reads
these tables — a Resume is chosen fresh from confirmed Facts every time
(wayfinder issue #16) — so treat them as a record of past choices, not a
build-time source.

**`open_question`** — an unknown becomes a question here, never a guess.

**`row_history`** — one row per `edit`/`drop` the apply command makes
(add/confirm aren't logged here; they're visible directly on the row).
`before_json`/`after_json` are full-row snapshots; `reply_text` is the user's
own words that drove the change, verbatim.

## What the builder may read

Nine views, confirmed rows only — the builder never queries a base table
directly: `builder_fact`, `builder_context`, `builder_claim_limit`,
`builder_attribute` (adds a computed `evidenced` column: `EXISTS` against
`attribute_evidence`, so it can never drift from the evidence rows
themselves), `builder_fact_number` (a confirmed Fact's own numbers, joined
through `fact.status='confirmed'`), `builder_claim_limit_fact` (which
confirmed Facts a confirmed Claim limit guards), `builder_experience` (an
Experience's own metadata; no confirm gate — it's foundational, not a
capturable row), `builder_attribute_evidence` (a confirmed attribute's
evidence rows) and `builder_fact_experience` (which Experience(s) a confirmed
Fact's source chunks belong to, via `fact_source`→`chunk` — the citation
checklist a base-Resume build uses to enumerate every confirmed Experience
against every confirmed Fact under it). `fact_dependents` is a tenth view,
for the apply command's own use (see "Editing and dropping" below), not the
builder.

## Editing and dropping

Every edit to a confirmable row (`fact`/`context`/`claim_limit`/`attribute`)
is one of three kinds, decided by whether it could change what the row now
lets a Resume claim:

- **narrow** — removes or tightens a claim. Applied in place, even on an
  already-confirmed row; nothing needs reconfirming.
- **widen** or **contradict** — would say more, or conflicts with what's
  stored. Applied, but the row is pushed back to `status='unconfirmed'`,
  dropping it out of the builder views until the user reconfirms it.

A **drop** on a `fact` is refused if `fact_dependents` still lists anything
citing it (a number, a context link, a Claim limit, a Framing, a skill, or
evidence), unless the *same* reply file also edits or drops every one of
those dependents. Nothing cascades automatically.

## Adding data

`scripts/portfolio/apply.ts` is the only writer. It takes one JSON reply
file — `{ reply: string, ops: Op[] }`, `reply` the user's words verbatim —
and runs every op in one transaction: any failure rolls back the whole file.
It backs up `portfolio.db` to `data/backups/` first (keeping the last 20),
verifies the two-file rule after committing, and never leaves a `-wal`/
`-shm`/journal file behind (`journal_mode = DELETE`, set at creation).

```
bun scripts/portfolio/apply.ts <reply.json>              # apply for real
bun scripts/portfolio/apply.ts <reply.json> --dry-run     # print the report, write nothing
```

Five ops: `add_chunk`, `add_row` (any table), `confirm`, `edit` (needs `kind`
on the four confirmable tables), `drop`. A row created earlier in the *same*
file can be referenced before it has a real id, via `ref`/`{"$ref": "..."}`:

```json
{
  "reply": "the user's answer, verbatim",
  "ops": [
    { "op": "add_chunk", "ref": "c1", "experience_id": 1, "raw_text": "..." },
    { "op": "add_row", "ref": "f1", "table": "fact", "values": { "statement": "...", "ownership": "solo" } },
    { "op": "add_row", "table": "fact_source", "values": { "fact_id": {"$ref": "f1"}, "chunk_id": {"$ref": "c1"}, "quote": "..." } },
    { "op": "confirm", "table": "fact", "id": {"$ref": "f1"}, "readback_id": 3 }
  ]
}
```

Gate tests live in `scripts/portfolio/schema.test.ts` (`bun test
scripts/portfolio/`) — run them after any schema change.
