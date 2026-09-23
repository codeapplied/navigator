# PDF text extraction: persist the derived text, re-extract on demand, or pin the tool?

Feeds issue #18 ("Grilling: where the raw story files live once the build starts"), part of map #1.
Sources were read on 2026-09-22.

Evidence tags used below, matching `docs/research/latex-engine-ats.md`:

- **[cited]**: stated by the source at the URL given.
- **[observed]**: I ran a command on this machine and saw the output. The command is given.
- **[inference]**: my reasoning from cited or observed facts; not confirmed by a primary source.
- **[unverified]**: could not be confirmed. Listed again at the end.

## Recommendation up front

**Persist the extracted `.txt` as a committed artifact next to its source PDF, and record the
source PDF's hash plus the extraction tool/version/flags that produced it — the same shape this
project already uses for Tectonic. Pinning the extraction tool is worth doing too, but as a
second, independent safeguard, not as a substitute for persisting the text.** No primary source
argues that re-extracting a citation-grade quote on demand, relying on a pinned tool alone, is
sufficient — and this repo's own two existing `.txt` siblings just demonstrated why, directly
[observed, section 1].

---

## 1. Do `pdftotext` versions/lineages produce different output for the same input?

**Yes — confirmed by both tools' own primary sources, by a real production incident, and by a
direct test against this repo's own files.**

### 1a. Poppler's own changelog documents a behavior change within its own lineage

