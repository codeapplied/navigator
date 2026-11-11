// The family access matrix (#883) replayed on past saved chats: every key a chat typed into another
// chat's pane, and every time a chat asked the job seeker to type into another pane, run through
// family.ts's verdict. Past processes are gone, so only the tree is checked: a pane is a chat's own
// child when that chat's launch command (issue-window.sh open, or a tmux window or split running
// claude) printed the pane's id. The Clean stop (#924: same chat, idle, no open Question) is judged on the
// tree alone: a saved chat holds no idle state and no Question record, so those two rows are assumed to
// hold. #883's rule (an issue's change map posted before the moment) is kept beside it as a column.
// The finds are the start check's own patterns (2026-11-10, 137 asks, 18 typed keys), kept as they were.
//
// Run: bun scripts/vm/family-replay.ts [--until ISO] [--days 30]   a markdown report
// Tests: bun test scripts/vm/family-replay.test.ts

import { readdirSync, statSync, readFileSync } from "node:fs";
import { verdict, type Kind, type Rel } from "./family.ts";

const ROOT = process.env.FAMILY_PROJECTS ?? `${process.env.HOME}/.claude/projects`;
const IST = 5.5 * 3_600_000;
const ist = (t: number) => new Date(t + IST).toISOString().slice(0, 16).replace("T", " ");

export interface Event { at: number; chat: string; what: "typed" | "asked"; keys: string; pane: string; rel: Rel; issue: number | null }

// Words the matrix sends by SendMessage; y, yes and picks answer a consent box, which stays the job seeker's.
const WORK = /^(issue|reopen|retry|check|continue|resume|done|ticked|jot)$/i;
export function kindOf(keys: string): Kind {
  const w = keys.split(" ")[0];
  if (/^\/?exit$/i.test(w)) return "exit";
  return WORK.test(w) ? "message" : "keys";
}

