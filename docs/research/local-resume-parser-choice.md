# Research: which resume parser to run locally, as an ATS stand-in

Extends `docs/research/resume-parsing.md` (read OpenResume's source, MIT/AGPL, last commit
2024-10-29 — the job seeker rejected it as old) and `docs/research/latex-engine-ats.md` §2
(vendor claims, Xpdf `pdftotext` geometry modes as a first proxy test). This file asks a
narrower question: of everything installable, which local, offline, Windows-11-runnable tool
is credible, maintained, and a fair stand-in for a real ATS parser?

Tags match the prior files: **[cited: URL, fetch date 2026-09-29]**, **[observed]** (I ran a
command or queried an API here), **[inference]**, **[unverified]**.

Nothing was installed. `gh api`, `gh search`, PyPI's and npm's public JSON metadata endpoints,
and web search/fetch were used read-only — none of these download or run a package.

## 1. Candidates checked

### 1a. Resume-specific open-source parsers

| Repo | Method | Last push | Stars | Open issues | Licence | Verdict |
|---|---|---|---|---|---|---|
| `xitanggg/open-resume` | Rules: pdf.js extraction, bold+caps heading heuristic, keyword-includes field mapping (fully documented in `resume-parsing.md`) | 2024-10-29 [observed, `gh api repos/xitanggg/open-resume`] | 8,910 | 145 | AGPL-3.0 | Already researched; job seeker rejected it as old. Kept here only as the baseline the others are compared to. |
| `OmkarPathak/pyresparser` | Rules + spaCy NER (`en_core_web_sm`) | 2023-09-13 [observed] | 959 | 45 | GPL-3.0 | **Reject.** No push in 3 years. Its own open issues are unresolved spaCy `config.cfg` errors dated 2023-05, 2023-09, 2024-08, 2024-10 [observed, `gh api repos/OmkarPathak/pyresparser/issues`] — the tool is reported broken against current spaCy and nobody has fixed it. GPL-3.0 is also copyleft (matters less for a local one-off check, more if the job seeker ever redistributes the script). |
| `OmkarPathak/ResumeParser` | **Local LLM** (`Qwen2.5-1.5B-Instruct`, GGUF, via `llama-cpp-python`), migrated off pyresparser | 2026-02-04 [observed] | 341 | 14 | MIT | Interesting as a demonstration of an offline LLM-based parser (see §4), but not a credible general-purpose stand-in: 5 contributors, 30 commits total [observed, `gh api .../contributors`, `.../commits`], and its own README still has an unedited template placeholder (`git clone https://github.com/YourUsername/ResumeParser.git`) [observed, README fetched via `gh api .../readme`] — a maintenance-polish red flag. Install is heavier too: repo + ~1 GB GGUF model + `llama-cpp-python` [cited: repo README, "Disk: ~2GB free space (Repository + 1GB Model)"]. Windows support is claimed, not evidenced by CI. |
| `bjherger/ResumeParser`, `chen0040/keras-english-resume-parser-and-analyzer`, `gogsbread/ResumeParser`, `hxu296/nlp-resume-parser` | Various (Keras/NLTK, GATE, GPT-3) | 2020-07-28, 2023-08-28, 2022-05-25, 2023-06-17 respectively [observed, `gh search repos "resume parser" --sort stars`] | 376 / 284 / 283 / 275 | — | none / MIT / LGPL-3.0 / none | **Reject, all stale.** None pushed in the last 2+ years; `hxu296` depends on GPT-3 (a paid cloud API, so not offline anyway). |
| npm `resume-parser` | Rules (regex) | last published 2022-06-26 [observed, `npm view resume-parser time.modified` — registry metadata query only, no install], version frozen at 1.1.0, ISC licence | — | — | ISC | **Reject.** 4 years stale by this session's date. |

A broad `gh search repos "resume parser" --sort updated` turned up only 2026-09-29 throwaway
student/portfolio projects (0-1 stars, first commit same day) [observed] — none credible enough
to evaluate.

