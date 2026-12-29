// The VM's anatomy lists (#366): every skill, agent, rule, hook, script, helper,
// plugin, MCP server and repo found on disk, each with what it does (its own
// header line or description), the issues its header names, and which files
// mention it. docs/vm-anatomy.md holds the hand-drawn map and these lists
// between <!-- vm-anatomy:<kind> --> markers, so the map stays current.
//
// Default output feeds what's-waiting: one `Map:` line when disk holds items
// the map lacks, or the map lists items gone from disk; nothing when they match.
// Worktrees, chats and processes change by the hour, so the lists leave them out.
// --write rewrites the lists in docs/vm-anatomy.md from disk, with a Runs column (#1365): counts from the saved chats
// over 30 days for scripts, helpers and hook files, and /skill-doctor's uses for skills (it runs `claude -p /skill-doctor`).
//
// Run: bun scripts/vm-anatomy.ts [--write]

import { existsSync, lstatSync, readFileSync, readdirSync, readlinkSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { DAYS, countRuns, parseSkillDoctor, sinceIso, type RunTarget } from "./vm-runs.ts";

export const HOME = "/home/joy";
export const REPO = join(import.meta.dir, "..");
export const MAP = join(REPO, "docs", "vm-anatomy.md");
const MAX_WHAT = 150;
const MAX_REFS = 4;
const SHOW_USERS = 2;

export interface Item { kind: string; name: string; what: string; why: string[]; path: string; usedBy?: string; runs?: string }
export interface Roots { home: string; repo: string; managed: string }

export const KINDS: Record<string, string> = {
  "skills-global": "Skills for every project (`~/.claude/skills`)",
  "skills-project": "Navigator skills (`.claude/skills`)",
  "agents-global": "Agents for every project (`~/.claude/agents`)",
  agents: "Navigator agents (`.claude/agents`)",
  rules: "Rules (`~/.claude/rules`, `.claude/rules`)",
  hooks: "Hooks wired in settings, by event",
  "hook-files": "Hook files (`~/.claude/hooks`)",
  scripts: "Navigator scripts (`scripts/`)",
  helpers: "Helper commands (`~/.local/bin`)",
  plugins: "Plugins, on and off (`~/.claude/settings.json`)",
  mcp: "MCP servers set up on this machine",
  repos: "Git repos in the home folder",
};

const read = (p: string) => { try { return readFileSync(p, "utf8"); } catch { return ""; } };
const list = (d: string) => { try { return readdirSync(d).sort(); } catch { return []; } };
const json = (p: string): any => { try { const v = JSON.parse(read(p)); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
const isTest = (n: string) => /\.test\.|\.Tests\.|fixtures/.test(n);

// The first sentence, trimmed to one table cell.
export function firstSentence(text: string): string {
  const one = text.replace(/\s+/g, " ").trim().replace(/\|/g, "\\|");
  const end = one.search(/[.!?](\s|$)/);
  const s = end > 0 ? one.slice(0, end + 1) : one;
  return s.length > MAX_WHAT ? s.slice(0, MAX_WHAT - 1) + "…" : s;
}

// Issue numbers a header names, first seen first.
export function issueRefs(text: string): string[] {
  return [...new Set([...text.matchAll(/(?<![\w/&])#(\d{2,4})\b/g)].map((m) => `#${m[1]}`))].slice(0, MAX_REFS);
}

// A code file's leading comment block (after any shebang), comment marks removed.
export function codeHeader(text: string): string {
  const out: string[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("#!")) continue;
    const m = line.match(/^\s*(#|\/\/)\s?(.*)$/);
    if (!m) { if (out.length) break; if (line.trim() === "") continue; break; }
    out.push(m[2]);
  }
  return out.join("\n");
}

// A markdown file's description: frontmatter `description:` (plain or folded),
// else its first paragraph that isn't a heading.
export function mdDescription(text: string): string {
  const fm = text.match(/^---\n([\s\S]*?)\n---/);
  if (fm) {
    const lines = fm[1].split("\n");
    const i = lines.findIndex((l) => l.startsWith("description:"));
    if (i >= 0) {
      const own = lines[i].slice("description:".length).trim();
      if (own && !/^[>|]-?$/.test(own)) return own.replace(/^["']|["']$/g, "");
      const folded: string[] = [];
      for (const l of lines.slice(i + 1)) { if (!/^\s/.test(l)) break; folded.push(l.trim()); }
      return folded.join(" ");
    }
  }
  const paras = (fm ? text.slice(fm[0].length) : text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const prose = paras.find((p) => !/^[#|-]/.test(p));
  const heading = paras.find((p) => p.startsWith("#"))?.replace(/^#+\s*/, "");
  return (paras.find((p) => !p.startsWith("#"))?.startsWith("- ") ? heading : prose) ?? heading ?? "";
}

function codeItem(kind: string, path: string, name = basename(path)): Item {
  const h = codeHeader(read(path));
  return { kind, name, what: firstSentence(h), why: issueRefs(h), path };
}

function mdItem(kind: string, path: string, name: string): Item {
  const text = read(path);
  return { kind, name, what: firstSentence(mdDescription(text)), why: issueRefs(text.split("\n").slice(0, 40).join("\n")), path };
}

// Every hook command in a settings file, as "<event>: <command and args>".
export function hookCommands(settings: any): { event: string; command: string }[] {
  const out: { event: string; command: string }[] = [];
  for (const [event, groups] of Object.entries<any[]>(settings?.hooks ?? {}))
    for (const g of groups ?? [])
      for (const h of g.hooks ?? [])
        out.push({ event: g.matcher ? `${event} (${g.matcher.replaceAll("|", "/")})` : event, command: [h.command, ...(h.args ?? [])].join(" ") });
  return out;
}

// Hook files in ~/.claude/hooks that no settings file runs.
export function unwiredHookFiles(files: string[], commands: string[]): string[] {
  return files.filter((f) => !commands.some((c) => c.includes(`/${f}`) || c.includes(` ${f.replace(/\.\w+$/, "")}`)));
}

function walk(dir: string, keep: (p: string) => boolean, out: string[] = []): string[] {
  for (const n of list(dir)) {
    const p = join(dir, n);
    let st; try { st = lstatSync(p); } catch { continue; }
    if (st.isDirectory()) { if (!["node_modules", ".venv", ".git"].includes(n)) walk(p, keep, out); }
    else if (keep(p)) out.push(p);
  }
  return out;
}

export function scan(r: Roots): Item[] {
  const items: Item[] = [];
  const claude = join(r.home, ".claude");
  const user = json(join(claude, "settings.json"));
  const off = user.skillOverrides ?? {};

  for (const n of list(join(claude, "skills"))) {
    const p = join(claude, "skills", n, "SKILL.md");
    if (!existsSync(p)) continue;
    const it = mdItem("skills-global", p, n);
    if (off[n] === "off") it.what = `**switched off in settings.** ${it.what}`;
    items.push(it);
  }
  for (const n of list(join(r.repo, ".claude", "skills"))) {
    const p = join(r.repo, ".claude", "skills", n, "SKILL.md");
    if (existsSync(p)) items.push(mdItem("skills-project", p, n));
  }
  for (const [dir, kind] of [[join(claude, "agents"), "agents-global"], [join(r.repo, ".claude", "agents"), "agents"]] as const)
    for (const n of list(dir).filter((n) => n.endsWith(".md"))) items.push(mdItem(kind, join(dir, n), n.replace(/\.md$/, "")));
  for (const [dir, label] of [[join(claude, "rules"), "~/.claude/rules/"], [join(r.repo, ".claude", "rules"), ".claude/rules/"]] as const)
    for (const n of list(dir).filter((n) => n.endsWith(".md"))) items.push(mdItem("rules", join(dir, n), label + n));

  const managed = json(r.managed);
  const wired = [
    ...hookCommands(managed).map((h) => ({ ...h, from: "managed" })),
    ...hookCommands(user).map((h) => ({ ...h, from: "user" })),
  ];
  for (const h of wired) {
    const file = h.command.split(" ").find((w) => w.startsWith("/") && !w.endsWith("/bun") && /\.(sh|ts)$|\/run$/.test(w));
    const script = file?.endsWith("/run") ? h.command.split(" ")[1] : basename(file ?? h.command.split(" ")[0]);
    items.push({ kind: "hooks", name: `${h.event}: ${script}`, what: `${h.from === "managed" ? "root-owned, " : ""}${h.command.replace(r.home, "~")}`, why: [], path: file ?? "" });
  }
  const hookDir = join(claude, "hooks");
  const hookFiles = list(hookDir).filter((n) => !isTest(n));
  const unwired = new Set(unwiredHookFiles(hookFiles, wired.map((h) => h.command)));
  for (const n of hookFiles) {
    const it = codeItem("hook-files", join(hookDir, n));
    if (unwired.has(n)) it.what = `**not run by any settings file.** ${it.what}`;
    items.push(it);
  }

  // Code files, and every extensionless file in scripts/vm (gh-app, claude-account …, #504).
  for (const p of walk(join(r.repo, "scripts"), (p) => !isTest(p) && /\.(ts|sh|ps1)$|\/vm\/[\w-]+$/.test(p)))
    items.push(codeItem("scripts", p, relative(r.repo, p)));

  const bin = join(r.home, ".local", "bin");
  for (const n of list(bin)) {
    const p = join(bin, n);
    let what = "";
    try { if (lstatSync(p).isSymbolicLink()) what = `link to ${readlinkSync(p).replace(r.home, "~")}`; } catch {}
    if (!what) {
      const text = read(p);
      what = text.includes("\0") ? "program" : firstSentence(codeHeader(text)) || "script";
    }
    items.push({ kind: "helpers", name: n, what, why: [], path: p });
  }

  const installed = json(join(claude, "plugins", "installed_plugins.json")).plugins ?? {};
  const markets = json(join(claude, "plugins", "known_marketplaces.json"));
  for (const [name, on] of Object.entries(user.enabledPlugins ?? {})) {
    let at = installed[name]?.[0]?.installPath ?? "";
    let meta = json(join(at, ".claude-plugin", "plugin.json"));
    if (!meta.description) {
      // A plugin read from a folder marketplace keeps no cache copy (#1364); its recorded installPath can point at a trashed one.
      const [plugin, market] = name.split("@");
      const loc = markets?.[market]?.installLocation;
      const live = typeof loc === "string" && loc ? join(loc, plugin) : "";
      const liveMeta = live ? json(join(live, ".claude-plugin", "plugin.json")) : {};
      if (liveMeta.description) { at = live; meta = liveMeta; }
    }
    const what = firstSentence(meta.description ?? "");
    items.push({ kind: "plugins", name, what: on ? what : `**off.** ${what}`, why: [], path: at });
  }

  const cj = json(join(r.home, ".claude.json"));
  for (const n of Object.keys(cj.mcpServers ?? {})) items.push({ kind: "mcp", name: n, what: "every project (`~/.claude.json`)", why: [], path: "" });
  for (const [proj, v] of Object.entries<any>(cj.projects ?? {}))
    if (proj === join(r.home, "navigator"))
      for (const n of Object.keys(v.mcpServers ?? {})) items.push({ kind: "mcp", name: n, what: "navigator only (`~/.claude.json`)", why: [], path: "" });
  for (const n of Object.keys(json(join(r.repo, ".mcp.json")).mcpServers ?? {})) items.push({ kind: "mcp", name: n, what: "navigator (`.mcp.json`)", why: [], path: "" });

  for (const n of new Set([".claude", ...list(r.home)])) {
    const d = join(r.home, n);
    if (!existsSync(join(d, ".git"))) continue;
    const cfg = read(join(d, ".git", "config"));
    const url = cfg.match(/url = (.+)/)?.[1]?.replace(/^https:\/\/github\.com\//, "") ?? "no remote";
    items.push({ kind: "repos", name: `~/${n}`, what: url, why: [], path: d });
  }
  return items;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The pattern a file mentions an item by: its whole name, not part of a longer
// one (`axi` inside `lavish-axi`). A script also counts when imported without
// its extension (`./backups`).
export function mentionPattern(it: Pick<Item, "kind" | "name">): RegExp {
  if (it.kind === "scripts" && /\.\w+$/.test(it.name)) {
    const stem = escape(basename(it.name).replace(/\.\w+$/, ""));
    // A quote counts only when it closes a path (`scripts/review/runs'`), not an apostrophe in prose ("the runs' lines", #1411).
    return new RegExp(`(?<![\\w-])${stem}\\.(ts|sh|ps1)\\b|/${stem}["']|\\./${stem}\\b`);
  }
  return new RegExp(`(?<![\\w-])${escape(it.kind === "scripts" ? basename(it.name) : it.name)}(?![\\w-])`);
}

// Which agent-facing files mention each item, so a line shows what uses it.
// The item's own file and folder don't count.
export function addUsers(items: Item[], corpus: { path: string; text: string }[]) {
  for (const it of items) {
    if (!["skills-global", "skills-project", "agents-global", "agents", "hook-files", "scripts"].includes(it.kind)) continue;
    const own = it.kind.startsWith("skills") ? dirname(it.path) + "/" : it.path;
    const re = mentionPattern(it);
    const users = corpus.filter((f) => f.path !== it.path && !f.path.startsWith(own) && !isTest(f.path) && re.test(f.text));
    // A skill nothing names still loads when its description matches (#380).
    const none = it.kind.startsWith("skills") ? "loads by its description" : "nothing found";
    it.usedBy = users.length === 0 ? none :`${users.length}: ${users.slice(0, SHOW_USERS).map((u) => u.path.replace(REPO + "/", "").replace(HOME, "~")).join(", ")}`;
  }
}

// Fills each item's runs: scripts, helpers and hook files counted in the saved chats over the last DAYS days; skills
// from `/skill-doctor` (D23), run from the repo so the navigator skills are listed. Stops loudly if its table changed.
// `null` for skillDoctor skips the skills: each reads "not counted" (the weekly report's --no-claude, #1366).
export function addRuns(items: Item[], r: Roots, skillDoctor: string | null, now = Date.now()) {
  const kinds: Record<string, RunTarget["kind"]> = { scripts: "script", helpers: "helper", "hook-files": "hook" };
  const targets: RunTarget[] = items.filter((i) => kinds[i.kind] && i.path).map((i) => ({ path: i.path, kind: kinds[i.kind] }));
  const counts = countRuns(join(r.home, ".claude", "projects"), sinceIso(now), targets);
  const skills = skillDoctor === null ? null : parseSkillDoctor(skillDoctor);
  for (const it of items) {
    if (kinds[it.kind] && it.path) it.runs = `${counts.get(it.path) ?? 0} in ${DAYS} d`;
    if (it.kind.startsWith("skills")) it.runs = skills ? skills.get(it.name) ?? "not in /skill-doctor" : "not counted";
  }
}

export function skillDoctorText(repo: string): string {
  const p = spawnSync("claude", ["-p", "/skill-doctor", "--max-budget-usd", "0.05"], { cwd: repo, encoding: "utf8", timeout: 120_000 });
  if (p.status !== 0 || !p.stdout) throw new Error(`claude -p /skill-doctor failed (exit ${p.status}): ${(p.stderr || "").slice(0, 200)}`);
  return p.stdout;
}

function corpus(r: Roots) {
  const claude = join(r.home, ".claude");
  const paths = [
    join(claude, "CLAUDE.md"), join(claude, "settings.json"), r.managed, join(r.repo, "CLAUDE.md"), join(r.repo, "AGENTS.md"),
    ...walk(join(claude, "rules"), () => true), ...walk(join(claude, "hooks"), (p) => !isTest(p)),
    ...list(join(claude, "skills")).filter((n) => n !== "synced").flatMap((n) => walk(join(claude, "skills", n), (p) => p.endsWith(".md"))),
    ...walk(join(r.repo, ".claude"), (p) => p.endsWith(".md") && !relative(r.repo, p).includes("worktrees/")),
    ...walk(join(r.repo, "docs"), (p) => p.endsWith(".md") && !p.includes("/slips/") && !p.includes("/research/") && !p.endsWith("vm-anatomy.md")),
    ...walk(join(r.repo, "scripts"), (p) => !isTest(p)),
  ];
  return paths.map((path) => ({ path, text: read(path) }));
}

// Kinds with a Runs column (#1365): a count from the saved chats, or /skill-doctor's for a skill. Never a verdict.
const WITH_RUNS = ["skills-global", "skills-project", "hook-files", "scripts", "helpers"];

export function renderTable(items: Item[], kind: string): string {
  const withUse = ["skills-global", "skills-project", "agents-global", "agents", "hook-files", "scripts"].includes(kind);
  const withRuns = WITH_RUNS.includes(kind);
  const head = `| Name | What | Why |${withUse ? " Used by |" : ""}${withRuns ? " Runs |" : ""}\n|---|---|---|${withUse ? "---|" : ""}${withRuns ? "---|" : ""}`;
  const rows = items.filter((i) => i.kind === kind).map((i) =>
    `| \`${i.name}\` | ${i.what || "—"} | ${i.why.join(" ") || "—"} |${withUse ? ` ${i.usedBy ?? "—"} |` : ""}${withRuns ? ` ${i.runs ?? "—"} |` : ""}`);
  return [head, ...rows].join("\n");
}

const open = (k: string) => `<!-- vm-anatomy:${k} -->`;
const close = (k: string) => `<!-- /vm-anatomy:${k} -->`;

// Replaces the body between one kind's markers; a doc without them is left as is.
export function replaceSection(doc: string, kind: string, body: string): string {
  const a = doc.indexOf(open(kind)), b = doc.indexOf(close(kind));
  if (a < 0 || b < a) return doc;
  return doc.slice(0, a + open(kind).length) + "\n" + body + "\n" + doc.slice(b);
}

// The names listed between one kind's markers (first cell, in backticks).
export function namesInSection(doc: string, kind: string): string[] {
  const a = doc.indexOf(open(kind)), b = doc.indexOf(close(kind));
  if (a < 0 || b < a) return [];
  return [...doc.slice(a, b).matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]);
}

export function driftLine(items: Item[], doc: string): string | null {
  const added: string[] = [], gone: string[] = [];
  for (const kind of Object.keys(KINDS)) {
    const disk = new Set(items.filter((i) => i.kind === kind).map((i) => i.name));
    const map = new Set(namesInSection(doc, kind));
    for (const n of disk) if (!map.has(n)) added.push(n);
    for (const n of map) if (!disk.has(n)) gone.push(n);
  }
  if (!added.length && !gone.length) return null;
  const part = (label: string, xs: string[]) => xs.length ? `${xs.length} ${label} (${xs.slice(0, 3).join(", ")}${xs.length > 3 ? ", …" : ""})` : "";
  return `Map: docs/vm-anatomy.md out of date, ${[part("new on disk", added), part("gone from disk", gone)].filter(Boolean).join("; ")} → Claude runs bun scripts/vm-anatomy.ts --write and updates the map's drawings, on the job seeker's yes`;
}

if (import.meta.main) {
  const roots: Roots = { home: HOME, repo: REPO, managed: "/etc/claude-code/managed-settings.json" };
  const items = scan(roots);
  const doc = read(MAP);
  if (process.argv.includes("--write")) {
    addUsers(items, corpus(roots));
    addRuns(items, roots, skillDoctorText(roots.repo));
    let out = doc;
    for (const kind of Object.keys(KINDS)) out = replaceSection(out, kind, renderTable(items, kind));
    writeFileSync(MAP, out);
    console.log(`${items.length} items written to ${relative(process.cwd(), MAP) || MAP}`);
  } else {
    const line = driftLine(items, doc);
    if (line) console.log(line);
  }
}