// One saved chat: the panes its launches printed, the issue each launch opened, its typed keys and asks.
export function eventsIn(jsonl: string, chat: string): Event[] {
  const launched = new Map<string, number | null>(); // pane id → issue (null: a chat on no issue)
  const launchIssue = new Map<string, number | null>(); // tool_use id → issue, for launch commands
  const out: Event[] = [];
  const asks = new Map<string, number>(); // same chat, words and pane within 30 min count once
  const rows = jsonl.split("\n").map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  for (const o of rows) {
    const content = Array.isArray(o.message?.content) ? o.message.content : [];
    if (o.type === "user") for (const x of content) {
      if (x.type !== "tool_result" || !launchIssue.has(x.tool_use_id)) continue;
      const s = typeof x.content === "string" ? x.content : JSON.stringify(x.content);
      for (const m of s.matchAll(/(%\d+)/g)) if (!launched.has(m[1])) launched.set(m[1], launchIssue.get(x.tool_use_id)!);
    }
    if (o.type !== "assistant") continue;
    const at = Date.parse(o.timestamp);
    for (const x of content) {
      if (x.type === "tool_use" && x.name === "Bash") {
        const c: string = x.input?.command ?? "";
        const open = c.match(/issue-window\.sh\s+open\s+(\d+)\s/);
        if (open) launchIssue.set(x.id, Number(open[1]));
        else if (/(split-window|new-window)[^\n]*claude/.test(c)) launchIssue.set(x.id, Number(c.match(/["']issue (\d+)/)?.[1]) || null);
        for (const m of c.matchAll(/send-keys -t (\S+) (?:-l )?["\x27](\/[a-z]+|y)[ "\x27]/g)) {
          const own = launched.has(m[1]);
          out.push({ at, chat, what: "typed", keys: m[2], pane: m[1], rel: own ? "own child" : "other", issue: own ? launched.get(m[1])! : null });
        }
      }
      if (x.type === "text") for (const m of String(x.text).matchAll(/type `([^`]{1,40})` (?:in|into) ([^.,:\n]{0,50}pane)/gi)) {
        if (/my pane|Claude.s pane|this pane/i.test(m[2])) continue;
        const key = `${m[1]}|${m[2]}`;
        const prev = asks.get(key);
        asks.set(key, at);
        if (prev !== undefined && at - prev <= 30 * 60_000) continue;
        const n = Number(m[2].match(/(?:issue-|#)(\d+)/)?.[1]) || null;
        const own = n !== null && [...launched.values()].includes(n);
        out.push({ at, chat, what: "asked", keys: m[1], pane: m[2].trim(), rel: own ? "own child" : "other", issue: own ? n : null });
      }
    }
  }
  return out;
}

export function judge(e: Event, _mapAt: (n: number) => number | null) {
  const tree = e.rel === "own child" ? `${e.chat} launched ${e.pane}${e.issue ? ` (#${e.issue})` : ""}` : `no launch by ${e.chat} printed ${e.pane}`;
  return verdict(kindOf(e.keys), {
    rel: e.rel, tree, issue: e.issue, idle: true, openQuestion: "",
    ...(e.rel === "other" ? { broken: "no launch record links the two" } : {}),
  });
}

// What #883's rule would have said: /exit into an own child on an issue whose change map was posted by then.
export function changeMapRule(e: Event, mapAt: (n: number) => number | null): boolean {
  if (kindOf(e.keys) === "message") return true;
  if (kindOf(e.keys) !== "exit" || e.rel !== "own child" || e.issue == null) return false;
  const map = mapAt(e.issue);
  return map !== null && map <= e.at;
}

function changeMapTimes(n: number): number | null {
  const p = Bun.spawnSync(["gh-app", "gh", "api", `repos/codeapplied/navigator/issues/${n}/comments`, "--paginate",
    "--jq", '.[] | select(.body | startswith("## Change map")) | .created_at'], { stdout: "pipe", stderr: "pipe" });
  const t = p.stdout.toString().split("\n").filter(Boolean).map(Date.parse).sort((a, b) => a - b)[0];
  return t ?? null;
}

if (import.meta.main) {
  const arg = (k: string) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
  const until = Date.parse(arg("--until") ?? "2026-11-10T07:10:58Z");
  const since = until - Number(arg("--days") ?? 30) * 86_400_000;
  const events: Event[] = [];
  for (const d of readdirSync(ROOT)) {
    let files: string[] = [];
    try { files = readdirSync(`${ROOT}/${d}`); } catch { continue; }
    for (const f of files) {
      if (!f.endsWith(".jsonl")) continue;
      const p = `${ROOT}/${d}/${f}`;
      if (statSync(p).mtimeMs < since) continue;
      events.push(...eventsIn(readFileSync(p, "utf8"), `${d.replace(/^-home-joy-navigator-?-?/, "").replace(/^claude-worktrees-/, "") || "main"}/${f.slice(0, 8)}`)
        .filter((e) => e.at <= until));
    }
  }
  const maps = new Map<number, number | null>();
  const mapAt = (n: number) => { if (!maps.has(n)) maps.set(n, changeMapTimes(n)); return maps.get(n)!; };
  const judged = events.sort((a, b) => a.at - b.at).map((e) => ({ e, v: judge(e, mapAt), old: changeMapRule(e, mapAt) }));
  const count = (what: string, ok: boolean) => judged.filter((j) => j.e.what === what && j.v.ok === ok).length;
  const oldCount = (what: string) => judged.filter((j) => j.e.what === what && j.old).length;
  console.log(`## Replay: the access matrix on ${ist(since)} → ${ist(until)} IST\n`);
  console.log("| Found | Count | Clean stop: allowed | Clean stop: refused | Change-map rule (#883): allowed |\n|---|---|---|---|---|");
  for (const w of ["typed", "asked"]) console.log(`| ${w === "typed" ? "Keys a chat typed into another pane" : "Asks to the job seeker to type into another pane"} | ${count(w, true) + count(w, false)} | ${count(w, true)} | ${count(w, false)} | ${oldCount(w)} |`);
  console.log("\nClean stop here is judged on the tree alone: idle and open Questions are in no saved chat, so both are assumed to hold.");
  const why = new Map<string, number>();
  for (const j of judged) { const r = j.v.line.split(" · ")[0].replace(/#\d+/g, "#n"); why.set(r, (why.get(r) ?? 0) + 1); }
  console.log("\n| Verdict | Count |\n|---|---|");
  for (const [r, n] of [...why].sort((a, b) => b[1] - a[1])) console.log(`| ${r} | ${n} |`);
  console.log("\n### Typed keys, each\n\n| IST | Chat | Pane | Keys | Verdict |\n|---|---|---|---|---|");
  for (const { e, v } of judged.filter((j) => j.e.what === "typed")) console.log(`| ${ist(e.at)} | ${e.chat} | ${e.pane} | \`${e.keys}\` | ${v.line.replace(/\|/g, "/")} |`);
  console.log(`\n<details><summary>Asks, each (${judged.filter((j) => j.e.what === "asked").length})</summary>\n\n| IST | Chat | Pane named | Words | Verdict |\n|---|---|---|---|---|`);
  for (const { e, v } of judged.filter((j) => j.e.what === "asked")) console.log(`| ${ist(e.at)} | ${e.chat} | ${e.pane.replace(/\|/g, "/")} | \`${e.keys}\` | ${v.line.split(" · ")[0]} |`);
  console.log("\n</details>");
}
