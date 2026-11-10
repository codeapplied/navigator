// The Scene block of an issue (#891): the moment a chat filed it, so the new pane's start check reads it
// back instead of asking the job seeker to re-tell it. Layout: docs/agents/issue-tracker.md, Formatting code.
//
//   bun scripts/scene.ts check [--since YYYY-MM-DD]   issues filed since then with no Scene (default: rollout day)
//   bun scripts/scene.ts read <issue>                 the two-line read-back of that issue's Scene
// GitHub goes through gh-app (SCENE_GH overrides it).

export const ROLLOUT = "2026-11-11"; // first day after the rollout merge (#891)
// An issue not filed from a chat (a sub-issue cut from an agreed plan, a bulk filing) says so here, with the reason.
const EXEMPT = /<!--\s*no-scene:\s*\S[^>]*-->/;
const HEAD = /^\*\*Scene\*\*(?:\s*\(([^)]*)\))?\s*$/m;

export interface Scene { moment: string; rows: Record<string, string> }

export const hasScene = (body: string) => HEAD.test(body);

// The `- Label: text` bullets under the **Scene** line, up to the next blank line that is followed by a non-bullet.
export function sceneOf(body: string): Scene | null {
  const m = HEAD.exec(body);
  if (!m) return null;
  const rows: Record<string, string> = {};
  let last = "";
  for (const raw of body.slice(m.index + m[0].length).split("\n").slice(1)) {
    const l = raw.trimEnd();
    const b = l.match(/^[-*]\s+([^:]{1,40}):\s*(.*)$/);
    if (b) { last = b[1]!.trim(); rows[last] = b[2]!.trim(); continue; }
    if (/^\s+\S/.test(l) && last) { rows[last] += " " + l.trim(); continue; }
    if (l.trim() === "" && !Object.keys(rows).length) continue;
    break;
  }
  return { moment: m[1]?.trim() ?? "", rows };
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

// Two lines: the moment and what the chat was doing; then what bugged them and the screen record's first line.
export function readBack(body: string): string[] | null {
  const s = sceneOf(body);
  if (!s) return null;
  const find = (k: string) => Object.entries(s.rows).find(([name]) => name.toLowerCase().startsWith(k.toLowerCase()))?.[1];
  const doing = find("doing");
  const bugged = find("what bugged");
  const screen = find("screen record");
  const one = [s.moment, doing].filter(Boolean).join(": ");
  const two = [bugged && `bugged: ${bugged}`, screen && `on screen: ${screen}`].filter(Boolean).join(" · ");
  return [clip(one, 300), clip(two, 400)].filter((x) => x);
}

export interface Filed { number: number; title: string; body: string; createdAt: string }

// Issues created on or after `since` whose body has no Scene and no no-scene exemption.
export function missing(issues: Filed[], since = ROLLOUT): Filed[] {
  return issues
    .filter((i) => i.createdAt.slice(0, 10) >= since && !hasScene(i.body ?? "") && !EXEMPT.test(i.body ?? ""))
    .sort((a, b) => a.number - b.number);
}

export const line = (i: Filed) => `No Scene: #${i.number} ${i.title} (${i.createdAt.slice(0, 10)}) → add a **Scene** by yaarjoy-navi-issue-file, or <!-- no-scene: reason --> when no chat filed it`;

const gh = () => (process.env.SCENE_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
const run = (args: string[]) => {
  const r = Bun.spawnSync([...gh(), ...args], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) { console.error(`scene: gh failed: ${r.stderr.toString().trim()}`); process.exit(1); }
  return JSON.parse(r.stdout.toString());
};

if (import.meta.main) {
  const [cmd, a] = process.argv.slice(2);
  if (cmd === "check") {
    const i = process.argv.indexOf("--since");
    const since = i >= 0 ? process.argv[i + 1]! : ROLLOUT;
    const bad = missing(run(["issue", "list", "--state", "all", "--search", `created:>=${since}`, "--limit", "500", "--json", "number,title,body,createdAt"]), since);
    for (const x of bad) console.log(line(x));
    if (bad.length) process.exit(2);
  } else if (cmd === "read" && a) {
    const out = readBack(run(["issue", "view", a, "--json", "body"]).body);
    console.log(out ? out.join("\n") : "no Scene");
  } else {
    console.error("usage: bun scripts/scene.ts check [--since YYYY-MM-DD] | read <issue>");
    process.exit(1);
  }
}
