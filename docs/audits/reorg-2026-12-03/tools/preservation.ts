// Phase 5 check 4: every unique normalized paragraph of the OLD markdown files exists in the NEW set.
// usage: bun preservation.ts <old-tree-dir> <new-tree-dir> [out-file] [old-file-list]   (both a git archive or worktree root)
import { readFileSync } from "fs";
import { execFileSync } from "child_process";
const [oldDir, newDir, outFile, listFile] = process.argv.slice(2);
const files = (d: string) => execFileSync("git", ["ls-files", "-z", "*.md"], { cwd: d, encoding: "utf8" }).split("\0").filter(Boolean);
const norm = (s: string) => s.toLowerCase().replace(/[*_`|>#-]+/g, " ").replace(/\s+/g, " ").trim();
const paras = (t: string) => t.split(/\n\s*\n/).map(norm).filter(p => p.length >= 30);
const oldFiles = listFile ? readFileSync(listFile, "utf8").split("\n").filter(Boolean) : files(oldDir);
let corpus = ""; for (const f of files(newDir)) { try { corpus += "\n" + norm(readFileSync(`${newDir}/${f}`, "utf8")); } catch {} }
const seen = new Set<string>(); let total = 0; const missing: { file: string; text: string }[] = [];
for (const f of oldFiles) { let t = ""; try { t = readFileSync(`${oldDir}/${f}`, "utf8"); } catch { continue; }
  for (const p of paras(t)) { if (seen.has(p)) continue; seen.add(p); total++; if (!corpus.includes(p)) missing.push({ file: f, text: p }); } }
console.log(JSON.stringify({ oldFiles: oldFiles.length, uniqueParagraphs: total, missing: missing.length }));
const by: Record<string, number> = {}; for (const m of missing) by[m.file] = (by[m.file] ?? 0) + 1;
console.log(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([f, n]) => `${n}\t${f}`).join("\n"));
if (outFile) require("fs").writeFileSync(outFile, missing.map(m => `## ${m.file}\n${m.text}\n`).join("\n"));
