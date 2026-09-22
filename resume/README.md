# resume/

LaTeX Template, build tooling and the check seam for the Resume builder.

- `template.tex` — layout only. Four content macros (`\Person`, `\Entry`, `\Bul`, `\EduRow`), fixed section order, 10pt/0.5in floors. No words about the person live here; content arrives via `content.tex`, generated at build time.
- `build.ts` — `renderContentTex()` turns a `ResumeContent` object into `content.tex`; `compile()` copies fonts and the template into a scratch dir, invokes Tectonic, and verifies the PDF is exactly one page. Run directly (`bun resume/build.ts`) it builds a hardcoded fixture, proving the toolchain works before anything reads real Portfolio data (issue #27; the render seam proper, reading real Portfolio data, is issue #30).
- `build/` — scratch output (PDF, fonts, Tectonic's own `out/`); gitignored, rebuilt every run.
- `selection.ts` — the `Selection` shape: the builder's only input besides `portfolio.db` (per-experience Framed bullets, `gaps`, `flags`, `assessment`).
- `check.ts` — `check(db, selection, profile)`, the check seam (issue #28): a pure function, no filesystem or Tectonic dependency, that enforces every rule that can block a render (cited-Fact existence/confirmation, number-to-Fact resolution and its qualifiers, the verb ceiling, Claim limits, Derived figures, and an estimated one-page fit). Reads only `builder_*` views, never a base table (`check.test.ts`'s last test gates this). The report's non-blocking sections (term-reuse, requirement mapping, Self-assessment) are issue #29.
- `render.ts` — the render seam (issue #30): `render(db, selection, profile, outDir)` runs `check()` first (a blocked selection never reaches Tectonic) and, once it passes, calls `buildResumeContent()` to map the selection's cited experiences (via `builder_experience`) and bullets into a `ResumeContent`, then `compile()`. Same access contract as `check.ts` (`render.test.ts`'s last test gates it). Skills are never populated here — the Selection shape (issue #28) has no field naming which skills to print, and there is no `builder_skill` view; left for a future ticket.

## Toolchain

- **Tectonic 0.17.0**, invoked by full path (`C:\Users\navaneeth\AppData\Local\Programs\tectonic\tectonic.exe`) rather than relying on PATH.
- Bundle URL is pinned (`https://relay.fullyjustified.net/default_bundle_v33.tar`) and printed on every build.
- Fonts (Calibri, 4 weights) are copied from `C:\Windows\Fonts` into the scratch dir at build time — never committed.
- **Fallback**: if Tectonic is unavailable, MiKTeX can compile `template.tex` with the same fonts copied into a `fonts/` folder next to it. `\usepackage{fontspec}` needs XeLaTeX or LuaLaTeX (not plain `pdflatex`) — run MiKTeX's `xelatex`. This path isn't automated; it's a manual fallback only.
