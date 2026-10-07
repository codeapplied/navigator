import { test, expect, afterAll } from "bun:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { provenanceProblems } from "./verify-provenance";
import { sha256File } from "./inbox-status";

const root = mkdtempSync(join(tmpdir(), "verify-provenance-test-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const write = (rel: string, body: string) => {
  const p = join(root, rel);
  mkdirSync(join(p, ".."), { recursive: true });
  writeFileSync(p, body);
  return p;
};

test("flags a missing sidecar and drift, and skips a Work export's raw copy", () => {
  const good = write("inbox/a/good.pdf", "pdf");
  const txt = write("inbox/a/good.pdf.txt", "text");
  write("inbox/a/good.pdf.provenance.json", JSON.stringify({ source_pdf_hash: sha256File(good), txt_hash: sha256File(txt) }));
  write("inbox/a/bare.pdf", "pdf");
  write("inbox/a/drift.pdf", "pdf");
  write("inbox/a/drift.pdf.txt", "text");
  write("inbox/a/drift.pdf.provenance.json", JSON.stringify({ source_pdf_hash: "old", txt_hash: "old" }));
  write("inbox/a/workFiles/work-export.md", "marker");
  write("inbox/a/workFiles/export/sp/tender.pdf", "pdf");
  write("inbox/a/workFiles/report.pdf", "pdf");

  const { checked, problems } = provenanceProblems(join(root, "inbox"), root);
  expect(checked).toBe(4);
  expect(problems).toEqual([
    "MISSING provenance: inbox/a/bare.pdf",
    "DRIFT: inbox/a/drift.pdf — source PDF hash no longer matches its provenance sidecar",
    "DRIFT: inbox/a/drift.pdf — .txt extraction no longer matches its provenance sidecar (re-extraction needed)",
    "MISSING provenance: inbox/a/workFiles/report.pdf",
  ]);
});
