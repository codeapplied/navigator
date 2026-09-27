# PDF sources

Extract with poppler's pdftotext, the tool every existing sidecar names
(`/mingw64/bin/pdftotext`, first on the bash PATH, is xpdf and extracts
differently):

```
"$LOCALAPPDATA/Microsoft/WinGet/Packages/oschwartz10612.Poppler_Microsoft.Winget.Source_8wekyb3d8bbwe/poppler-25.07.0/Library/bin/pdftotext" -raw -enc ASCII7 <file> <file>.txt
```

Write `<file>.provenance.json` in the shape of the existing sidecars
(`source_pdf_hash`, `txt_hash`, both from `sha256File`, `tool`, `version`,
`flags`, `extracted_at`), then run `bun scripts/portfolio/verify-provenance.ts`.

Done when `verify-provenance.ts` reports 0 problems.
