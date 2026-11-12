// Replays every issue claim of the last N days against the one source of order inside a family (#914): the
// parent's sub-issue order. An inversion is a claim of #X while a sibling earlier in that order was ready
// (open, every blocker closed, not In progress, no open sub-issues). It counts the claims as they were made,
// then again with each rule-made claim (the picker's, or Claude's own) replaced by next-issue.ts's pick.
// The job seeker's own picks (`issue <n>` typed) are counted, never replaced: no rule makes them.
//
// Run: bun scripts/vm/order-replay.ts [--days 14]
// Reads only: the saved chats (~/.claude/projects), GitHub's link history and today's sub-issue order.
// Limits: GitHub keeps no history of sub-issue order, so today's order stands for the whole window;
// Claimed is rebuilt from the chats' claims and releases, a claim ending with its chat's last line: `ship open <n>`
// (#938) and the board claims before it (`gh-project start|release <n>`, #168), kept for the window's older chats.
// Tests: bun test scripts/vm/order-replay.test.ts

import { readdirSync, readFileSync, statSync } from "node:fs";
import { pick, type Node } from "./next-issue.ts";

export type Chooser = "job seeker" | "picker" | "Claude";
export interface Claim { ts: string; issue: number; chooser: Chooser; family: Node[] | null; running: number[] }

// The ready siblings placed before x in family order.
export function earlier(family: Node[], running: number[], x: number): number[] {
  const byNo = new Map(family.map((n) => [n.number, n]));
  const ready = (n: Node) => n.open && n.number !== x && !running.includes(n.number)
    && n.blockedBy.every((b) => !b.open) && n.children.every((c) => !byNo.get(c)?.open);
  const at = family.findIndex((n) => n.number === x);
  return family.slice(0, at < 0 ? family.length : at).filter(ready).map((n) => n.number);
}

export function replay(claims: Claim[]) {
  const asMade: { claim: Claim; before: number[] }[] = [];
  const newRule: { claim: Claim; took: number; before: number[] }[] = [];
  for (const c of claims) {
    if (!c.family) continue;
    const before = earlier(c.family, c.running, c.issue);
    if (before.length) asMade.push({ claim: c, before });
    if (c.chooser === "job seeker") continue;
    const took = Number(pick(c.family, c.running, null).match(/^next: #(\d+)/)?.[1] ?? c.issue);
    const b = earlier(c.family, c.running, took);
    if (b.length) newRule.push({ claim: c, took, before: b });
  }
  return { asMade, newRule };
}

// ---- reading the record ----

const API = "repos/codeapplied/navigator/issues";
function gh(args: string[]): string {
  const p = Bun.spawnSync(["/home/joy/.local/bin/gh-app", "gh", ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-app gh ${args.slice(0, 2).join(" ")}: ${p.stderr.toString().trim()}`);
  return p.stdout.toString();
}

interface Raw { kind: "start" | "release"; ts: string; issue: number; ok: boolean; lastUser: string; lastPicker: string; chatEnd: string; ship?: boolean }

// Every claim and release the saved chats ran (`ship open <n>`, `gh-project start|release <n>`), with the user line and picker output before it.
export function readChats(root: string, since: string): Raw[] {
  const out: Raw[] = [];
  const text = (c: any) => typeof c === "string" ? c : Array.isArray(c) ? c.filter((b: any) => b.type === "text").map((b: any) => b.text).join("\n") : "";
  for (const d of readdirSync(root)) {
    let files: string[]; try { files = readdirSync(`${root}/${d}`); } catch { continue; }
    for (const f of files.filter((f) => f.endsWith(".jsonl"))) {
      const p = `${root}/${d}/${f}`;
      if (statSync(p).mtime.toISOString() < since) continue;
      const pending = new Map<string, Raw>();
      const mine: Raw[] = [];
      let lastUser = "", lastPicker = "", lastTs = "";
      for (const line of readFileSync(p, "utf8").split("\n")) {
        let j: any; try { j = JSON.parse(line); } catch { continue; }
        if (j.timestamp) lastTs = j.timestamp;
        const c = j.message?.content;
        if (j.type === "user" && !j.isMeta && !(Array.isArray(c) && c.some((b: any) => b.type === "tool_result"))) {
          const t = text(c).trim();
          if (t.includes("<cross-session-message")) lastUser = "[peer]";
          else if (t && !t.startsWith("<")) lastUser = t.slice(0, 200);
        }
        if (!Array.isArray(c)) continue;
        for (const b of c) {
          if (b.type === "tool_use" && b.name === "Bash") {
            const cmd = String(b.input?.command ?? "");
            const board = cmd.match(/gh-project\s+(start|release)\s+#?(\d+)/);
            const ship = cmd.match(/\bship\s+open\s+#?(\d+)\b/);
            if (board) pending.set(b.id, { kind: board[1] as Raw["kind"], ts: j.timestamp, issue: Number(board[2]), ok: false, lastUser, lastPicker, chatEnd: "" });
            else if (ship) pending.set(b.id, { kind: "start", ts: j.timestamp, issue: Number(ship[1]), ok: false, lastUser, lastPicker, chatEnd: "", ship: true });
          }
          if (b.type === "tool_result") {
            const txt = typeof b.content === "string" ? b.content : JSON.stringify(b.content);
            const pm = txt.match(/next: #\d+[^\n"]*/); if (pm) lastPicker = pm[0];
            const r = pending.get(b.tool_use_id);
            if (!r) continue;
            pending.delete(b.tool_use_id);
            r.ok = r.ship ? new RegExp(`ship: #${r.issue} claimed by draft PR #`).test(txt) && !/ship: FAILED/.test(txt)
              : new RegExp(`#${r.issue}: ${r.kind === "start" ? "In progress" : "Open"}`).test(txt) && !/Exit code [1-9]|already In progress|the cap is/.test(txt);
            if (r.ok && r.ts >= since) mine.push(r);
          }
        }
      }
      for (const r of mine) { r.chatEnd = lastTs; out.push(r); }
    }
  }
  return out.sort((a, b) => a.ts.localeCompare(b.ts));
}

