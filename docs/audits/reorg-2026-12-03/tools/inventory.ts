import { readFileSync, writeFileSync, statSync, existsSync } from "fs";
import { createHash } from "crypto";
import { execFileSync } from "child_process";
const HOME = process.env.HOME!;
const NAV = process.cwd();
const sh = (cwd: string, ...a: string[]) => { try { return execFileSync("git", a, { cwd, encoding: "utf8", maxBuffer: 1 << 28 }); } catch { return ""; } };
type F = { id: string; abs: string; repo: string; rel: string; scope: string };
const files: F[] = [];
const isDoc = (p: string) => /\.(md|html|txt|ya?ml)$/.test(p) || /^(\.github\/ISSUE_TEMPLATE)/.test(p);
for (const p of sh(NAV, "ls-files").split("\n").filter(Boolean)) {
  if (!isDoc(p)) continue;
  const top = p.split("/")[0];
  const scope = p.startsWith(".claude/") ? "project-config" : top === "inbox" ? "source:inbox" : top === "references" ? "source:references" : ["CLAUDE.md", "AGENTS.md"].includes(p) ? "project-config" : "navigator-doc";
  files.push({ id: p, abs: `${NAV}/${p}`, repo: NAV, rel: p, scope });
}
if (existsSync(`${NAV}/../../settings.local.json`)) {}
const ml = `${HOME}/navigator/.claude/settings.local.json`;
if (existsSync(ml)) files.push({ id: "(untracked) navigator/.claude/settings.local.json", abs: ml, repo: "", rel: "", scope: "project-config" });
for (const p of sh(`${HOME}/.claude`, "ls-files").split("\n").filter(Boolean)) {
  if (!/\.(md|json)$/.test(p) || p.startsWith("skills/binance") ) { if (!p.startsWith("skills/binance")) continue; }
  files.push({ id: `~/.claude/${p}`, abs: `${HOME}/.claude/${p}`, repo: `${HOME}/.claude`, rel: p, scope: "user-config" });
}
for (const p of ["terms.md", "settings.json.bak"]) {} 
const q = (s: any) => `"${String(s ?? "").replace(/"/g, '""').replace(/\s+/g, " ")}"`;
// edits index
const edRows = readFileSync("scratch/audit/edits.csv", "utf8").split("\n").slice(1).filter(Boolean).map(l => {
  const m = l.match(/^"((?:[^"]|"")*)",(\w+),([\w-]+),"((?:[^"]|"")*)",([^,]*),"((?:[^"]|"")*)"$/); return m ? { file: m[1], tool: m[2], sid: m[3], ts: m[5], prompt: m[6] } : null;
}).filter(Boolean) as any[];
const norm = (p: string) => p.replace(/^\/home\/joy\/navigator\/\.claude\/worktrees\/[^/]+\//, "").replace(/^\/home\/joy\/navigator\//, "").replace(/^\/home\/joy\/\.claude\//, "~/.claude/");
const byFile = new Map<string, any[]>();
for (const e of edRows) { const k = norm(e.file); (byFile.get(k) ?? byFile.set(k, []).get(k)!).push(e); }
const texts = new Map<string, string>();
for (const f of files) { try { texts.set(f.id, readFileSync(f.abs, "utf8")); } catch { texts.set(f.id, ""); } }
const all = [...texts.entries()];
const inv = ["path,scope,bytes,approx_tokens,sha256,mtime_ist,first_commit,first_commit_date,first_commit_subject,title,headings,outbound_links,inbound_refs,edit_calls,edit_sessions"];
const prov = ["path,scope,first_commit_issue,first_writer_session,first_write_ts,first_write_trigger_prompt,derived_from_sources,cited_issues,notes"];
const dup = new Map<string, string[]>();
const ist = (d: Date) => new Date(d.getTime() + 19800000).toISOString().replace("Z", "+05:30");
for (const f of files) {
  const t = texts.get(f.id)!; const buf = Buffer.from(t);
  const sha = createHash("sha256").update(buf).digest("hex");
  (dup.get(sha) ?? dup.set(sha, []).get(sha)!).push(f.id);
  let mt = ""; try { mt = ist(statSync(f.abs).mtime); } catch {}
  let fc = "", fd = "", fs = "";
  if (f.repo) { const o = sh(f.repo, "log", "--follow", "--diff-filter=A", "--format=%h|%aI|%s", "--", f.rel).trim().split("\n").pop() ?? ""; [fc, fd, ...[fs]] = o.split("|"); fs = o.split("|").slice(2).join("|"); }
  const title = (t.match(/^name:\s*(.+)$/m)?.[1] ?? t.match(/^#\s+(.+)$/m)?.[1] ?? t.match(/<title>(.*?)<\/title>/)?.[1] ?? "").trim();
  const heads = (t.match(/^#{1,4}\s/gm) ?? []).length;
  const out = new Set<string>();
  for (const m of t.matchAll(/\]\(([^)#\s]+)/g)) if (!/^https?:|^mailto:/.test(m[1])) out.add(m[1]);
  for (const m of t.matchAll(/`((?:docs|scripts|\.claude|inbox|references|portfolio|freelance|data|resume)\/[\w./-]+)`/g)) out.add(m[1]);
  for (const m of t.matchAll(/^@([\w./-]+)$/gm)) out.add(m[1]);
  const base = f.id.split("/").pop()!;
  let inb = 0;
  if (base.length > 5 || f.id.includes("/")) for (const [id, tx] of all) { if (id === f.id) continue; if (tx.includes(f.rel || f.id) || (base.length > 8 && tx.includes(base))) inb++; }
  const ed = byFile.get(f.rel && f.repo === NAV ? f.rel : f.id) ?? [];
  ed.sort((a, b) => a.ts.localeCompare(b.ts));
  inv.push([q(f.id), f.scope, buf.length, Math.round(buf.length / 4), sha.slice(0, 16), mt, fc, fd, q(fs), q(title), heads, out.size, inb, ed.length, new Set(ed.map(e => e.sid)).size].join(","));
  const src = new Set<string>(); for (const m of t.matchAll(/\b((?:inbox|references)\/[\w./@-]+)/g)) src.add(m[1].replace(/[.,;:)]+$/, ""));
  const iss = new Set<string>(); for (const m of t.matchAll(/#(\d{2,4})\b/g)) iss.add(m[1]);
  const fi = fs.match(/#(\d{2,4})/)?.[1] ?? "";
  prov.push([q(f.id), f.scope, fi, ed[0]?.sid ?? "", ed[0]?.ts ?? "", q((ed[0]?.prompt ?? "").slice(0, 160)), q([...src].slice(0, 8).join(" ")), q([...iss].slice(0, 12).join(" ")), q(f.scope.startsWith("source") ? "SOURCE input, not reorganized (D2)" : "")].join(","));
}
writeFileSync("scratch/audit/inventory.csv", inv.join("\n") + "\n");
writeFileSync("scratch/audit/provenance.csv", prov.join("\n") + "\n");
const d = [...dup.values()].filter(v => v.length > 1);
writeFileSync("scratch/audit/exact-dups.txt", d.map(v => v.join("\n  ")).join("\n\n"));
console.log({ files: files.length, dupGroups: d.length });
