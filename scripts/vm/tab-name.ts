// Work names (#583): the tmux tab (session), window and VS Code tab title follow the work, renamed live.
//   tab     <n>-<slug> after the line's top issue (VS Code shows "#<n> <slug>"), or main·<topic> for a
//           chat on no issue, the topic from its first ask; "rename tab to ..." pins a name (@pin)
//   window  chat
//   title   "⏳ " before the tab title while a chat in that tab waits on the job seeker
// Tabs are found by their @line option (the top issue's number), never by name (claude-pane-place.sh).
//
//   bun tab-name.ts sync            hook (UserPromptSubmit, Stop): rename this pane's tab and window
//   bun tab-name.ts start           SessionStart hook: sync, then print the chat's name as sessionTitle, unless
//                                   the chat was given one (--name, or /rename): a given name is never overwritten
//   bun tab-name.ts pin <name>      "rename tab to <name>": the name stays until unpinned
//   bun tab-name.ts unpin           names follow the work again
//   bun tab-name.ts slug <title>    the 2-word slug of an issue title (a new line tab is <n>-<slug>)
//   bun tab-name.ts title <session> tmux set-titles-string: the VS Code tab title
//
// Tests: bun test scripts/vm/tab-name.test.ts
import { readdirSync, readFileSync } from "node:fs";

const WAITING = process.env.CLAUDE_WAITING_DIR ?? `${process.env.HOME}/.cache/claude-waiting`;
const STOP = new Set(["the", "and", "for", "with", "this", "that", "can", "you", "please", "from", "into", "about", "what", "how", "why"]);

