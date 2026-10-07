// Re-hashes every PDF and its .txt extraction under inbox/ against its
// <name>.pdf.provenance.json sidecar, and flags any mismatch.
//
// This closes the gap that let easyflux-pricing-analysis-source.pdf.txt drift
// silently from its source PDF before provenance sidecars existed (see the
// wayfinder map, issue #18: a fresh extraction on this machine did not
// reproduce that committed .txt byte-for-byte).
//
// It checks the source files inbox-status.ts lists, so a Work export's raw
// copy (export/), which is ingested as one work-export.db, is skipped.
//
// Run: bun scripts/portfolio/verify-provenance.ts
import { readFileSync, existsSync } from "fs";
import { join } from "path";
import { inboxFiles, sha256File as sha256 } from "./inbox-status";

export function provenanceProblems(inboxDir: string, repoRoot: string): { checked: number; problems: string[] } {
  const pdfs = inboxFiles(inboxDir, repoRoot).filter((f) => f.path.toLowerCase().endsWith(".pdf"));
  const problems: string[] = [];

  for (const { path: rel, abs: pdfPath } of pdfs) {
    const txtPath = pdfPath + ".txt";
    const provPath = pdfPath + ".provenance.json";

    if (!existsSync(provPath)) {
      problems.push(`MISSING provenance: ${rel}`);
      continue;
    }
    if (!existsSync(txtPath)) {
      problems.push(`MISSING .txt extraction: ${rel}`);
      continue;
    }

    const provenance = JSON.parse(readFileSync(provPath, "utf8"));
    if (sha256(pdfPath) !== provenance.source_pdf_hash) {
      problems.push(`DRIFT: ${rel} — source PDF hash no longer matches its provenance sidecar`);
    }
    if (sha256(txtPath) !== provenance.txt_hash) {
      problems.push(`DRIFT: ${rel} — .txt extraction no longer matches its provenance sidecar (re-extraction needed)`);
    }
  }
  return { checked: pdfs.length, problems };
}

if (import.meta.main) {
  const repoRoot = join(import.meta.dir, "..", "..");
  const { checked, problems } = provenanceProblems(join(repoRoot, "inbox"), repoRoot);
  for (const p of problems) console.log(p);
  console.log(`\nchecked ${checked} PDF(s), ${problems.length} problem(s)`);
  process.exit(problems.length ? 1 : 0);
}