### 1b. Open-source ATS products with a parser

- **OpenCATS** (`opencats/OpenCATS`): 757 stars, pushed 2026-09-29 (actively maintained), licence
  `NOASSERTION` on GitHub's detector [observed, `gh api repos/opencats/OpenCATS`] — OpenCATS'
  own repo states GPL-2.0 in-tree, GitHub just can't classify it cleanly; treat licence as
  **[unverified exact SPDX id, likely GPL-2.0]**. Its own developer mailing list and forum show
  the built-in parser is limited, and the standard fix recommended in its own community is to
  plug in a **commercial** vendor: a 2010s-era "Resfly" integration was end-of-life'd, and
  RChilli published a "drop-in replacement" using the same SOAP calls [cited:
  https://forums.opencats.org/viewtopic.php?t=1275, 2026-09-29 fetch — RChilli's own forum post].
  There's also an open, unresolved OpenCATS issue titled "Evaluate replacement resume parsing
  services" [cited: https://github.com/opencats/OpenCATS/issues/152, title only, not read in
  full]. **Verdict**: OpenCATS does not ship a credible free-standing parser of its own to test
  against — it outsources parsing to the same commercial vendors listed in §1c. Not worth
  standing up a PHP+MySQL app just to reach that vendor's box.
- **Frappe HRMS** (`frappe/hrms`): 8,838 stars, pushed 2026-09-28, GPL-3.0, very active
  [observed]. Its own community forum ("Autofill job applicant data from CV") shows this has
  been a **requested, not shipped**, feature since 2015 [cited, secondary summary of
  discuss.frappe.io thread, https://reqcore.com/blog/best-open-source-applicant-tracking-systems,
  2026-09-29 fetch — a blog paraphrasing the forum, not the forum itself, so the exact Frappe
  wording is **[unverified]**]. A third-party add-on ("Talent Matcher") bolts on `pypdf` +
  `python-docx` + spaCy field extraction, but it is not part of Frappe HRMS itself. **Verdict**:
  no usable built-in parser.
- **Odoo Recruitment** (`odoo/odoo`, 54,742 stars, pushed 2026-09-29, `NOASSERTION` licence —
  Odoo Community is LGPL-3, the Enterprise recruitment extras are proprietary
  [inference, general Odoo licensing structure, not re-verified this session]): not investigated
  further — the resume-parsing pieces of Odoo Recruitment (CV screening) are in the paid
  Enterprise edition, which is a cloud/licensed product, not a free local install. **[unverified,
  not read in detail]**, deprioritized because reaching it would mean evaluating a commercial
  product, already covered in §1c by dedicated vendors.

### 1c. Commercial parser vendors — on-premise/offline options (not signed up, not used)

All four checked publish an on-premise or self-hosted deployment, but every one gates it behind
a licence/contract, not a free no-signup local run:

- **Textkernel / Sovren**: "Tx Platform" self-hosted install ships as Docker images, requires a
  `TEXTKERNEL_LICENSE` env var ("a base64 encoded string of your Sovren License file")
  [cited: https://developer.textkernel.com/tx-platform/v9/self-hosted/installation-guide/,
  2026-09-29]. No licence, no run. Official SDKs exist for C# and Java (GitHub orgs
  `textkernel/tx-dotnet`, `textkernel/tx-java`) but they're clients to the same licensed engine,
  not a standalone free parser [cited, GitHub repo descriptions].
- **Affinda**: publishes a public "Self-hosted deployment for Resume Parser" guide
  (`github.com/affinda/self-hosted`) advertised as usable "at no cost before moving to a paid
  production plan," but "if you're interested in a local deployment, please contact Affinda for
  further details" [cited: https://docs.affinda.com/resumes/self-hosted, 2026-09-29] — i.e. a
  sales conversation gates it, not a `docker run`. Uses ML/NLP per its own blog, not a fixed
  heading dictionary [cited in `resume-parsing.md` already].
