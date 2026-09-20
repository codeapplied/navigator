# Research: LaTeX engine and ATS-safe layout

Resolves issue #2 (part of map #1). Sources were read on 2026-09-20. Nothing was installed; no LaTeX engine was run, so every statement about how a LaTeX build behaves is either cited or marked.

Evidence tags used below:

- **[cited]**: stated by the source at the URL given.
- **[observed]**: I ran a command on this machine and saw the output. The command is given.
- **[inference]**: my reasoning from cited or observed facts; not confirmed by running LaTeX.
- **[unverified]**: could not be confirmed. Listed again at the end.

## 1. Recommendation

**Use Tectonic (XeLaTeX-compatible) as the engine, pinned by recording its version and bundle digest on every build. Fall back to MiKTeX if the first spike build (section 5) fails.**

Why Tectonic fits this machine and this builder:

- It is one executable with no installer, no admin rights and no Perl [cited: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/docs/src/installation/index.md , "all of Tectonic's functionality is delivered in a single executable file"]. The Windows release zip is about 20 MB [cited: asset sizes from https://api.github.com/repos/tectonic-typesetting/tectonic/releases/tags/tectonic@0.17.0 : `tectonic-0.17.0-x86_64-pc-windows-msvc.zip` 21,060,223 bytes].
- It fetches missing packages by itself from a bundle, so an agent never hits a "package not found, run tlmgr" dead end [cited: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/docs/src/getting-started/unicode.md , "Tectonic's ability to fetch such files on the fly is why its installation is so much easier"].
- The compile command is one line with no interactive mode documented: `tectonic -X compile resume.tex --outdir <dir>` [cited: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/docs/src/v2cli/compile.md]. Engine chatter is printed only on a fatal error by default [cited: .../docs/src/v2cli/build.md, `--print` option].
- The current resume was already produced by XeTeX's back end: its PDF metadata says `Producer: xdvipdfmx`, `Creator: LaTeX via pandoc`, fonts Calibri embedded [observed: I inflated the PDF's streams with a bun script and read the `/Producer`, `/Creator` and `/BaseFont` entries]. Tectonic is XeTeX-based [cited: https://tectonic-typesetting.github.io/book/latest/introduction/ , "powered by XeTeX and TeXLive"], so the same font and text-mapping pipeline applies. [inference: same back end, so same class of output; not proven identical.]
- Latest release is 0.17.0 (2026-07-27), so it is maintained [cited: release notes at https://github.com/tectonic-typesetting/tectonic/releases/tag/tectonic%400.17.0].

Costs of Tectonic that the design must handle:

1. **The default bundle is not frozen.** On each weekly re-check, if the remote bundle digest changed, Tectonic silently switches to the new digest ("Silently update hash in cache ... TODO: show a warning") [cited: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/crates/bundles/src/cache.rs]. Its own docs call a locked bundle "useful for reproducible builds" [cited: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/docs/src/howto/build-tectonic/bundle-default-config.md]. Mitigation: pass `--bundle <url or file>` explicitly [cited: compile.md option table] and log the bundle location and digest per build (build-log ticket).
2. **The default bundle looks like TeX Live 2022, not current.** `https://relay.fullyjustified.net/default_bundle_v33.tar` answered with a redirect to `https://data1b.fullyjustified.net/tlextras-2022.0r0.tar`, 2,881,562,112 bytes, Last-Modified 2026-08-26 [observed: `curl -sIL` on 2026-09-20]. The bundle source list in the repo has `texlive2023` and `texlive2024-0312` specs [cited: https://github.com/tectonic-typesetting/tectonic/tree/master/bundles/bundles], so what the default URL serves today is uncertain [unverified]. A 2022-era LaTeX kernel is fine for a one-page resume but means no `\DocumentMetadata` tagging (which XeTeX cannot use anyway, see section 3).
3. **Only XeTeX.** No pdfLaTeX or LuaLaTeX. The bundle build ignores `.lua` and `.pl` files [cited: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/bundles/bundles/texlive2024-0312/bundle.toml , `ignore` list], so latexmk (Perl) is not in it either. A one-page resume needs no latexmk.
4. **Fonts on Windows.** Referencing an installed font by name may fail: open issue "Fontspec cannot find fonts by name" [cited: https://github.com/tectonic-typesetting/tectonic/issues/1118], and the layout crate has font managers for fontconfig and macOS only, none for Windows [cited: file list at https://github.com/tectonic-typesetting/tectonic/tree/master/crates/xetex_layout/src/manager]. Whether Calibri, or the free metric-compatible Carlito (CTAN package `carlito`, described as "a font-metric compatible replacement for Calibri" [cited: https://ctan.org/json/2.0/pkg/carlito]), loads on this Windows machine is [unverified]. Referencing font files by filename works per the Tectonic docs example [cited: getting-started/unicode.md, `Extension = .otf, UprightFont = *-regular`], so ship font files in `resume/` and load them by path. Whether the bundle contains Carlito is [unverified].
5. **Network and host dependence.** First build downloads files; `--only-cached` (`-C`) then forbids network use [cited: .../v2cli/build.md]. The bundle is hosted by a third party (`fullyjustified.net`) [cited: bundles/src/lib.rs `TECTONIC_BUNDLE_PREFIX_DEFAULT` and its comment about earlier hosting on archive.org: https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/crates/bundles/src/lib.rs]. Size of the local cache after building one resume is [unverified].

### Comparison

| | Tectonic 0.17.0 | MiKTeX | TeX Live |
|---|---|---|---|
| Install size | ~20 MB zip, single exe (installed exe size not checked) | Basic installer 141.98 MB (download page dated 12/31/2025); installed size not published [unverified]. Setup utility zip 2.6 MB | Full: "7+GB". `--scheme=small`: "600+MB" (that figure is in the Unix-install section of the page, equated to BasicTeX; Windows figure [unverified]) |
| Sources | https://api.github.com/repos/tectonic-typesetting/tectonic/releases/tags/tectonic@0.17.0 | https://miktex.org/download | https://www.tug.org/texlive/quickinstall.html |
| Windows support | 0.17.0 release assets include x86_64 Windows zips (msvc and gnu); install docs cover Windows (https://tectonic-typesetting.github.io/book/latest/installation/) | Native Windows; "MiKTeX runs natively on Windows, macOS and selected Linux" https://miktex.org/faq/os-support | "Windows 10 and later are supported", 64-bit executables included https://tug.org/texlive/doc/texlive-en/texlive-en.html |
| Admin rights | Not needed (single file; Conda route "requires no administrator privileges") https://tectonic-typesetting.github.io/book/latest/installation/ | Per-user install "highly recommended" https://miktex.org/howto/install-miktex | "you normally do not need to be an administrator to create C:\texlive\2026" https://tug.org/texlive/doc/texlive-en/texlive-en.html |
| Missing packages | Auto-fetched from bundle (see above) | On-the-fly install; setting Ask me / Always / Never at install time https://miktex.org/howto/install-miktex ; per-run `--enable-installer` / `--disable-installer` https://docs.miktex.org/manual/texfeatures.html . Unattended runs need Always or the flag [inference] | No on-the-fly fetch documented; packages are added with `tlmgr` (https://tug.org/texlive/doc/tlmgr.html). Full scheme avoids the problem |
| Unattended compile | `tectonic -X compile file.tex`; no prompt documented; never tested here [unverified] | `--interaction=mode`, `--halt-on-error` documented https://docs.miktex.org/manual/miktex-xetex.html . Silent install via `miktexsetup` "suitable for unattended setup tasks" https://docs.miktex.org/manual/miktexsetup.html | `install-tl --profile x` "with no user interaction" https://tug.org/texlive/doc/install-tl.html |
| latexmk | Not available (see cost 3) | Needs Perl, which MiKTeX does not ship: error "MiKTeX could not find the script engine 'perl' which is required to execute 'latexmk'" https://github.com/MiKTeX/miktex/issues/1301 . Skip latexmk, call the engine directly [inference] | Ships a minimal Perl; may lack modules for other scripts https://tug.org/texlive/windows.html |
| Engines | XeTeX only | pdfTeX, XeTeX, LuaTeX (manual pages exist for each: https://docs.miktex.org/manual/ ) | All |
| Reproducibility | `--bundle` pins a URL or file; `-Z deterministic-mode`; docs say `SOURCE_DATE_EPOCH` is "usually sufficient for reproducible builds" https://raw.githubusercontent.com/tectonic-typesetting/tectonic/master/docs/src/v2cli/compile.md . Default bundle can change silently (cost 1) | Rolling releases. `miktexsetup download` "creates a local package repository which is a mirror of the remote package repository" and `install` installs from it https://docs.miktex.org/manual/miktexsetup.html , so a mirror can be frozen [inference] | Strongest: each year's frozen final state is archived in `tlnet-final` under the historic mirror https://tug.org/texlive/acquire.html . `SOURCE_DATE_EPOCH`/`FORCE_SOURCE_DATE` for timestamps https://www.tug.org/texlive/devsrc/Master/texmf-dist/doc/pdftex/manual/pdftex-a.pdf |

Byte-identical PDFs from any of the three were not tested [unverified]. Tectonic states byte-for-byte reproducibility as an aim, not a guarantee [cited: https://tectonic-typesetting.github.io/book/latest/introduction/ , "aims to enable easy, byte-for-byte reproducible builds"].

Why not the others:

- **MiKTeX** is the safest fallback: native, small installer, auto-install, all three engines. It is heavier (a system install with a console and registry settings) and needs the install-time "Always install missing packages" choice to run unattended. Choose it if Tectonic cannot load the fonts or packages the Template needs, or if LuaLaTeX becomes wanted.
- **TeX Live** gives the best long-term freeze but is the largest and its first install on Windows is a multi-gigabyte network install (full scheme) or a hand-picked scheme where a missing package stops the compile.

## 2. Does the boxed layout survive ATS text extraction?

**Partly. The text is all there and in order in the PDF's content stream, but a geometry-based reader scrambles four spots. No real ATS was available, so this is a proxy test, not proof about any vendor.**

### What the vendors say

Greenhouse lists these as causes of a partial or failed parse: "Complex resumes with tables, headers, and footers", "Resumes with the name and contact information in the header, footer, or text box", "Resumes that have a columned layout", "Resumes that include graphics, photos, or word art", "A resume with spaces between the letters", "Resumes without clear sections and differing formats throughout each section"; the parse limit is 2.5 MB [cited: https://support.greenhouse.io/hc/en-us/articles/200989175-Unsuccessful-resume-parse]. Uploads accepted: .doc .docx .pdf .rtf .txt [cited: https://support.greenhouse.io/hc/en-us/articles/360052218132-Supported-formats-for-resumes-cover-letters-and-other-candidate-uploads]. This is the only vendor page I could read; Lever's help page needs JavaScript and Workday, Taleo, iCIMS pages were not checked [unverified].

### What extractors do

A PDF has no reading order of its own unless it is tagged; readers use tag order when present, otherwise the content order or geometry [cited: https://www.w3.org/WAI/WCAG22/Techniques/pdf/PDF3 , "if the document is not properly tagged, a screen reader may read the document from top to bottom, across both columns"]. Xpdf's `pdftotext` documents two behaviours: default "'undo' physical layout (columns, hyphenation, etc.) and output the text in reading order", and `-raw` "Keep the text in content stream order. Depending on how the PDF file was generated, this may or may not be useful" [cited: https://www.xpdfreader.com/pdftotext-man.html]. Which behaviour a given ATS uses is [unverified].

### What I saw on the current PDF

Command: Xpdf `pdftotext` 4.06, already present at `/mingw64/bin/pdftotext`, run on `joypalnavaneeth_6369555936.pdf` in default, `-raw` and `-layout` modes with `-enc UTF-8` [observed]. The PDF has no `/StructTreeRoot` or `/MarkInfo`, so it is untagged; it has three `/ToUnicode` maps [observed, bun script over the inflated streams].

Note on method: my first run omitted `-enc UTF-8` and showed every bullet as U+FFFD. That was Xpdf's default Latin-1 output encoding [cited: xpdfreader man page, "This defaults to Latin1"], not a defect in the PDF. With UTF-8 the bullets extract as U+2022 [observed].

| Mode | Result [observed] |
|---|---|
| `-raw` (content-stream order) | Everything in correct order: name, contact line, each section, each job title with its dates on the same line, bullets intact, table borders leave no noise, skills row by row, ligature words ("Certification", "flagging", "fields") intact |
| default (geometry reading order) | Header scrambled: "Udaipur, India, 313001 EXPERIENCE" fused, then name, then email, then LinkedIn. Whole bullet lists collapse into one line. Left-column labels are interleaved with bullets: "Cultural Core, • Led ... Research Scholars • Managed ... Day, IIT Madras • Redesigned ...". Right-aligned cells are split from their rows: "Udaipur", "Madras", "Visakhapatnam" and all dates in Academic Qualifications, and the years for Positions and Extra-curricular ("2017 2018 2016- 2017") land after the text. Skills read column by column ("Pricing Analysis SEO & Keyword Research B2B Field Sales AI Lead Generation & Enrichment") |
| `-layout` | Most rows survive but the header is split across lines, dates fall on separate lines, and in Skills "AI" sits on a different line from "Willingness-to-Pay" |

Two further findings [observed]:

- **Hyphens.** All 38 hyphens extract as U+2010 and none as ASCII `-` ("3‐stage", "Data‐Driven", "hand‐built"). Whether ATS keyword matching normalises U+2010 is [unverified]; the cause (font cmap, TeX ligature or source text) is [unverified].
- **Content defect, not layout.** "AI Willingness-to-Pay" is split over two skill cells ("AI", then "Willingness-to-Pay"). Flag it to the user; the Template cannot fix it.

Borders and shaded bars are vector drawing and add nothing to the text stream [observed: no border characters in any mode]. The damage comes from multi-column cells, side labels and right-hand cells, not from the boxes.

### LaTeX choices that keep the look and stay parseable

Everything here is [inference] from the observations above and the Greenhouse list; none was compiled. The first spike build (section 5) tests each one.

| Current element | Problem | Keep the look with |
|---|---|---|
| Header: address / name / LinkedIn in a 3-part line | Reordered in default mode; Greenhouse warns on header/text-box contact info | Name, then one contact line, centred, in the page body (not in `\fancyhdr`, a TikZ node or a text box), with blank space before the first section bar |
| Grey section title bars | None: vector fill | `\colorbox{black!12}{\parbox{\linewidth}{\textbf{EXPERIENCE}}}` or `titlesec` with a coloured box; type the heading in real capitals, no letter-spacing (`\textls`, `microtype` letterspacing) since Greenhouse lists spaced-out letters as a parse failure |
| Bordered table around each job, with title, org and date as three table columns | Fine in raw order; in geometry order the date and org separate | Keep a border with `tcolorbox`, `framed` or `\fbox` around single-column content. Inside it, one line per entry: `\textbf{Org}\hfill\textbf{Title}\hfill Dates` (one paragraph, so one text line), then the bullets as one `itemize` |
| Left label cell (project or position name wrapped over 3 lines) beside the bullets | Interleaved with bullets in default mode | Put the label on its own heading line above the bullets, with the year on the same line via `\hfill` |
| Right-aligned city and date columns in Education | Detached from their institution | `\textbf{Institution}\hfill City` then `\textit{Degree}\hfill Dates`, each on one line via `\hfill`, not `tabular` cells |
| Multi-column Skills grid | Read column by column | One paragraph per skill group: `\textbf{Sales:} a, b, c.`. If a grid is wanted, accept that geometry readers will read it by column; the raw order is row by row |
| Fonts | Missing `ToUnicode` breaks ligatures | XeLaTeX with Unicode fonts already gets `ToUnicode` maps [cited: https://github.com/latex3/latex2e/issues/465 , "this already happens for Unicode based fonts in XeTeX and LuaTeX"]. If pdfLaTeX is ever used: since LaTeX 2021-06-01 it adds `glyphtounicode` automatically [cited: https://www.latex-project.org/news/latex2e-news/ltnews33.pdf ]; before that `\pdfgentounicode=1` was needed [cited: pdfTeX manual, section 4.3.14, https://www.tug.org/texlive/devsrc/Master/texmf-dist/doc/pdftex/manual/pdftex-a.pdf ] |
| Images, icons | Greenhouse lists graphics as a failure cause | No images or icon fonts for contact details; plain text labels |
| File size | 2.5 MB parse limit | Embed only the fonts used; the current file is 74 KB |

### Tagged PDF is not the answer here

The LaTeX tagging project supports pdfLaTeX and LuaLaTeX, "the latter is the preferred engine" [cited: https://latex3.github.io/tagging-project/documentation/usage-instructions]. tagpdf says the xelatex route is "basically untested" and lacks real space glyphs [cited: https://ctan.math.illinois.edu/macros/latex/contrib/tagpdf/tagpdf.pdf , line "Theoretically, the package works with all engines, but the xelatex ... basically untested"]. Whether any ATS reads PDF tags at all is [unverified], so tagging is not worth an engine change. The better lever is making the visual order equal the content-stream order: one column, one line per entry, so raw and geometry readers agree [inference].

## 3. Suggested Template constraints for the layout ticket

Follows from sections 1 and 2; all [inference] until the spike passes.

- Single-column flow only inside every box; no `tabular`, `multicol`, `minipage` side by side, `wrapfigure` or absolute-position boxes for text.
- Every entry is a heading line (`\hfill` for right-hand items) plus an `itemize`.
- Contact details in the body, as text.
- Real-capital headings, no letter-spacing; UTF-8 source; fonts loaded by file path.
- Skills as labelled lines.

## 4. Build-log fields this research adds

For reproducibility (feeds the build-log ticket): `tectonic --version`, the `--bundle` value, the bundle digest, the font file names and hashes, and `SOURCE_DATE_EPOCH`. Where Tectonic stores the digest is the file `hashes/<sanitised bundle location>` under its user cache directory `bundles` [cited: cache.rs, `app_dirs::get_user_cache_dir("bundles")` and `hash_dir.join(&bundle_location)`]; the Windows path is [unverified].

## 5. Spike to close the open items (needs an engine; not done here)

1. Download the Tectonic zip (no installer), compile a sample resume in the layout of section 2 with `--bundle` explicit and `-C` on the second run.
2. Run `pdftotext -enc UTF-8 -raw`, default and `-layout` on the output. Pass criteria: no fused headings, dates on the same line as their entry, bullets attached to their entry, no U+FFFD, and hyphens extract as a form that keyword search matches.
3. Record: whether Calibri or Carlito loads by file path; installed cache size; whether a second run works offline; whether the bundle serves the packages `tcolorbox`, `titlesec`, `enumitem`, `xcolor`, `fontspec`.
4. If any of that fails, repeat with MiKTeX Basic and `--enable-installer`.

## 6. Unverified, collected

- Any ATS other than Greenhouse; whether any ATS uses default reading-order, raw order, or PDF tags.
- Whether ATS keyword matching normalises U+2010; the source of U+2010 in the current PDF.
- What content `default_bundle_v33.tar` serves today (redirect name suggests TeX Live 2022).
- Tectonic on Windows: system-font lookup, Calibri or Carlito availability, cache path and size, unattended behaviour, byte-identical rebuilds.
- Installed sizes for MiKTeX Basic and for TeX Live `scheme-small` on Windows.
- That the `tcolorbox`, `titlesec`, `enumitem` packages are in Tectonic's bundle.
- Every LaTeX layout choice in section 2's last table (none was compiled).
- The MiKTeX download page snapshot is dated 12/31/2025; a newer installer may exist.