// The first words of an ask as a name: lowercase words of 3+ letters, stop words dropped.
export function topicOf(ask: string, words = 3): string {
  const w = (ask.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((x) => x.length >= 3 && !STOP.has(x));
  return w.slice(0, words).join("-");
}

// A typed ask, not a system notice (those start with "<").
const isAsk = (t: string) => t.trim() !== "" && !t.trimStart().startsWith("<");

// The first real ask in a saved chat (its transcript, one JSON per line); "" when none or unreadable.
export function firstAskOf(transcript: string): string {
  let text = "";
  try { text = readFileSync(transcript, "utf8"); } catch { return ""; }
  for (const line of text.split("\n")) {
    if (!line.includes('"type":"user"')) continue;
    try {
      const e = JSON.parse(line);
      const c = e.message?.content;
      if (e.type === "user" && !e.isMeta && typeof c === "string" && isAsk(c) && topicOf(c)) return c;
    } catch { /* skip a torn line */ }
  }
  return "";
}

export interface Work { issue: number | null; slug: string }

// The work a branch names: issue-<n>-<slug>; anything else is no issue.
export function workOf(branch: string): Work {
  const m = /^issue-([1-9][0-9]*)-([a-z0-9-]+)$/.exec(branch.trim());
  return m ? { issue: Number(m[1]), slug: m[2] } : { issue: null, slug: "" };
}

export interface Tab { name: string; line: number | null; pin: string; topic: string; stale?: boolean }

// Whether a tab still holds a build pane of line `line`: a pane started as "issue-window.sh run <n> ..."
// whose issue belongs to that line (#614, same test as issue-window.sh tab_holds_build). topOf walks an
// issue up to its top issue; null when GitHub can't answer, which counts as holding (never rename on a guess).
export function holdsBuild(startCommands: string[], line: number, topOf: (n: number) => number | null): boolean {
  for (const cmd of startCommands) {
    const m = /issue-window\.sh run ([1-9][0-9]*) /.exec(cmd);
    if (!m) continue;
    const n = Number(m[1]);
    if (n === line) return true;
    const top = topOf(n);
    if (top === null || top === line) return true;
  }
  return false;
}

// The tab's name for the work. null: leave it. A pin wins; a tab of a line of work whose top issue is
// not this one keeps its name (a sub-issue's chat joins its parent's tab).
export function tabName(tab: Tab, work: Work, stamp: string): string | null {
  if (tab.pin) return tab.pin;
  if (tab.stale) tab = { ...tab, line: null }; // its line has no build pane left in the tab (#658)
  if (work.issue !== null) {
    if (tab.line !== null && tab.line !== work.issue) return null;
    return `${work.issue}-${work.slug}`;
  }
  if (tab.line !== null) return null;
  return `main·${tab.topic || stamp}`;
}

// The VS Code tab title: the name, with a leading issue number as #<n> and a ⏳ while a chat waits.
export function titleOf(name: string, waiting: boolean): string {
  const m = /^([1-9][0-9]*)-(.+)$/.exec(name);
  return `${waiting ? "⏳ " : ""}${m ? `#${m[1]} ${m[2]}` : name}`;
}

// name when no other session holds it, else name-2, name-3 ...
export function freeName(name: string, taken: string[]): string {
  if (!taken.includes(name)) return name;
  for (let i = 2; ; i++) if (!taken.includes(`${name}-${i}`)) return `${name}-${i}`;
}

const tmux = (...a: string[]) => {
  const p = Bun.spawnSync(["tmux", ...a], { stdout: "pipe", stderr: "pipe" });
  return p.exitCode === 0 ? p.stdout.toString().replace(/\n$/, "") : "";
};

function waitingIn(session: string): boolean {
  let ids: string[] = [];
  try { ids = readdirSync(WAITING).filter((f) => /^\d+$/.test(f)).map((f) => `%${f}`); } catch { return false; }
  const here = new Set(tmux("list-panes", "-s", "-t", `=${session}`, "-F", "#{pane_id}").split("\n"));
  return ids.some((id) => here.has(id));
}

async function stdinJson(): Promise<{ prompt?: string; transcript_path?: string; source?: string }> {
  if (process.stdin.isTTY) return {};
  try { return JSON.parse(await Bun.stdin.text()); } catch { return {}; }
}

const opt = (sid: string, name: string) => tmux("show-options", "-v", "-t", sid, name);

// An issue's top issue by GitHub's sub-issue parent, as issue-window.sh top_of does; null when GitHub can't answer.
function topOf(n: number): number | null {
  let cur = n;
  for (let i = 0; i < 5; i++) {
    const p = Bun.spawnSync(["gh-app", "gh", "api", `repos/codeapplied/navigator/issues/${cur}/parent`, "--jq", ".number"], { stdout: "pipe", stderr: "pipe" });
    const up = Number(p.stdout.toString().trim());
    if (p.exitCode !== 0 || !(up > 0)) return i === 0 && p.exitCode !== 0 && !/404|Not Found/i.test(p.stderr.toString()) ? null : cur;
    if (up === cur) break;
    cur = up;
  }
  return cur;
}

// Rename this pane's tab and window to the work. Always exits 0: a hook never blocks a chat.
export async function sync(pane = process.env.TMUX_PANE ?? "", ask = "", transcript = "", cleared = false): Promise<string> {
  if (!pane) return "";
  const sid = tmux("display", "-p", "-t", pane, "#{session_id}");
  if (!sid) return "";
  if (cleared) tmux("set-option", "-u", "-t", sid, "@topic"); // a /clear starts a new chat: the next ask names the tab (#658)
  const sname = tmux("display", "-p", "-t", pane, "#{session_name}");
  const cwd = tmux("display", "-p", "-t", pane, "#{pane_current_path}");
  const branch = cwd ? Bun.spawnSync(["git", "-C", cwd, "branch", "--show-current"], { stdout: "pipe", stderr: "pipe" }).stdout.toString() : "";
  const work = workOf(branch);
  let topic = opt(sid, "@topic");
  if (!topic && work.issue === null) { // a system notice is no ask; a chat begun before the hooks is read from its saved chat
    topic = topicOf(isAsk(ask) ? ask : "") || topicOf(transcript ? firstAskOf(transcript) : "");
    if (topic) tmux("set-option", "-t", sid, "@topic", topic);
  }
  const line = Number(opt(sid, "@line"));
  const cmds = line > 0 ? tmux("list-panes", "-s", "-t", sid, "-F", "#{pane_start_command}").split("\n") : [];
  const stale = line > 0 && !holdsBuild(cmds, line, topOf);
  const tab: Tab = { name: sname, line: line > 0 ? line : null, pin: opt(sid, "@pin"), topic, stale };
  const stamp = sname.startsWith("main·") ? sname.slice(5) : new Date().toTimeString().slice(0, 8).replaceAll(":", "");
  const want = tabName(tab, work, stamp);
  // The tab belongs to the chat that asked (PR #1308, Q15, changing #583/#595 for a shared tab): only its
  // owner, the first chat to sync in it while still there, renames it, so an issue chat that split in
  // beside the desk leaves the desk's name alone.
  const here = tmux("list-panes", "-s", "-t", sid, "-F", "#{pane_id}").split("\n");
  if (!here.includes(opt(sid, "@owner"))) tmux("set-option", "-t", sid, "@owner", pane);
  const owner = opt(sid, "@owner") === pane;
  if (owner && want && want !== sname) {
    const others = tmux("list-sessions", "-F", "#{session_id} #{session_name}").split("\n")
      .map((l) => l.split(" ")).filter(([id]) => id !== sid).map(([, ...n]) => n.join(" "));
    tmux("rename-session", "-t", sid, freeName(want, others));
    if (stale) tmux("set-option", "-u", "-t", sid, "@line");
    if (work.issue !== null && (tab.line === null || stale)) tmux("set-option", "-t", sid, "@line", String(work.issue));
  }
  if (tmux("display", "-p", "-t", pane, "#{window_name}") !== "chat") tmux("rename-window", "-t", pane, "chat");
  tmux("refresh-client", "-S");
  return work.issue !== null ? `${work.issue}-${work.slug}` : (want ?? sname);
}

// A name the chat was given (the job seeker, 2026-12-25: "make sure "start-up hook overrides" never happens"): Claude
// started with --name / -n, or a name Claude Code records as the user's (`nameSource: "user"`, set by --name or
// /rename). The hook's own Claude is found by walking up from this process to the first `claude`.
export function givenName(from = process.ppid): boolean {
  const PROC = process.env.TAB_NAME_PROC ?? "/proc";
  const SESSIONS = process.env.TAB_NAME_SESSIONS ?? `${process.env.HOME}/.claude/sessions`;
  let pid = from;
  for (let i = 0; i < 12 && pid > 1; i++) {
    let comm = "", stat = "";
    try { comm = readFileSync(`${PROC}/${pid}/comm`, "utf8").trim(); stat = readFileSync(`${PROC}/${pid}/stat`, "utf8"); } catch { return false; }
    // Claude Code runs as `claude`, or under its version number when started from its versions folder (2.1.352).
    if (comm === "claude" || /^\d+\.\d+\.\d+$/.test(comm)) {
      let args: string[] = [];
      try { args = readFileSync(`${PROC}/${pid}/cmdline`, "utf8").split("\0"); } catch { /* none */ }
      if (args.some((a) => a === "--name" || a === "-n" || a.startsWith("--name="))) return true;
      try { return JSON.parse(readFileSync(`${SESSIONS}/${pid}.json`, "utf8")).nameSource === "user"; } catch { return false; }
    }
    pid = Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
  }
  return false;
}

if (import.meta.main) {
  const [cmd, arg] = process.argv.slice(2);
  if (cmd === "sync") {
    const hook = await stdinJson();
    await sync(undefined, hook.prompt ?? "", hook.transcript_path ?? "");
  } else if (cmd === "start") {
    const hook = await stdinJson();
    const title = await sync(undefined, "", "", hook.source === "clear");
    // A given name stays: the tab still follows the work, the chat's own title is never overwritten.
    if (title && !givenName()) console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", sessionTitle: title } }));
  } else if (cmd === "pin" && arg) {
    const sid = tmux("display", "-p", "-t", process.env.TMUX_PANE ?? "", "#{session_id}");
    if (!sid) { console.error("tab-name: not in a tmux pane"); process.exit(1); }
    tmux("set-option", "-t", sid, "@pin", arg);
    tmux("set-option", "-t", sid, "@topic", arg.replace(/^main·/, "")); // the hook never fills a topic over a manual one
    await sync();
  } else if (cmd === "unpin") {
    const sid = tmux("display", "-p", "-t", process.env.TMUX_PANE ?? "", "#{session_id}");
    if (sid) tmux("set-option", "-u", "-t", sid, "@pin");
    await sync();
  } else if (cmd === "slug") {
    process.stdout.write(topicOf(arg ?? "", 2)); // a line's tab slug from its top issue's title (#593)
  } else if (cmd === "title" && arg) {
    process.stdout.write(titleOf(arg, waitingIn(arg)));
  } else {
    console.error("usage: tab-name.ts sync | start | pin <name> | unpin | slug <title> | title <session>");
    process.exit(2);
  }
}
