# resume/

LaTeX Template and build tooling for the Resume builder (issue #27).

- `template.tex` — layout only. Four content macros (`\Person`, `\Entry`, `\Bul`, `\EduRow`), fixed section order, 10pt/0.5in floors. No words about the person live here; content arrives via `content.tex`, generated at build time.
- `build.ts` — `renderContentTex()` turns a `ResumeContent` object into `content.tex`; `compile()` copies fonts and the template into a scratch dir, invokes Tectonic, and verifies the PDF is exactly one page. Run directly (`bun resume/build.ts`) it builds a hardcoded fixture, proving the toolchain works before anything reads real Portfolio data.
- `build/` — scratch output (PDF, fonts, Tectonic's own `out/`); gitignored, rebuilt every run.

## Toolchain

- **Tectonic 0.17.0**, invoked by full path (`C:\Users\navaneeth\AppData\Local\Programs\tectonic\tectonic.exe`) rather than relying on PATH.
- Bundle URL is pinned (`https://relay.fullyjustified.net/default_bundle_v33.tar`) and printed on every build.
- Fonts (Calibri, 4 weights) are copied from `C:\Windows\Fonts` into the scratch dir at build time — never committed.
- **Fallback**: if Tectonic is unavailable, MiKTeX can compile `template.tex` with the same fonts copied into a `fonts/` folder next to it. `\usepackage{fontspec}` needs XeLaTeX or LuaLaTeX (not plain `pdflatex`) — run MiKTeX's `xelatex`. This path isn't automated; it's a manual fallback only.
