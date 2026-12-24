// Who opened which chat pane, from the saved chats and tmux's own launch records (#873).
// Free: no Claude usage. Only records count, nothing a chat wrote about itself:
//   saved chats  a Bash command in the opener's file: `issue-window.sh open <n> <slug>` (a build
//                pane) or `claude --name <name> "issue <n>"` (a chat pane); the child is the chat
//                whose first line typed into it is `issue <n>`, starting within 10 min after (the tab
//                hook renames a `main-<n>` chat at once, so its name can't link it), else by name
//                (chats.ts, startedBy)
//   tmux         a live pane's start command: NAVI_PARENT=<pane> (issue-window.sh open, #873) or
//                CLAUDE_FROM=<pane> (a chat pane, #615)
// A build chat is one whose folder is an issue-<n>-* worktree. Since #873 only the parent opens
// the next pane: an open by a build chat of any other issue is a sibling open, marked here and
// flagged by --lint.
//
// Run: bun scripts/pane-tree.ts [--days N]           the graph as Mermaid, then one row per open
//      bun scripts/pane-tree.ts --lint [--since ISO]  build chats that opened a pane since then; exit 1 if any
//      bun scripts/pane-tree.ts --tmux                live panes and the pane that opened each
//      bun scripts/pane-tree.ts --replay [--days N]   each sibling open against the next-pick rule
//                                                     (scripts/vm/next-issue.ts) and what was built next
// --lint also lists every live Claude pane with no recorded opener, or whose opener sits in another tab
// (#920: a build opens beside its opener); a pane opened by a background chat (no pane) is named by its
// launch record (NAVI_LAUNCH, ~/.cache/claude-family) and is not listed.
// Tests: bun test scripts/pane-tree.test.ts

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readChats, typedIn, type ChatInfo, type ChatText } from "./chats.ts";
import { PROJECTS } from "./slips.ts";
import { pick, type Node } from "./vm/next-issue.ts";

const DAY = 86_400_000;
const IST = 5.5 * 3_600_000;
export const WINDOW_DAYS = 14;
const LINK_MS = 10 * 60_000;

export interface Open { at: number; issue: number; kind: "build" | "chat"; name: string }

