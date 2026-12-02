# resume/

LaTeX Templates and build tooling for Documents. Choosing what a Document says is the agent's own judgement, following the `/yaarjoy-navi-write` skill (`.claude/skills/yaarjoy-navi-write/`). This folder turns a finished Selection into a Resume PDF and enforces the one-page rule, renders the other Document kinds, and reports what a finished Document claims that its Facts don't back. The whole path from career material to a sent Resume is mapped in [docs/resume-pipeline.md](../docs/resume-pipeline.md); a change to any stage updates that map in the same PR.

- `template.tex`: layout only. It holds one macro per Section type, and each macro is the only place that Section's title lives: Summary, Experience, Projects and Papers, Education, Leadership & Activities, Skills, Certifications. There is no Links Section. `\Person` prints the name and one centred contact line. `\LinkTag` prints a hyperlinked `[URL]`. 10pt type and a 0.5in margin are fixed floors. Every choice that keeps the page parseable (standard titles, `org | title | dates` as one run of text, no hyphenation, labelled Skills lines, wider spaces in small text) is commented where it's made; `parse-check.ts` tests them.
- `build.ts`:
  - `ResumeContent` is `{ person, sections }`. `sections` is the Selection's Sections in the order the Resume shows them. Each type appears at most once and is never empty.
  - Every claim is `{ text, facts }`: Bullets, Summary, education rows, the side note, certifications. `facts` are the confirmed Fact ids it cites.
  - `person.profiles` are the LinkedIn and GitHub URLs from `builder_linkable_artifact` (kind `profile`). A Bullet or certification `link` prints as `[URL]` after its text; an Entry's prints just before its dates.
  - Section types: `summary`, `experience`, `projects`, `education`, `leadership` (positions of responsibility and achievements together), `skills`, `certifications`. An Education entry's `location` is its own field, never part of `school`. `skills` is a list of labelled groups, each `{ label, kind?: "skill" | "tool", items }`, printed one line per group. A group without `kind` mixes Skills and Tools; `verify` checks each item as the kind `builder_skill` records.
  - `compile(content, outDir, name)` compiles in a temporary folder and writes only `<name>.pdf`, `<name>.txt` and `<name>.json` (the Selection) to `outDir`, normally `draftsFolder(target)` in `navigator-data/drafts/` (`scripts/data-dir.ts`). It returns `pages`, `overflowLines` (how far past page 1) and `links`.
  - `finalize(result, baseResumePath(market), press)` (`resume/base-resume.ts`: `data/resumes/current/Navaneeth-Joypal-Resume-I.pdf` for India, `-G.pdf` for international) is the only way a Draft becomes a Resume. It refuses a Draft that changed after the Approve press (`press` holds the sha256 of each PDF approved and its Selection JSON, #783, #786) and anything but one page, replaces the PDF and Selection JSON already at that path, and deletes the Draft.
  - `bun resume/build.ts` builds a fixture with every Section.
  - `compileLetter(doc, person, outDir, name)` builds a Cover letter PDF from `letter.tex`, and `keep(result, dest)` copies it with its JSON.
- `document.ts`: `DocumentContent` for the seven non-Resume kinds. Its `parts` cite `facts`, `learned`, `attributes` (Private only) or `words` (motivation), and carry an optional `link`. `renderText(doc)` gives plain text or markdown with links written out in full. `isSent(kind)` sorts Sent from Private (ADR 0004).
- `letter.tex`: the Cover letter layout: the Resume's header, 11pt, a 1in margin.
- `verify.ts`: `bun resume/verify.ts <content.json> [document.pdf]` takes a Resume's Selection JSON or any `DocumentContent`, reports findings, and never blocks. Read each one, then fix the Document or accept it knowingly. It reports:
  - claims with no Fact, or citing an unconfirmed Fact
  - numbers no cited Fact holds
  - missing hedges (approx, at least, recalled)
  - `pattern` Claim limits hit, and prose Claim limits to check by hand (one summary line; `--limits` lists them, #1073)
  - links outside `builder_linkable_artifact`
  - Skills items not in the Portfolio (`skill-not-linked`); a Tool with no confirmed Fact linked (`skill-not-linked`); a Skill with no profile skill or no confirmed Fact linked (`skill-not-backed`), or a whole-person ability (`skill-whole-person`). Quality bar H7, #756, #1056
  - a page count other than 1
  - sole-credit verbs on a Fact that is `collaborated` or `contributed`
  - for a Document: parts citing nothing, unconfirmed learnings or Self-assessment, and Self-assessment in a Sent Document (a Resume's Profile statements excepted, checked by `verifyProfile`, #1035) (Claim limits and links are checked for Sent Documents only)
  - given a Resume's PDF, its layout (`layout.ts`): a grey bar or Section rule off the 0.5in margins (`layout-edge`), or a blank line's height above a Section rule (`layout-gap`)
  - given a Resume's PDF, how parsers read it (`parse-check.ts`): a heading not on a line of its own (`parse-heading`), an entry's dates away from its heading (`parse-entry`), a contact detail that runs into its neighbours (`parse-contact`), or a Bullet, degree, Skills line or Summary that doesn't read back whole and in order (`parse-text`). This takes about a minute, most of it docling.
- `layout.ts`: `verifyLayout(pdf)` renders page 1 to grayscale and measures it; `layoutFindings(img)` is the pure check behind it.
- `parse-check.ts`: `verifyParse(content, pdf, { docling })` reads the PDF five ways (Xpdf `pdftotext` default, `-layout` and `-raw`; pdfplumber; docling's layout model) and checks each reading against the Selection; `parseFindings(content, readings)` is the pure check. pdfplumber and docling run from `tools/parse-check/` (`read.py`, its own uv project, git-ignored `.venv`); docling's layout model is read from `~/.cache/docling/models`, offline.
- `citation-checklist.ts`: `citationChecklist(db)` and `groupBySection()` list every confirmed Experience with its confirmed Facts, bucketed by the kind-derived Sections. Use them to survey the whole Portfolio before curating.
- `access-contract.ts`: `assertNoBaseTableAccess(file)`. Code here reads `builder_*` views only, never a base table.
- Drafts live in the data folder, not here: `navigator-data/drafts/issue-<n>/` or `job-<id>/` (#774).

## Toolchain

- **Tectonic 0.17.0**, found on PATH (`findTectonic()`; on navigator-vm `~/.local/bin/tectonic`, `docs/vm-setup.md`), bundle pinned to `https://relay.fullyjustified.net/default_bundle_v33.tar`.
- Fonts: Carlito (4 weights, OFL-1.1, apt `fonts-crosextra-carlito`), metric-compatible with Calibri, copied from `/usr/share/fonts/truetype/crosextra` at build time, never committed. Resumes built before 2026-10-10 used Calibri.
- `pdftotext` reads the page count, and `pdftoppm` renders the page for the layout check (both Poppler). Link targets are read from the PDF's compressed streams (`pdfLinks()`).
- **Fallback**: MiKTeX's `xelatex` can compile `template.tex` with the fonts in a `fonts/` folder beside it. Manual only.