export function chooserOf(r: Pick<Raw, "issue" | "lastUser" | "lastPicker">): Chooser {
  if (r.lastUser !== "[peer]" && new RegExp(`(^|\\D)${r.issue}(\\D|$)`).test(r.lastUser)) return "job seeker";
  return r.lastPicker.startsWith(`next: #${r.issue} `) ? "picker" : "Claude";
}

if (import.meta.main) {
  const a = process.argv.slice(2);
  const days = a.includes("--days") ? Number(a[a.indexOf("--days") + 1]) : 14;
  const now = new Date();
  const since = new Date(now.getTime() - days * 864e5).toISOString();
  const raws = readChats(`${process.env.HOME}/.claude/projects`, since);
  const issues = new Map((JSON.parse(gh(["issue", "list", "--state", "all", "--limit", "2000", "--json", "number,createdAt,closedAt"])) as any[]).map((i) => [i.number, i]));
  const want = [...issues.values()].filter((i) => !i.closedAt || i.closedAt >= since).map((i) => i.number);
  const frag = `timelineItems(first:100,itemTypes:[PARENT_ISSUE_ADDED_EVENT,PARENT_ISSUE_REMOVED_EVENT,BLOCKED_BY_ADDED_EVENT,BLOCKED_BY_REMOVED_EVENT]){nodes{__typename ... on ParentIssueAddedEvent{createdAt parent{number}} ... on ParentIssueRemovedEvent{createdAt parent{number}} ... on BlockedByAddedEvent{createdAt blockingIssue{number}} ... on BlockedByRemovedEvent{createdAt blockingIssue{number}}}}`;
  const L: Record<number, { t: string; at: string; n: number }[]> = {};
  for (let i = 0; i < want.length; i += 25) {
    const q = `{repository(owner:"codeapplied",name:"navigator"){${want.slice(i, i + 25).map((n) => `i${n}:issue(number:${n}){${frag}}`).join(" ")}}}`;
    const r = JSON.parse(gh(["api", "graphql", "-f", `query=${q}`])).data.repository;
    for (const [k, v] of Object.entries<any>(r)) L[Number(k.slice(1))] = v.timelineItems.nodes.map((e: any) => ({ t: e.__typename, at: e.createdAt, n: (e.parent ?? e.blockingIssue)?.number }));
  }
  const pageOrder = new Map<number, number[]>();
  const orderOf = (p: number) => pageOrder.get(p) ?? pageOrder.set(p, (JSON.parse(gh(["api", `${API}/${p}/sub_issues?per_page=100`])) as any[]).map((s) => s.number)).get(p)!;
  const isOpen = (n: number, t: string) => { const i = issues.get(n); return !!i && i.createdAt <= t && (!i.closedAt || i.closedAt > t); };
  const upTo = (n: number, t: string) => (L[n] ?? []).filter((e) => e.at <= t).sort((x, y) => x.at.localeCompare(y.at));
  const parentAt = (n: number, t: string) => { let p: number | null = null; for (const e of upTo(n, t)) if (e.t === "ParentIssueAddedEvent") p = e.n; else if (e.t === "ParentIssueRemovedEvent" && p === e.n) p = null; return p; };
  const blockersAt = (n: number, t: string) => { const s = new Set<number>(); for (const e of upTo(n, t)) if (e.t === "BlockedByAddedEvent") s.add(e.n); else if (e.t === "BlockedByRemovedEvent") s.delete(e.n); return [...s]; };
  const runningAt = (n: number, t: string) => { const last = raws.filter((r) => r.issue === n && r.ts < t).at(-1); return !!last && last.kind === "start" && last.chatEnd > t && isOpen(n, t); };
  // A claim's family, as next-issue.ts walks it: page order, each container's sub-issues right after it.
  const familyAt = (par: number, x: number, t: string): Node[] => {
    const late = new Date(Date.parse(t) + 15 * 6e4).toISOString(); // a sub-issue filed and claimed together
    const kids = (p: number) => {
      const k = Object.keys(L).map(Number).filter((n) => parentAt(n, late) === p && issues.get(n)!.createdAt <= late);
      const o = orderOf(p);
      return k.sort((m, n) => (o.indexOf(m) + 1 || 1e9) - (o.indexOf(n) + 1 || 1e9) || m - n);
    };
    const out: Node[] = [];
    const walk = (p: number, d: number) => {
      for (const n of kids(p)) {
        if (out.some((x) => x.number === n)) continue;
        const node: Node = { number: n, title: "", open: isOpen(n, t) || n === x, children: [], blockedBy: blockersAt(n, t).map((b) => ({ number: b, open: isOpen(b, t) })) };
        out.push(node);
        if (node.open && d < 4) { walk(n, d + 1); node.children = kids(n); }
      }
    };
    walk(par, 1);
    return out;
  };
  const seen = new Set<number>();
  const claims: Claim[] = [];
  for (const r of raws.filter((r) => r.kind === "start")) {
    if (seen.has(r.issue)) continue;
    seen.add(r.issue);
    const par = parentAt(r.issue, new Date(Date.parse(r.ts) + 15 * 6e4).toISOString());
    const family = par ? familyAt(par, r.issue, r.ts) : null;
    claims.push({ ts: r.ts, issue: r.issue, chooser: chooserOf(r), family, running: family ? family.map((n) => n.number).filter((n) => runningAt(n, r.ts)) : [] });
  }
  const { asMade, newRule } = replay(claims);
  const count = (xs: { claim: Claim }[], who: Chooser) => xs.filter((x) => x.claim.chooser === who).length;
  console.log(`claims since ${since.slice(0, 10)}: ${claims.length}, in a family: ${claims.filter((c) => c.family).length}`);
  for (const who of ["job seeker", "picker", "Claude"] as Chooser[])
    console.log(`  ${who}: ${claims.filter((c) => c.chooser === who).length} claims, ${count(asMade, who)} against the sub-issue order as made`);
  for (const x of asMade) console.log(`  as made: ${x.claim.ts.slice(0, 16)} #${x.claim.issue} (${x.claim.chooser}) while ${x.before.map((n) => `#${n}`).join(" ")} came first`);
  console.log(`new rule, rule-made claims: ${newRule.length} inversions`);
  for (const x of newRule) console.log(`  new rule: ${x.claim.ts.slice(0, 16)} took #${x.took} while ${x.before.map((n) => `#${n}`).join(" ")} came first`);
  process.exit(newRule.length ? 1 : 0);
}