// A read-only look at a launch command starts nothing (as chats.ts).
// A test run names opens in its fixtures and starts none (#920: "build #920 opened a chat pane for #6").
const READS = /^\s*(grep|ugrep|rg|cat|head|tail|echo|printf|less|sed|awk|bun -e|git\b)|\bbun test\b/;
export function opensIn(command: string, at: number): Open[] {
  if (READS.test(command)) return [];
  const out: Open[] = [];
  for (const m of command.matchAll(/issue-window\.sh\s+open\s+(\d+)\s+([\w.-]+)/g))
    out.push({ at, issue: Number(m[1]), kind: "build", name: `${m[1]}-${m[2]}` });
  // The prompt may run on past "issue <n>" ("issue 891. Its body has…"); family-launch.sh may stand before claude.
  for (const m of command.matchAll(/claude\s+--name\s+\\?["']?([^\s"'\\]+)\\?["']?\s+\\*["']issue (\d+)\b/g))
    out.push({ at, issue: Number(m[2]), kind: "chat", name: m[1] });
  return out;
}

export const buildIssue = (cwd: string | null): number | null => {
  const m = cwd?.match(/\/worktrees\/issue-(\d+)-/);
  return m ? Number(m[1]) : null;
};

export interface Edge {
  at: number;
  parent: string; parentName: string; parentBuild: number | null;
  open: Open;
  child: string | null; childName: string | null;
  sibling: boolean; // a build chat opened a pane for another issue
}

export function edges(chats: ChatInfo[], text: ChatText): Edge[] {
  const firstTyped = new Map<string, string>();
  for (const c of chats) {
    if (c.subagentOf) continue;
    const t = typedIn(text.get(c.chat) ?? "")[0];
    if (t) firstTyped.set(c.chat, t.text.trim());
  }
  const out: Edge[] = [];
  const taken = new Set<string>();
  for (const p of chats) {
    if (p.subagentOf) continue;
    const pb = buildIssue(p.cwd);
    const seen = new Set<string>();
    for (const line of (text.get(p.chat) ?? "").split("\n")) {
      if (!line.includes('"tool_use"') || !line.includes("Bash")) continue;
      let j: any;
      try { j = JSON.parse(line); } catch { continue; }
      if (j.type !== "assistant") continue;
      const at = Date.parse(j.timestamp);
      for (const part of j.message?.content ?? []) {
        if (part?.type !== "tool_use" || part.name !== "Bash" || typeof part.input?.command !== "string") continue;
        for (const o of opensIn(part.input.command, at)) {
          const key = `${o.kind}:${o.issue}:${Math.floor(o.at / 60_000)}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const cands = chats.filter((c) => !c.subagentOf && c.chat !== p.chat && !taken.has(c.chat)
            && c.first >= o.at - 60_000 && c.first <= o.at + LINK_MS
            && (new RegExp(`^issue ${o.issue}\\b`).test(firstTyped.get(c.chat) ?? "") || c.names.includes(o.name)));
          cands.sort((a, b) => a.first - b.first);
          const child = cands[0] ?? null;
          if (child) taken.add(child.chat);
          out.push({
            at: o.at, parent: p.chat, parentName: p.names[0] ?? p.chat.slice(0, 8), parentBuild: pb, open: o,
            child: child?.chat ?? null, childName: child?.names[0] ?? null,
            sibling: pb !== null && o.issue !== pb,
          });
        }
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}

export const ist = (t: number) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ");

export function mermaid(es: Edge[]): string {
  const id = (s: string) => "c" + s.replace(/[^A-Za-z0-9]/g, "").slice(0, 8);
  const label = (name: string, build: number | null) => `${build ? `build #${build}` : "main"}<br/>${name.replace(/"/g, "'")}`;
  const lines = ["flowchart LR"];
  const nodes = new Map<string, string>();
  for (const e of es) {
    nodes.set(id(e.parent), label(e.parentName, e.parentBuild));
    const cid = e.child ? id(e.child) : `x${e.open.issue}_${e.at}`;
    if (!nodes.has(cid)) nodes.set(cid, e.child ? label(e.childName ?? "?", e.open.kind === "build" ? e.open.issue : null) : `${e.open.kind} #${e.open.issue}<br/>(no saved chat)`);
    lines.push(`  ${id(e.parent)} ${e.sibling ? "==>|⚠ sibling #" + e.open.issue + "|" : "-->|#" + e.open.issue + "|"} ${cid}`);
  }
  for (const [k, v] of nodes) lines.splice(1, 0, `  ${k}["${v}"]`);
  return lines.join("\n");
}

// Two opens by a build are allowed (#873), read from GitHub, never from the chat's own words:
//   test   the opened issue is a test of the build's own issue (`<!-- relay-test-of=<n> -->` or
//          `<!-- test-of=<n> -->` in its body, or a title starting "Live run for #<n>"), a test
//          chat the build needs (#870 → #876, #898 → #910); a mention in passing is no marker
//   filed  the opened issue was filed less than 30 min before the open and names the opener's issue
//          ("in #<n>'s chat"): the job seeker asked this chat to file it and open it (#883, #887)
export interface Filed { number: number; title: string; createdAt: number; body: string }
export function allowed(e: Edge, issue: Filed | undefined): "test" | "filed" | null {
  if (!issue || e.parentBuild === null) return null;
  const b = e.parentBuild;
  if (new RegExp(`<!--\\s*(relay-)?test-of=${b}\\s*-->`).test(issue.body) || new RegExp(`^Live run for #${b}\\b`).test(issue.title)) return "test";
  if (e.at - issue.createdAt >= 0 && e.at - issue.createdAt < 30 * 60_000 && new RegExp(`#${b}'s chat`).test(issue.body)) return "filed";
  return null;
}
export function lint(es: Edge[], since: number, issues: Map<number, Filed> = new Map()): Edge[] {
  return es.filter((e) => e.sibling && e.at >= since && !allowed(e, issues.get(e.open.issue)));
}

// --- tmux's launch records ---------------------------------------------------
// bg: the background chat that opened a pane that has no opener pane (NAVI_PARENT=none), by its launch
// record's name (else its session id's first 8), null when there is none or the record is lost (#920).
export interface PaneRec { pane: string; parent: string | null; via: "NAVI_PARENT" | "CLAUDE_FROM" | null; what: string; bg: string | null }
export type BgName = (launchId: string) => string | null;
// A job chat (job-window.sh run, #1270) is named by its tab, which the start command does not hold: "job".
const whatOf = (cmd: string) => (/job-window\.sh run /.test(cmd) ? "job" : null) ?? cmd.match(/issue-window\.sh run (\d+ \S+?)(?: \w+)?'/)?.[1]?.replace(" ", "-") ?? cmd.match(/--name (\S+)/)?.[1] ?? cmd.slice(0, 40);
export function paneRecs(listing: string, bgName: BgName = () => null): PaneRec[] {
  return listing.split("\n").filter(Boolean).map((l) => {
    const [pane, ...rest] = l.split(" ");
    const cmd = rest.join(" ");
    const np = cmd.match(/NAVI_PARENT=(%\d+)/)?.[1];
    const cf = cmd.match(/CLAUDE_FROM=(%\d+)/)?.[1];
    const launch = cmd.match(/NAVI_LAUNCH=([a-z0-9]+)/)?.[1];
    return { pane, parent: np ?? cf ?? null, via: np ? "NAVI_PARENT" : cf ? "CLAUDE_FROM" : null, what: whatOf(cmd), bg: !np && !cf && launch ? bgName(launch) : null };
  });
}

// Live Claude panes a chat opened that don't sit where the rule puts them (#920): no opener on record, or
// the opener in another tab (tmux session). listing: "<pane> <session id> <start command>" per line.
export interface PaneProblem { pane: string; what: string; problem: string }
// recorded: whether the launch record's parent is a chat with a session record, not the daemon above it.
export function paneProblems(listing: string, bgName: BgName = () => null, recorded: (launchId: string) => boolean = () => true): PaneProblem[] {
  const rows = listing.split("\n").filter(Boolean).map((l) => {
    const [pane, session, ...rest] = l.split(" ");
    return { pane, session, cmd: rest.join(" ") };
  });
  const tabOf = new Map(rows.map((r) => [r.pane, r.session]));
  const out: PaneProblem[] = [];
  for (const r of rows) {
    if (!r.cmd.includes("CLAUDE_PANE=1")) continue;
    const opener = r.cmd.match(/(?:NAVI_PARENT|CLAUDE_FROM)=(%\d+)/)?.[1];
    const launch = r.cmd.match(/NAVI_LAUNCH=([a-z0-9]+)/)?.[1];
    const what = whatOf(r.cmd);
    if (opener) {
      // An opener that has closed is a chat ended mid-build, not a placement fault. A job chat splits in
      // beside its desk (#1270 D7); one from a desk with no pane, or opened before D7, sits in a tab of its own.
      const tab = tabOf.get(opener);
      if (tab && tab !== r.session && !/job-window\.sh run /.test(r.cmd)) out.push({ pane: r.pane, what, problem: `its opener ${opener} is in another tab` });
    } else if (launch) {
      if (!bgName(launch)) out.push({ pane: r.pane, what, problem: `its launch record ${launch} is missing` });
      else if (!recorded(launch)) out.push({ pane: r.pane, what, problem: `its launch record ${launch} names a process with no session record` });
    } else if (/issue-window\.sh run |CLAUDE_PANE=1 .*claude /.test(r.cmd)) {
      out.push({ pane: r.pane, what, problem: "no opener recorded" });
    }
  }
  return out;
}

// --- the replay ----------------------------------------------------------------
// The family as it stood at time t, rebuilt from GitHub's created_at and closed_at times (an issue
// filed later is left out); In progress at t is not on record, so it is left out. Sub-issue links
// are today's: GitHub keeps no history of them.
export interface Hist { number: number; title: string; createdAt: number; closedAt: number | null; blockedBy: { number: number; closedAt: number | null }[]; children: number[] }
export function familyAt(h: Hist[], t: number): Node[] {
  const openAt = (c: number | null) => c === null || c > t;
  return h.filter((x) => x.createdAt <= t).map((x) => ({
    number: x.number, title: x.title, open: openAt(x.closedAt), children: x.children,
    blockedBy: x.blockedBy.map((b) => ({ number: b.number, open: openAt(b.closedAt) })),
  }));
}

// The background chat a launch record names as an opener with no pane (#920).
const FAMILY_DIR = process.env.FAMILY_DIR ?? join(process.env.HOME ?? "/home/joy", ".cache/claude-family");
export const bgNameFromDisk: BgName = (id) => {
  try {
    const p = JSON.parse(readFileSync(join(FAMILY_DIR, `${id}.json`), "utf8")).parent;
    return p ? (p.name || (p.session ? String(p.session).slice(0, 8) : `claude ${p.pid}`)) : null;
  } catch { return null; }
};

// A background parent counts as recorded when `family.ts launch` found its session record (the `session` field).
export const parentRecordedOnDisk = (id: string): boolean => {
  try { return !!JSON.parse(readFileSync(join(FAMILY_DIR, `${id}.json`), "utf8")).parent?.session; } catch { return false; }
};

function gh(path: string): any {
  const p = Bun.spawnSync(["gh-app", "gh", "api", path], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) return null;
  return JSON.parse(p.stdout.toString());
}
const API = "repos/codeapplied/navigator/issues";
// The body as filed: GitHub keeps every version (userContentEdits, newest first), the oldest being the
// original (its editedAt is the issue's creation time, checked on #883); empty when never edited.
function firstBody(n: number): string {
  const q = `query { repository(owner:"codeapplied", name:"navigator") { issue(number:${n}) { userContentEdits(last:1) { nodes { diff } } } } }`;
  const p = Bun.spawnSync(["gh-app", "gh", "api", "graphql", "-f", `query=${q}`, "--jq", ".data.repository.issue.userContentEdits.nodes[0].diff // \"\""], { stdout: "pipe", stderr: "pipe" });
  return p.exitCode === 0 ? p.stdout.toString().trim() : "";
}
const ts = (s: string | null) => (s ? Date.parse(s) : null);
function history(parent: number): Hist[] {
  const out: Hist[] = [];
  const walk = (n: number, depth: number) => {
    for (const s of gh(`${API}/${n}/sub_issues?per_page=100`) ?? []) {
      if (out.some((x) => x.number === s.number)) continue;
      const bb = (gh(`${API}/${s.number}/dependencies/blocked_by?per_page=100`) ?? []).map((b: any) => ({ number: b.number, closedAt: ts(b.closed_at) }));
      const h: Hist = { number: s.number, title: s.title, createdAt: Date.parse(s.created_at), closedAt: ts(s.closed_at), blockedBy: bb, children: [] };
      out.push(h);
      if (depth < 4 && (s.sub_issues_summary?.total ?? 0) > 0) {
        const before = out.length;
        walk(s.number, depth + 1);
        h.children = out.slice(before).map((x) => x.number);
      }
    }
  };
  walk(parent, 1);
  return out;
}

if (import.meta.main) {
  const a = process.argv.slice(2);
  const days = a.includes("--days") ? Number(a[a.indexOf("--days") + 1]) : WINDOW_DAYS;
  if (a.includes("--tmux")) {
    const p = Bun.spawnSync(["tmux", "list-panes", "-a", "-F", "#{pane_id} #{pane_start_command}"], { stdout: "pipe" });
    const recs = paneRecs(p.stdout.toString(), bgNameFromDisk);
    const byPane = new Map(recs.map((r) => [r.pane, r]));
    console.log("| Pane | Runs | Opened by | Record |\n|---|---|---|---|");
    for (const r of recs) console.log(`| ${r.pane} | ${r.what} | ${r.parent ? `${r.parent} (${byPane.get(r.parent)?.what ?? "gone"})` : r.bg ? `background chat ${r.bg} (no pane)` : "the job seeker"} | ${r.via ?? (r.bg ? "NAVI_LAUNCH" : "none")} |`);
    process.exit(0);
  }
  const sinceArg = a.includes("--since") ? Date.parse(a[a.indexOf("--since") + 1]) : null;
  const from = sinceArg ?? Date.now() - days * DAY;
  const { index, text } = readChats(PROJECTS, from - 3 * DAY);
  const es = edges(index.chats, text).filter((e) => e.at >= from);
  if (a.includes("--lint")) {
    const issues = new Map<number, Filed>();
    for (const e of es.filter((x) => x.sibling)) {
      const i = gh(`${API}/${e.open.issue}`);
      // A start check rewrites the body (#457); the filing words live in its first version, GitHub's oldest edit.
      const first = firstBody(e.open.issue);
      if (i) issues.set(e.open.issue, { number: i.number, title: i.title ?? "", createdAt: Date.parse(i.created_at), body: first || (i.body ?? "") });
    }
    for (const e of es.filter((x) => x.sibling)) {
      const k = allowed(e, issues.get(e.open.issue));
      if (k) console.log(`${ist(e.at)} IST  allowed (${k}): build #${e.parentBuild} opened #${e.open.issue}`);
    }
    const bad = lint(es, from, issues);
    const live = paneProblems(Bun.spawnSync(["tmux", "list-panes", "-a", "-F", "#{pane_id} #{session_id} #{pane_start_command}"], { stdout: "pipe" }).stdout.toString(), bgNameFromDisk, parentRecordedOnDisk);
    for (const e of bad) console.log(`${ist(e.at)} IST  build #${e.parentBuild} (${e.parentName}) opened a ${e.open.kind} pane for #${e.open.issue}`);
    for (const x of live) console.log(`live pane ${x.pane} (${x.what}): ${x.problem}`);
    if (!bad.length && !live.length) { console.log(`ok: no build chat opened a pane since ${ist(from)} IST (${es.length} opens read), every live Claude pane has its opener in its tab`); process.exit(0); }
    process.exit(1);
  }
  if (a.includes("--replay")) {
    const sib = es.filter((e) => e.sibling && e.open.kind === "chat");
    const fams = new Map<number, Hist[]>();
    console.log("| When (IST) | Done | Build opened | Rule picks (parent's family) | Built next in the family |\n|---|---|---|---|---|");
    for (const e of sib) {
      const b = e.parentBuild!;
      const parent = gh(`${API}/${b}/parent`)?.number as number | undefined;
      let rule = "none: no parent issue (the rule opens nothing outside a family)";
      if (parent) {
        if (!fams.has(parent)) fams.set(parent, history(parent));
        rule = `#${parent}: ` + pick(familyAt(fams.get(parent)!, e.at), [], b).replace(/ · .*/, "");
      }
      // Built next: the next build opened from the same family, so parallel lines don't count against the rule.
      const fam = parent ? fams.get(parent)!.map((h) => h.number) : [];
      const next = es.find((x) => x.at > e.at && x.open.kind === "build" && x.open.issue !== b && fam.includes(x.open.issue));
      console.log(`| ${ist(e.at)} | #${b} | #${e.open.issue} | ${rule} | ${next ? `#${next.open.issue} (${ist(next.at)})` : "—"} |`);
    }
    process.exit(0);
  }
  console.log("```mermaid\n" + mermaid(es) + "\n```\n");
  console.log("| When (IST) | Opener | Opened | Child chat | Sibling |\n|---|---|---|---|---|");
  for (const e of es)
    console.log(`| ${ist(e.at)} | ${e.parentBuild ? `build #${e.parentBuild}` : "main"} ${e.parentName} | ${e.open.kind} #${e.open.issue} | ${e.childName ?? "not found"} | ${e.sibling ? "⚠ yes" : ""} |`);
  const s = es.filter((e) => e.sibling).length;
  console.log(`\n${es.length} opens, ${s} by a build chat for another issue, ${es.filter((e) => !e.child).length} with no saved child chat found`);
}