- **RChilli**: markets "200+ data fields" via REST API [cited:
  https://www.rchilli.com/documentation/product-docs/resume-parser, 2026-09-29]; no public
  on-premise Docker image or open test harness was found in this search. **[unverified further]**.
- **Daxtra / HireAbility**: Daxtra Parser "can be supplied as an on-premise or hosted service"
  [cited: https://www.daxtra.com/products/resume-parsing-software/, 2026-09-29]; HireAbility's
  ALEX engine is described (by itself) as "grammar-based" and privacy-first, claiming it never
  stores parsed resumes [cited: https://www.hireability.com/products/, already read in
  `resume-parsing.md`]. Neither publishes a downloadable, licence-free local build.

**Conclusion for §1c**: no commercial vendor can be run locally today without a sales contract,
so none is a candidate for "install and test now." They are useful only as the vendor-claim
source for how real ATS parsers differ from a free heuristic tool (§4).

### 1d. General document-structure tools (first-stage of most parsers)

These don't output resume fields (no `jobTitle`/`company`/`dates` schema) — they recover
structure (reading order, headings, tables) that a second, smaller script would then map to
fields, the same two-stage design OpenResume itself uses (pdf.js extraction, then
section/field extractors, per `resume-parsing.md` §1).

| Tool | What it does | Method | Last push / release | Stars | Licence | Install weight |
|---|---|---|---|---|---|---|
| `docling-project/docling` (IBM) | PDF/Office → structured Markdown/JSON: reading order, headings, tables, layout regions | **ML** layout model (DocLayNet-family) + OCR options | Pushed 2026-09-29, release `v2.131.0` published 2026-09-29 — same day as this research [observed, `gh api repos/DS4SD/docling`, `.../releases/latest`] | 68,169 [observed] | MIT [observed] | Base install now delegates to `docling-slim[standard]` [observed, PyPI JSON `requires_dist`]; still pulls in **PyTorch**, which alone is a 124 MB Windows wheel for CPU-only `torch` 2.14.0 [observed, PyPI JSON `urls` for `win_amd64`], plus the layout/table model weights docling downloads on first run (size not published — **[unverified]**). Works on Windows per its own docs: "Works on macOS, Linux, and Windows, with support for both x86_64 and arm64 architectures" [cited: https://docling-project.github.io/docling/getting_started/installation/, 2026-09-29]. |
| `jsvine/pdfplumber` | Per-character/word bounding boxes, table extraction, layout-preserving text — the same class of raw geometry OpenResume's `pdf.js` step and Xpdf's `-layout` mode expose, but scriptable in Python | **Rules** (no ML) | Pushed 2026-08-06, latest release `v0.11.10` (2026-06-15) [observed] | 10,788 [observed] | MIT [observed] | Small: its own wheel is 60 KB; its only real dependencies are `pdfminer.six`, `Pillow`, and `pypdfium2` (Windows wheel 3.9 MB) [observed, PyPI JSON for each]. No torch, no GPU, no model download. |
| `pymupdf/pymupdf4llm` (+ `PyMuPDF`) | PDF → Markdown/JSON/text with "layout-aware... multi-column pages, reading-order reconstruction, table detection" and headings inferred from font size [cited: pymupdf4llm README, fetched via `gh api repos/pymupdf/pymupdf4llm/readme`, 2026-09-29] | Rules, built on the MuPDF C engine (no ML, "No GPU, no Cloud" per its own README) | Pushed 2026-09-29, `PyMuPDF` pushed 2026-09-29 [observed] | 2,219 (pymupdf4llm) / 10,804 (PyMuPDF) [observed] | **AGPL-3.0** [observed, both repos] | `pymupdf4llm` wheel is 176 KB; it depends on `PyMuPDF`, whose Windows wheel is ~19.8 MB (self-contained, statically links MuPDF) [observed, PyPI JSON]. No torch. AGPL only obligates source-sharing on network distribution — running it locally for a personal check triggers nothing, but it is not a licence to build on top of and redistribute freely. |
| `Unstructured-IO/unstructured` | General document partitioner (titles, narrative text, list items); PDF "hi_res" strategy needs a layout model (`detectron2`), "fast" strategy falls back to text-only | Rules (fast) or ML (hi_res, via `detectron2`) | Pushed 2026-09-27, release `0.27.10` same day [observed] | 15,518 [observed] | Apache-2.0 [observed] | Heavy for hi_res: needs system-level Poppler and Tesseract plus `detectron2` (built from a GitHub source URL, not a normal PyPI wheel) [cited: https://docs.unstructured.io/open-source/installation/full-installation, 2026-09-29]. Falls back to a weaker "fast" (text-only) strategy without it. |
| `datalab-to/marker` | PDF → Markdown using its own layout/OCR models (Surya) | ML (Surya models, PyTorch-based) | Pushed 2026-09-13 [observed] | 40,093 [observed] | Apache-2.0 [observed] | Heaviest of this group: PyTorch plus its own multi-hundred-MB-to-GB model weights (not sized in this search — **[unverified exact size]**); oriented at GPU throughput, overkill for one resume. |

## 2. Is one parser enough, or is an ensemble the better check?

**Ensemble, for a documented reason, not a hunch.** §1c shows real vendors differ in kind, not
just detail: Sovren/RChilli/Daxtra market rule/taxonomy engines, Affinda markets an ML/NLP
pipeline, and Textkernel now offers an opt-in **LLM** parser on top of its classic one
[cited: https://www.textkernel.com/learn-support/blog/textkernel-introduces-llm-parser/,
2026-09-29 — "LLM Parser excels where classic parsers struggle... currently leverages LLMs via
AWS Bedrock"; note this is Textkernel's **own launch post**, i.e. an opt-in add-on layered on
top of its classic parser, not a wholesale LLM replacement — the FAQ page
(`developer.textkernel.com/tx-platform/v10/faq/`) was not read to confirm default-on status,
**[unverified]**]. No single free local tool reproduces all three approaches. A resume that
clears a keyword-dictionary parser (Sovren-style) can still fail an ML layout parser
(Affinda-style) on a table or multi-column block, and vice versa — this is exactly the pattern
`resume-parsing.md` already found between Xpdf's geometry modes and OpenResume's content-stream
approach (defects #5, #6, #8 disagree across modes).

Practical ensemble, cheapest first, each member catching a different failure class:

1. **`pdftotext` in all three modes** (already installed, already run in `resume-parsing.md` and
   `latex-engine-ats.md`) — catches raw-order vs. geometry-order disagreement, the single
   cheapest signal and already proven to catch real defects in this Resume.
2. **`pdfplumber`** — scriptable word-level bounding boxes in Python, so the job seeker (or an
   agent) can write the same kind of heading/section heuristic OpenResume uses (bold + all-caps,
   keyword-includes) without needing Node or `pdfjs-dist` at all. Small, MIT, no ML — closest
   free proxy to a rule-based commercial engine's *first stage*.
3. **`docling`** — an independent, ML-based reading-order/structure pass, closer to what a
   layout-model vendor (Affinda-style) does. Heavier to install, but it is the only free,
   actively maintained tool in this list that uses a trained layout model rather than hand-written
   geometry heuristics, so it's the best available stand-in for "how would an ML-based ATS see
   this," short of paying for one.

### Is an LLM-free check good enough?

**Yes, for what this task needs, with one caveat.** The Resume-parsing defects found so far
(#1-#3, #5, #6, #8 in `resume-parsing.md`) are exactly the class of defect that a keyword
dictionary or geometry heuristic mis-handles — wrong section heading word, column/table
mis-order, gap-based line-splitting. An LLM parser is specifically marketed as fixing *rare,
non-standard* CVs, not as a superset that changes how standard ATS structural defects behave
[cited: Textkernel's own framing above, "excels where classic parsers struggle"]. Two things an
LLM-free check cannot tell the job seeker: (a) whether an LLM-based parser reads a heading like
"Positions of Responsibility" correctly by semantic inference rather than exact-keyword match —
plausibly yes, but **[unverified, no vendor benchmark read]**; (b) whether Workday's parser
specifically has moved to LLM-based extraction by default — the only sources found for Workday's
internal pipeline are SEO blogs (`resumeadapter.com`, `jobmentis.com`, `tealhq.com`,
`atshiring.com`), not a Workday-published spec; their claims (a "two-stage" pipeline, "~85%
accuracy," a parallel "Illuminate" semantic layer) are **[unverified, secondary, no primary
Workday source located]**, same caveat `resume-parsing.md` already logged for Workday.

## 3. Ranked recommendation

All three below can run fully offline once installed: no resume content is sent anywhere, and
none requires an account or upload to a third party.

### Rank 1 — `pdfplumber` (Python, via `uv`)

- **Install**: `uv add pdfplumber` (run inside a scratch/project venv, not adding it to
  `resume/` unless the job seeker later wants it as a permanent build check).
- **Size**: pdfplumber's own wheel is 60 KB; its dependencies (`pdfminer.six`, `Pillow`,
  `pypdfium2`) add roughly 10-15 MB total, dominated by `pypdfium2`'s 3.9 MB Windows wheel
  [observed, PyPI JSON, none of these actually downloaded this session].
- **Licence**: MIT [observed].
- **Remove**: `uv remove pdfplumber` (or delete the scratch venv).
- **What reviews/issues say**: 10,788 stars, pushed 2026-08-06, 109 open issues [observed] —
  actively used and maintained, no red flags of the pyresparser kind found in this search.
- **What it would tell us**: exact word-level x/y/width/height/fontname for every glyph, so a
  short script can reproduce OpenResume's own bold+caps heading rule and its keyword-includes
  field mapping (already documented in `resume-parsing.md`) without installing Node or
  `pdfjs-dist` at all, and can also flag the column/table-order defects Xpdf's geometry modes
  already caught, with exact coordinates instead of eyeballed text diffs.
- **What it would not tell us**: how any commercial vendor's ML model or dictionary actually
  scores headings/fields — this only tells us what raw geometry is available for a heuristic to
  work on, the same limit `pdftotext -layout`/default already have.

### Rank 2 — `docling` (Python, via `uv`)

- **Install**: `uv add docling` (CPU-only; the Linux-specific `--extra-index-url .../whl/cpu`
  flag docling's own docs give is for Linux — Windows wheel selection is handled by pip/uv's
  normal resolution [cited: https://docling-project.github.io/docling/getting_started/installation/,
  2026-09-29; exact Windows CPU-only incantation **[unverified, not tested]**]).
- **Size**: dominated by PyTorch — the CPU-only Windows wheel alone is 124 MB [observed, PyPI
  JSON for `torch` 2.14.0], plus docling's own layout/table model weights fetched on first run
  (size not published by docling — **[unverified]**). Budget several hundred MB total.
- **Licence**: MIT [observed].
- **Remove**: `uv remove docling`; the downloaded model weights live in a local cache directory
  (Hugging Face's default cache convention is used by most such tools — exact path for docling
  **[unverified, not run]**) and would need a manual delete to fully reclaim space.
- **What reviews/issues say**: 68,169 stars, released `v2.131.0` the same day as this research
  (2026-09-29) [observed] — the most actively maintained tool in this entire list, backed by
  IBM Research; 945 open issues is large in absolute terms but proportionate to its size and
  usage.
- **What it would tell us**: a second, independent opinion on reading order and section/heading
  structure from a trained layout model rather than a hand-written geometry heuristic — the
  closest free proxy available to an ML-based commercial parser (Affinda-style).
- **What it would not tell us**: nothing about heading-keyword dictionaries (Sovren/RChilli-style)
  or LLM-based semantic extraction (Textkernel LLM Parser, Workday's alleged Illuminate layer) —
  those remain unverified for this Resume regardless of any local tool, since none is available
  offline without a licence (§1c).

### Rank 3 — `pdfjs-dist` (Node, via `bun`) — already approved, still worth doing, lower priority

- **Install**: `bun add pdfjs-dist` (job seeker already approved this in principle).
- **Size**: 34,781,083 bytes unpacked (~33.2 MB) per npm's own registry metadata [observed,
  `npm view pdfjs-dist dist.unpackedSize` — a metadata query, nothing downloaded], version
  6.3.289.
- **Licence**: Apache-2.0 [observed, `npm view pdfjs-dist license`].
- **Remove**: `bun remove pdfjs-dist`, or delete the scratch project's `node_modules`.
- **What reviews/issues say**: this is Mozilla's own PDF.js, 53,958 stars on the upstream repo,
  pushed 2026-09-29 [observed] — the most credible single dependency on this whole list, since
  it is a browser engine component, not a niche resume tool.
- **What it would tell us**: this closes the one gap `resume-parsing.md` explicitly flagged as
  **[inference, not observed]** — whether pdf.js's actual `hasEOL` line-grouping behaves on this
  specific Resume PDF the way OpenResume's source implies. It would let a script literally
  reproduce OpenResume's line-grouping step (not just its later section/field logic, which
  doesn't need pdf.js at all) against the real PDF.
- **What it would not tell us**: anything beyond OpenResume's own specific algorithm — it is the
  same single rule-based tool already fully documented in `resume-parsing.md`, just closing one
  remaining inference gap in it. Lower priority than Rank 1/2 because it adds evidence about a
  tool already ruled out as "too old" by the job seeker, rather than a new independent signal.

### Not recommended, with reasons already covered above

- `pyresparser` — unmaintained since 2023, open unresolved breakage, GPL-3.0.
- `OmkarPathak/ResumeParser`'s local-LLM rewrite — worth trying only if the job seeker
  specifically wants to test "how would a small local LLM parse this," not as a general ATS
  proxy; low-polish, solo-maintained, heavier install (~2 GB) than Rank 1/2.
- `unstructured`, `marker` — general document tools, but heavier (detectron2/Surya, GPU-oriented)
  than `docling` for no added resume-specific benefit found in this search.
- OpenCATS, Frappe HRMS, Odoo — no credible free-standing resume parser to test; each either
  outsources to a commercial vendor or lacks the feature.
- Sovren/Textkernel, Affinda, RChilli, Daxtra/HireAbility — no free, licence-free, no-signup
  local run exists; useful only as the vendor-claim sources already cited in §1c and
  `resume-parsing.md`.

## 4. Unverified, collected

- Whether Textkernel's LLM Parser is opt-in or has become a default path for any customer —
  only its own launch blog post was read, not its FAQ or technical docs.
- Workday's actual parsing pipeline (two-stage claim, "~85% accuracy," an "Illuminate" semantic
  layer) — every source found is a third-party SEO blog, none is a Workday-published spec.
- Docling's on-first-run model-download size and local cache location on Windows.
- `marker`'s exact model-weight download size.
- The exact SPDX licence id for OpenCATS (GitHub reports `NOASSERTION`).
- Whether Odoo's recruitment CV-screening/parsing features are Community (LGPL-3) or Enterprise
  (proprietary) — not read in detail.
- RChilli's and Sovren's own technical/heading-dictionary documentation — not located in this
  search (same gap already logged in `resume-parsing.md`).
- Exact Windows install incantation for `docling` with a CPU-only torch wheel (the docs give a
  Linux-specific `--extra-index-url` flag only).
- Frappe HRMS's exact own wording on resume autofill — read only via a third-party blog's
  paraphrase of its community forum, not the forum thread itself.
