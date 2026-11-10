---
paths:
  - "resume/**"
  - "data/resumes/**"
---

# Resume build gotchas

- **Tectonic "File ... not found"** (e.g. `size11.clo` on a Cover letter): `build.ts` compiles cache-only (`-C`), so a package no earlier build used is missing. Fill the cache once: in a scratch directory holding `letter.tex` (or `template.tex`), a `fonts/` copy and a `content.tex`, run Tectonic's `-X compile <file> --bundle` with `TECTONIC_BUNDLE` from `build.ts`, without `-C`.

# Resume versions

Edit the version's Selection JSON with Edit, then `bun resume/build.ts [--issue <n> | --job <id>] <selection.json> <draft name>` builds it into that issue's or Job's Drafts folder in `navigator-data/drafts/` (inside an issue's worktree the issue is read from its folder name).
