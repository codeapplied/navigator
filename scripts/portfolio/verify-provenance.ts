// Re-hashes every PDF and its .txt extraction under inbox/ against its
// <name>.pdf.provenance.json sidecar, and flags any mismatch.
//
// This closes the gap that let easyflux-pricing-analysis-source.pdf.txt drift
// silently from its source PDF before provenance sidecars existed (see the
// wayfinder map, issue #18: a fresh extraction on this machine did not
// reproduce that committed .txt byte-for-byte).
//
// Run: bun scripts/portfolio/verify-provenance.ts
import { readdirSync, readFileSync, existsSync } from "fs";
import { createHash } from "crypto";
import { join, dirname } from "path";

const ROOT = join(import.meta.dir, "..", "..", "inbox");

function sha256(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function findPdfs(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...findPdfs(p));
    else if (entry.name.toLowerCase().endsWith(".pdf")) out.push(p);
  }
  return out;
}

const pdfs = findPdfs(ROOT).sort();
let problems = 0;

for (const pdfPath of pdfs) {
  const txtPath = pdfPath + ".txt";
  const provPath = pdfPath + ".provenance.json";
  const rel = pdfPath.slice(dirname(ROOT).length + 1);

  if (!existsSync(provPath)) {
    console.log(`MISSING provenance: ${rel}`);
    problems++;
    continue;
  }
  if (!existsSync(txtPath)) {
    console.log(`MISSING .txt extraction: ${rel}`);
    problems++;
    continue;
  }

  const provenance = JSON.parse(readFileSync(provPath, "utf8"));
  const pdfHash = sha256(pdfPath);
  const txtHash = sha256(txtPath);

  if (pdfHash !== provenance.source_pdf_hash) {
    console.log(`DRIFT: ${rel} — source PDF hash no longer matches its provenance sidecar`);
    problems++;
  }
  if (txtHash !== provenance.txt_hash) {
    console.log(`DRIFT: ${rel} — .txt extraction no longer matches its provenance sidecar (re-extraction needed)`);
    problems++;
  }
}

console.log(`\nchecked ${pdfs.length} PDF(s), ${problems} problem(s)`);
process.exit(problems ? 1 : 0);
