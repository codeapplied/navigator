# PDF sources

Extract with poppler's pdftotext (`poppler-utils`):

```
pdftotext -raw -enc ASCII7 <file> <file>.txt
```

Write `<file>.provenance.json` in the shape of the existing sidecars
(`source_pdf_hash`, `txt_hash`, both from `sha256File`, `tool`, `version`
from `pdftotext -v`, `flags`, `extracted_at`), then run
`bun scripts/portfolio/verify-provenance.ts`. Older sidecars name 25.07.0, the
laptop's poppler; the VM's 24.02.0 reproduced their `.txt` byte for byte
(checked 2026-10-15, #268); this Ubuntu has 26.01.0, not compared yet.

Done when `verify-provenance.ts` reports 0 problems.
