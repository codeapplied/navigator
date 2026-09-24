# resume/

LaTeX Template and build tooling for the Resume. Choosing what goes on a Resume is the agent's own judgement, following `docs/agents/resume-curation.md`. This folder turns a finished Selection into a PDF, enforces the one-page rule, and reports what a finished Resume claims that its Facts don't back.

- `template.tex`: layout only. It holds one macro per Section type, and each macro is the only place that Section's title lives: Summary, Experience, Projects and Papers, Academic Qualifications, Positions of Responsibility, Extra-Curricular Achievements, Skills, Tools, Certifications. There is no Links Section. `\Person` prints the name and one centred contact line. `\LinkTag` prints a hyperlinked `[URL]`. 10pt type and a 0.5in margin are fixed floors.
- `build.ts`:
  - `ResumeContent` is `{ person, sections }`. `sections` is the Selection's Sections in the order the Resume shows them. Each type appears at most once and is never empty.
  - Every claim is `{ text, facts }`: Bullets, Summary, education rows, the side note, certifications. `facts` are the confirmed Fact ids it cites.
  - `person.profiles` are the LinkedIn and GitHub URLs from `builder_linkable_artifact` (kind `profile`). A Bullet or certification `link` prints as `[URL]` after its text; an Entry's prints in the right column, before its dates.
  - `compile(content, outDir, name)` writes the PDF, its text, and `<name>.json` (the Selection). It returns `pages`, `overflowLines` (how far past page 1) and `links`.
  - `finalize(result, "data/resumes/<name>.pdf")` is the only way a build becomes a Resume. It refuses anything but one page.
  - `bun resume/build.ts` builds a fixture with every Section.
- `verify.ts`: `bun resume/verify.ts <selection.json> <resume.pdf>` reports findings and never blocks. Read each one, then fix the Resume or accept it knowingly. It reports:
  - claims with no Fact, or citing an unconfirmed Fact
  - numbers no cited Fact holds
  - missing hedges (approx, at least, recalled)
  - `pattern` Claim limits hit, and prose Claim limits to check by hand
  - links outside `builder_linkable_artifact`
  - Skills or Tools not linked to a confirmed Fact
  - a page count other than 1
- `citation-checklist.ts`: `citationChecklist(db)` and `groupBySection()` list every confirmed Experience with its confirmed Facts, bucketed by the kind-derived Sections. Use them to survey the whole Portfolio before curating.
- `access-contract.ts`: `assertNoBaseTableAccess(file)`. Code here reads `builder_*` views only, never a base table.
- `build/`: scratch output, gitignored.

## Toolchain

- **Tectonic 0.17.0**, invoked by full path (`C:\Users\navaneeth\AppData\Local\Programs\tectonic\tectonic.exe`), bundle pinned to `https://relay.fullyjustified.net/default_bundle_v33.tar`.
- Fonts (Calibri, 4 weights) are copied from `C:\Windows\Fonts` at build time, never committed.
- `pdftotext` reads the page count. Link targets are read from the PDF's compressed streams (`pdfLinks()`).
- **Fallback**: MiKTeX's `xelatex` can compile `template.tex` with the fonts in a `fonts/` folder beside it. Manual only.