Source: Poppler's `NEWS` file, primary (the project's own release log), fetched from
[gpoo/poppler NEWS](https://raw.githubusercontent.com/gpoo/poppler/master/NEWS) (a mirror of
[gitlab.freedesktop.org/poppler/poppler](https://gitlab.freedesktop.org/poppler/poppler), whose
own gitlab pages return an anti-bot challenge page to automated fetches — noted as
**[unverified]** that the mirror is byte-identical to the freedesktop original, though nothing
suggests it isn't).

Release **0.19.0** (2012): *"Expand glyph name ligatures such as 'ff', 'ffi' etc to normal form
(Bug #7002)"* **[cited]**. This is Poppler changing, in its own words, how ligatures are
rendered in extracted text — a version before 0.19.0 and a version after it can legitimately
extract different characters for the same glyphs in the same PDF. Two more ligature-related
entries appear at 0.24.0 (drawing fix, not extraction) and 0.11.2 ("search now works with
ligatures") **[cited]**, showing ligature handling was touched more than once across Poppler's
history, not a one-off.

No changelog entries matching "hyphen", "reading order", "column", `-layout`, or `-raw` were
found in the same file **[observed via keyword search of the fetched NEWS text]** — their
absence doesn't mean those behaviors never changed, only that no committed changelog line uses
those words; Poppler's reading-order/column algorithm lives in `TextOutputDev`, which the NEWS
file does show being edited repeatedly (0.19.2, 0.21.0, 0.23.3, 0.24.0) without the diffs'
extraction-visible effects being stated in changelog prose **[cited, same NEWS file]**. Whether
those edits changed output for real-world PDFs is **[unverified]** from the changelog alone.

### 1b. A real citation-adjacent production incident: xpdf vs. Poppler on the same PDF

Source: [Wikimedia Phabricator T37122, "pdftotext should be poppler version not xpdf version on
wikisource"](https://phabricator.wikimedia.org/T37122) (primary — the engineering ticket itself,
not a summary of it). Wikisource, which republishes scanned works and cares about exact
transcribed text, hit this directly: *"pdftotext version 3.02 from xpdf-3.02 package produces a
nice garbage mainly with spaces, dots and other ASCII punctuation"* on Russian OCR'd PDFs, while
the Poppler-based `pdftotext` (0.16.7+) on the same files extracted the Cyrillic text correctly
**[cited]**. The ticket resolved not because anyone pinned a version, but because the underlying
Ubuntu OS image was upgraded and happened to ship Poppler instead of xpdf afterward **[cited]** —
i.e., the fix was accidental infrastructure drift, which is itself evidence that *not* pinning
which lineage you get is fragile: the same command name (`pdftotext`) silently changed
implementations under Wikimedia's own servers.

### 1c. A citation tool's own choice: Zotero bundles a pinned, vendored `pdftotext`

Zotero is the closest real-world analog to this project's "cite exact quotes from PDF" need — it
extracts and indexes PDF text for citation management. Its own repo,
[zotero/cross-xpdf](https://github.com/zotero/cross-xpdf), states it *"compiles xpdf PDF tools
for macOS (x64), Windows (x86, x64), Linux (x86, x64)"* **[cited]** — Zotero chose the xpdf
lineage specifically and builds its own binaries for every platform rather than depend on
whatever `pdftotext` a user's OS happens to have. On the Zotero developer mailing list, Dan
Stillman explains part of why: *"Zotero requires a customized version of pdfinfo that can save
its output to a text file"* **[cited, via**
**[zotero-dev thread](https://groups.google.com/g/zotero-dev/c/-06_OyhUkws)]**, i.e. even the
tool itself is patched, not stock. Zotero does not rely on "the system's `pdftotext`,
version-pinned" — it removes the ambiguity by vendoring the exact binary it tested against, on
every OS, itself. This is the "pin the tool" approach taken to its logical conclusion (see
section 4).

### 1d. Direct test on this repo's own evidence: same binary, same flag, different result

**[observed]** — run this session, in Git Bash, against the only `pdftotext` this machine has:

```
$ pdftotext -v
pdftotext version 4.06 [www.xpdfreader.com]
Copyright 1996-2025 Glyph & Cog, LLC
```

Re-running `pdftotext -layout` (the flag the two committed `.txt` siblings say they were made
with, per `CLAUDE.md`'s "already manually produced ... via `pdftotext -layout`") against both
source PDFs and diffing against the committed `.txt`:

| File | Committed `.txt` | Freshly regenerated (xpdf 4.06, `-layout`, this machine, today) | Match? |
|---|---|---|---|
| `stories/elocity/tender-tracking-system.pdf` | — | — | **Identical** |
| `stories/easyflux/easyflux-pricing-analysis-source.pdf` | 597 lines, 28,051 bytes | 301 lines, 21,837 bytes | **Differs substantially** |

The elocity file reproduced byte-for-byte, showing the tool *can* be deterministic run-to-run on
this machine. The easyflux file did not, with or without an explicit `-enc UTF-8` flag: the
committed version preserves a pricing table (₹ figures, row/column structure across ~260 lines)
that the freshly-regenerated version collapses into a handful of single-line rows, and later
content (a customer-segment table) is reformatted differently again. Both PDFs and both `.txt`
files sit in the untracked `prototypes/` directory (`git status` shows `?? prototypes/`), so
there is no commit history or recorded tool/version metadata to say what actually produced the
original `easyflux...txt` — it cannot be confirmed whether it came from a different `pdftotext`
version, the Poppler lineage, a different flag combination, or some other extraction path
entirely. That gap — a citation-bearing derived text file with no record of what produced it,
already silently diverging from what the one tool on the machine produces today — **is this
research question's risk, demonstrated on this project's own files, not a hypothetical.**

**Conclusion for section 1:** both within a single lineage (Poppler's own ligature-handling
change) and across lineages (Wikimedia's xpdf-vs-Poppler incident, this repo's own easyflux
mismatch), `pdftotext` output for the same PDF is not guaranteed stable over time or across
builds. A quote that must "keep matching the extracted text exactly, indefinitely" cannot rely
on re-extraction reproducing what an earlier extraction produced, even nominally using "the same
command."

---

## 2. Best practice: persist the derivative, or regenerate on demand?

### 2a. OAIS: the preserved object is the fixity-checked source; a DIP may be built on demand, but from a controlled AIP

Source: CCSDS 650.0-M-2, the OAIS reference model (primary; also ISO 14721), summarized from
convergent secondary description since the primary PDF itself
([ccsds.org/Pubs/650x0m2.pdf](https://ccsds.org/Pubs/650x0m2.pdf)) redirected and the fetch tool
could not render its binary content — **flagging this explicitly: OAIS's own document text was
not read verbatim in this session; the AIP/DIP definitions below are corroborated by multiple
independent descriptions of the standard (OCLC, DPC, university digital-preservation guides) but
I could not pull the primary PDF's exact wording.** OAIS defines a **Dissemination Information
Package (DIP)**, *"derived from one or more Archival Information Packages and sent by [the]
Archive to the Consumer in response to a request,"* which *"may differ in form or content to
that which resides in the archival store"* — its own example is exactly a format transform,
"an image file might be converted from TIFF to JPEG prior to dissemination" **[cited via**
**secondary description; primary wording unverified]**. Applied here: OAIS's own model treats
on-demand regeneration as a legitimate operation for the *dissemination* copy, but only ever
*from* an **Archival Information Package** that is itself fixity-checked and does not change.
The open question this model doesn't answer for this project is which object plays the AIP role:
if the PDF is the AIP and the `.txt` is generated fresh for every DIP, OAIS's own logic still
requires the PDF's fixity to be checked before each regeneration — the source integrity
guarantee, not the extracted text's, is what OAIS actually vouches for. It says nothing about
whether the *extraction step itself* is stable, which is exactly section 1's finding that it
isn't.

### 2b. Practitioners that actually do this — HathiTrust and Internet Archive — persist the extracted text, not just the source image

Source: [HathiTrust — Digital Object Specifications](https://www.hathitrust.org/member-libraries/resources-for-librarians/contributor-toolkit/digital-object-specifications/)
and the IPRES paper
["Adding New Content Types to a Large-Scale Shared Digital Repository"](https://www.hathitrust.org/documents/hathitrust-ipres-201009.pdf)
(both primary, HathiTrust's own). A HathiTrust digital object package *"usually [contains] image
files and OCR text representing a physical volume"* **[cited]**, with a filename rule making the
pairing explicit: *"Filenames MUST match the corresponding page image, plus the `.txt`
extension. Example: The OCR file for `00000001.jp2` MUST be named `00000001.txt`"* **[cited]**.
The OCR text is submitted and stored as its own permanent file inside the preservation package —
not regenerated from the image on every access.

Source: [Internet Archive — OCR at the Internet Archive with Tesseract and hOCR](https://archive.org/developers/ocr.html)
(primary, Internet Archive's own developer docs). Uploaded items get a derive step that produces
several persisted OCR-derived files (`*_hocr.html`, `*_djvu.txt`, etc.) **[cited]**, and the
metadata explicitly carries `ocr_module_version`, described as identifying *"the version of the
OCR module that was used to perform the resulting hOCR file[, which] can be used to potentially
perform OCR on items again if problems are found in a specific version"* **[cited]**. Two things
follow directly from Internet Archive's own wording: (1) the derived text is stored, not
recomputed per request, and (2) they anticipated exactly section 1's finding — that a later OCR
engine version might produce different, better text — by recording *which* engine version
produced *this* stored copy, so a stale extraction can be identified and deliberately
re-run rather than silently drifting.

### 2c. E-discovery: extracted text is a required, separately-delivered artifact, not a re-derivable convenience

Source: [EDRM Processing Standards Guide](https://edrm.net/resources/frameworks-and-standards/edrm-model/edrm-stages-standards/edrm-processing-standards-guide-version-2/)
and [EDRM Production Standards](https://edrm.net/resources/frameworks-and-standards/edrm-model/edrm-stages-standards/edrm-production-standards-version-2/)
(primary — EDRM is the e-discovery industry's own standards body). Its processing output
requirement: *"Files should be processed to include extracted text[; for] files where the
processing system is unable to extract text ... the files should be imaged and then processed
through an OCR generator,"* and delivery requires *"a load file that provides important
information about each document"* pairing the extracted/OCR text to the source **[cited, per
EDRM's wiki summary of the standards; exact PDF wording not independently re-verified,
**[unverified]****]**. E-discovery is a citation-verification domain in the strict legal sense —
a quoted line from a produced document must trace back to defined, fixed bytes — and its own
standard's answer is to deliver the extracted text as a first-class artifact alongside the
source image, not to regenerate it from the native file each time it is needed.

### 2d. Reproducible-builds.org: the closest primary source for "pin the tool" as a philosophy, and why it's a different guarantee

Source: [reproducible-builds.org — Definitions](https://reproducible-builds.org/docs/definition/)
and [— Why does it matter?](https://reproducible-builds.org/docs/why/) (primary, the project's
own docs). Core definition: *"A build is reproducible if given the same source code, build
environment and build instructions, any party can recreate bit-by-bit identical copies of all
specified artifacts"* **[cited]**, verified *"by bit-by-bit comparison"* of the rebuilt artifact
**[cited]**. The stated purpose is adversarial: catching a compromised build environment that
inserts something not in the source, illustrated by real backdoored-Xcode-style attacks
**[cited]**. This is a genuinely different guarantee than the citation-quote problem here: it
guarantees *this build, redone, matches this build* — it does not promise that a build from five
years ago and a build from today of "the same" source produce identical output if the tool
itself legitimately changed behavior in between (exactly what Poppler's ligature-normalization
change in 2012 did, section 1a). Reproducible-builds' own model handles that by pinning the
*build environment* (including tool version) as part of "the same inputs" — which only helps if
you actually keep that old environment runnable indefinitely. Tectonic's bundle-pinning, which
this project already uses (`docs/research/latex-engine-ats.md`, and issue #5 recording it),
follows exactly this model: pin, then log, the exact version per build.

**Conclusion for section 2:** No primary source recommends re-deriving a citation-bearing text
extraction on demand as sufficient by itself. Every practitioner in a genuinely analogous
domain — library preservation (HathiTrust, Internet Archive) and legal discovery (EDRM) — stores
the derived text as its own persisted artifact, paired to its source. OAIS's own model permits
on-demand dissemination copies, but only ever generated from a source whose *own* fixity is
checked, and OAIS is silent on whether the *transform* (extraction) itself is stable — which,
per section 1, `pdftotext` is not, across time or lineage.

---

## 3. Should a persisted `.txt` also carry a source-PDF hash and a tool/version/flags record?

**Yes, and there is a named standard for exactly this shape of metadata.**

Source: [Library of Congress — PREMIS Data Dictionary for Preservation Metadata](https://www.loc.gov/standards/premis/)
(primary; LOC's own PDF returned HTTP 403 to automated fetch in this session, so the wording
below is drawn from PREMIS 3.0 summaries that converged independently — **flagging explicitly:
not independently re-verified against the primary PDF text, [unverified] at the exact-wording
level, though the existence and shape of these semantic units is corroborated by multiple
sources describing the same standard**). PREMIS defines three of the four entities this
project's own use case needs directly: an **Object** entity carrying identifier, format, size,
and *fixity* (checksum) information; an **Event** entity recording what preservation-relevant
action happened, with an `eventDetail`/`eventDetailInformation` field for specifics; and an
**Agent** entity for who or what performed the event, with `agentVersion` added specifically *"to
express the version of software Agents."* **[cited via secondary summary of PREMIS 3.0; primary
PDF wording unverified]**.

Mapped onto this project's own already-established pattern: the LaTeX research
(`docs/research/latex-engine-ats.md`) already recommends recording Tectonic's exact version and
bundle digest per build, and issue #5 records the install location and exact compile command
used — the same PREMIS shape (Object fixity + Event + Agent/agentVersion), just not named as
such. Internet Archive's `ocr_module_version` field (section 2b) is the same pattern again, in
production, specifically for a text-extraction derivative. Applying it to a `.txt` extracted from
a story PDF costs little: a source-PDF hash (Object fixity — catches the PDF itself changing
underneath the stored quote), the extraction tool name, version, and exact flags used (Agent +
Event detail — catches exactly the kind of silent mismatch found directly in section 1d), and
ideally a hash of the resulting `.txt` itself, so a later re-read of the file can detect
corruption or an unrecorded hand-edit independent of whether the PDF or the tool ever changed.

---

## 4. Is pinning the extraction tool an alternative to persisting the text, or complementary?

**Complementary — and no primary source treats them as substitutes.** Pinning the tool (the
Tectonic-style treatment: exact version, called by full path, logged per use) guarantees that
*if* you re-run extraction, you get what that pinned version produces *today*. It does not
guarantee that re-running it reproduces what an *earlier* run produced, because:

- The pinned version itself may have shipped a real behavior change since the `.txt` was first
  produced (Poppler's ligature-normalization change, section 1a, is exactly this: a version
  change inside one lineage, not a lineage switch).
- Even with a version genuinely fixed and unchanged, this repo's own test (section 1d) found one
  of two files did not reproduce with the one `pdftotext` on the machine today under the flag the
  original was reportedly made with — and there is no record to say why, because nothing was
  pinned or logged when the original `.txt` was made.
- Zotero (section 1c) — the real-world citation tool closest to this project's need — pins *and*
  vendors its own binary on every OS specifically so it never depends on "whatever `pdftotext`
  this machine happens to have," which is a stronger commitment than version-pinning alone; it
  still stores its extracted text in its own database rather than re-extracting from the PDF on
  every citation lookup **[inference: Zotero's own architecture stores parsed metadata/text in
  its local database as a matter of general design; the cross-xpdf repo and mailing-list thread
  read for this research don't state the "why persist" reasoning directly, so this specific
  inference about Zotero's storage motive is mine, not a quoted Zotero source]**.

**What pinning would cost in this environment, concretely:**

- **xpdf lineage**: already present, `/mingw64/bin/pdftotext.exe`, xpdf 4.06 **[observed, this
  session]** — but it arrived as a side effect of installing Git for Windows, is not on PATH
  outside Git Bash, and is not declared anywhere as a project dependency. Pinning it "for real"
  (Tectonic-style) means either vendoring that exact binary into the repo (Zotero's approach) or
  recording its full path + version and treating a future Git for Windows upgrade that changes
  or removes it as a build failure to catch, not a silent drift.
- **Poppler lineage**: not present on this machine at all. The Windows-native path is a
  third-party packaging, [oschwartz10612/poppler-windows](https://github.com/oschwartz10612/poppler-windows)
  — *"Download Poppler binaries packaged for Windows with dependencies"*, itself built from
  *"compiled Poppler binaries from conda-forge poppler-feedstock"* **[cited]** — a separate
  install, a separate version number, and a separate update cadence from the xpdf copy riding
  along inside Git for Windows. Choosing Poppler over xpdf is not a flag change; it is a second
  binary to fetch, place, and pin independently, exactly the two-different-install-paths cost
  named in this ticket's own framing.
- Either way, the mechanics mirror the LaTeX-engine research exactly: pick a lineage, pin an
  exact version, call it by a full, explicit path, and log that version per extraction — the same
  shape already recommended for Tectonic and already the convention this project uses.

---

## Answer to the four research questions

**1. Do lineages/versions diverge?** Yes — Poppler's own changelog documents a ligature-handling
change within its own lineage; a real Wikimedia incident shows xpdf and Poppler diverging
sharply on the same PDF; and this repo's own two committed `.txt` files, tested directly this
session, disagree with what the one `pdftotext` on this machine produces today for one of the two
source PDFs, under the flag both were reportedly made with.

**2. Persist or regenerate, per best practice?** Persist. Every primary source in a genuinely
analogous domain (HathiTrust, Internet Archive, EDRM) stores the derived text as its own artifact
next to the source, not as something recomputed on demand. OAIS permits on-demand dissemination
copies, but only from a fixity-checked source, and says nothing that would make `pdftotext`'s own
extraction step trustworthy to redo unattended, indefinitely.

**3. Worth hashing the source and logging tool/version/flags?** Yes — this is not a novel idea to
bolt on; it is the PREMIS Object-fixity / Event / Agent-version shape, already precedented in
production by Internet Archive's `ocr_module_version`, and already this project's own convention
for Tectonic.

**4. Pin the tool: alternative or complement?** Complement. Pinning controls what a *future*
extraction run will do; it cannot retroactively guarantee that a *past* extraction (already
turned into a stored quote) matches what the pinned tool would produce today, and this repo's own
files already show a case where it doesn't. Persisting the `.txt` is what actually keeps a quote
"matching the extracted text exactly, indefinitely," since after that point nothing needs to be
re-extracted for the quote to stay valid — pinning only reduces how often a *re-extraction*
(e.g., adding a new story PDF, or deliberately refreshing one) produces a surprise.

---

## Recommendation for issue #18

**Persist the derived `.txt` as a committed artifact next to its source PDF** (this project
already does this manually for two of seven stories) **and add, at persistence time, three small
fields**: a hash of the source PDF, the extraction tool name + exact version + flags used, and
(optionally) a hash of the resulting `.txt`. This is the PREMIS-shaped record this project
already keeps for Tectonic, applied to one more tool. Once persisted and hashed, a quote pulled
from that `.txt` stays verifiable indefinitely without depending on any extraction tool ever
running again — which matters given section 1's finding that re-extraction is not guaranteed to
reproduce the original, even nominally "the same" tool and flag, on this very machine.

**Also pin the extraction tool** — record its exact version and call it by a full, explicit path,
the same treatment Tectonic already gets — but treat this as reducing *future* surprises when a
new story PDF is extracted, not as a substitute for storing what's already been extracted. Given
this environment has only the xpdf lineage installed today (`/mingw64/bin/pdftotext.exe`, 4.06,
not on PATH outside Git Bash, not a declared dependency), the lowest-cost path is to declare and
pin that copy explicitly (or vendor a fixed binary, Zotero-style, if the Git-for-Windows-supplied
copy is judged too likely to change underneath the project); switching to the Poppler lineage
would additionally require a separate, differently-versioned Windows install
([oschwartz10612/poppler-windows](https://github.com/oschwartz10612/poppler-windows)) with no
evidence it produces meaningfully better output for this project's PDFs specifically — that
would need its own spike if a specific extraction defect ever motivates it.

**Do not rely on re-extraction on demand alone.** No source found — preservation, e-discovery, or
software-supply-chain — recommends that shape for content that must keep matching a stored quote
indefinitely, and this repo's own files already show why: one of its two existing extractions no
longer reproduces with the only tool on the machine today, and nothing was recorded that would
explain why.

## Unverified list

- Whether the `gpoo/poppler` GitHub mirror of `NEWS` is byte-identical to the canonical
  `gitlab.freedesktop.org/poppler/poppler` copy (the latter returned an anti-bot challenge page
  to automated fetch in this session).
- The exact primary-source wording of OAIS (CCSDS 650.0-M-2) on AIP/DIP — corroborated by
  multiple independent secondary descriptions, but the primary PDF's own text was not read
  verbatim (redirect + binary-PDF fetch limitations in this session).
- The exact primary-source wording of the PREMIS 3.0 Data Dictionary on Object fixity, Event
  detail, and Agent/`agentVersion` — LOC's own PDF returned HTTP 403 to automated fetch in this
  session; the shape and field names are corroborated by multiple independent secondary
  descriptions of the same standard.
- The exact primary-source wording of the EDRM Processing/Production Standards PDFs — read via
  EDRM's own wiki summary of those standards, not the standards PDFs directly.
- What specifically produced the committed `easyflux-pricing-analysis-source.pdf.txt` (which
  tool, version, or flags) — it predates any git history in this repo (the whole `prototypes/`
  directory is currently untracked) and no metadata was recorded alongside it.
- Zotero's own stated reasoning for persisting extracted text in its local database rather than
  re-extracting per lookup — inferred from its general architecture, not found stated directly in
  the sources read for this research.
