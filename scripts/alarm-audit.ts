// Stop hook alarm audit (#776): classify each saved "N commit(s) on <branch> not pushed" alarm.
// Read-only over ~/.claude/projects/**/*.jsonl (the saved chats).
//   bun scripts/alarm-audit.ts [--since YYYY-MM-DD] [--list] [--root <dir>]
// FALSE:  the branch's last commit was already pushed before the alarm (a push after it succeeded),
//         or the first push after the alarm said "Everything up-to-date", or the reply only set the upstream.
// TRUE:   a commit came after the last successful push.
// UNSURE: neither.
// The slips review re-runs it; after #776 merged, a --since run past the merge date should hold no FALSE.
import { Glob } from "bun";

export type Kind = "commit" | "push" | "pushNoop" | "upstream" | "alarm";
export type Ev = { t: string; kind: Kind; branch?: string; n?: number; push?: string };
export type Verdict = "FALSE" | "TRUE" | "UNSURE";
export type Alarm = { file: string; t: string; branch: string; n: number; verdict: Verdict; why: string };

const pushRe = /(gh-app git push navigator origin|ship (open|land)|git push)/;

/** The commit, push, upstream and alarm events of one saved chat, in order. */
export function events(text: string): Ev[] {
  const cmds = new Map<string, string>();
  const evs: Ev[] = [];
  for (const line of text.split("\n")) {
    if (!line) continue;
    let r: any;
    try { r = JSON.parse(line); } catch { continue; }
    const c = r.message?.content;
    if (r.type === "user" && typeof c === "string") {
      for (const m of c.matchAll(/(\d+) commit\(s\) on (\S+) not pushed/g)) evs.push({ t: r.timestamp, kind: "alarm", n: +m[1], branch: m[2] });
      continue;
    }
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b.type === "tool_use" && b.name === "Bash") cmds.set(b.id, String(b.input?.command ?? ""));
      if (b.type === "tool_result" && cmds.has(b.tool_use_id)) {
        const cmd = cmds.get(b.tool_use_id)!;
        const out = typeof b.content === "string" ? b.content : JSON.stringify(b.content);
        const failed = b.is_error === true;
        if (/git commit\b/.test(cmd) && !failed) evs.push({ t: r.timestamp, kind: "commit" });
        if (pushRe.test(cmd) && !failed && !/fatal:|\[rejected\]|error: failed to push/.test(out) && /-> |Everything up-to-date/.test(out)) {
          evs.push({ t: r.timestamp, kind: /Everything up-to-date/.test(out) ? "pushNoop" : "push", push: cmd.slice(0, 140).replace(/\n/g, " ") + " => " + out.slice(-160).replace(/\n/g, " ") });
        }
        if (/--set-upstream-to/.test(cmd) && !failed && !pushRe.test(cmd)) evs.push({ t: r.timestamp, kind: "upstream" });
      }
    }
  }
  return evs;
}

/** One verdict per alarm in a chat's events. */
export function classify(file: string, evs: Ev[]): Alarm[] {
  const out: Alarm[] = [];
  evs.forEach((e, i) => {
    if (e.kind !== "alarm") return;
    const kinds = evs.slice(0, i).map((x) => x.kind);
    const lastCommit = kinds.lastIndexOf("commit");
    const lastPush = Math.max(kinds.lastIndexOf("push"), kinds.lastIndexOf("pushNoop"));
    const after = evs.slice(i + 1).filter((x) => x.kind !== "alarm");
    const next = after.find((x) => x.kind !== "commit");
    const commitFirst = after[0]?.kind === "commit";
    let verdict: Verdict = "UNSURE", why = "";
    if (lastPush > lastCommit && lastPush >= 0) { verdict = "FALSE"; why = "pushed after the last commit, before the alarm"; }
    else if (!commitFirst && next?.kind === "pushNoop") { verdict = "FALSE"; why = "next push: Everything up-to-date"; }
    else if (!commitFirst && next?.kind === "upstream") { verdict = "FALSE"; why = "reply only set the upstream"; }
    else if (lastCommit > lastPush) { verdict = "TRUE"; why = "a commit after the last push"; }
    out.push({ file, t: e.t, branch: e.branch!, n: e.n!, verdict, why });
  });
  return out;
}

export async function audit(root: string, since = ""): Promise<Alarm[]> {
  const all: Alarm[] = [];
  for await (const rel of new Glob("**/*.jsonl").scan(root)) {
    const text = await Bun.file(`${root}/${rel}`).text();
    if (!text.includes("not pushed")) continue;
    all.push(...classify(rel, events(text)));
  }
  return all.filter((a) => a.t >= since);
}

export function summary(rs: Alarm[]): string {
  const lines = [`alarms: ${rs.length} in ${new Set(rs.map((r) => r.file)).size} chats`];
  for (const k of ["FALSE", "TRUE", "UNSURE"] as Verdict[]) {
    const ks = rs.filter((r) => r.verdict === k);
    const whys = new Map<string, number>();
    for (const r of ks) whys.set(r.why, (whys.get(r.why) ?? 0) + 1);
    lines.push(`${k}: ${ks.length} ${[...whys].map(([w, n]) => `[${n}] ${w}`).join("; ")}`.trimEnd());
  }
  return lines.join("\n");
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const rs = await audit(opt("--root") ?? `${process.env.HOME}/.claude/projects`, opt("--since") ?? "");
  console.log(summary(rs));
  if (args.includes("--list")) for (const r of rs) console.log(r.verdict, r.t, r.branch, r.n, r.why, r.file);
}
