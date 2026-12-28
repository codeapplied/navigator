// The review agents' Bash fence (#1382): a PreToolUse hook in each of the three agent files
// (.claude/agents/yaarjoy-navi-pr-*.md). A subagent's `tools:` line can't narrow Bash to one command, and auto mode
// overrides an agent's permissionMode (code.claude.com/docs/en/sub-agents, read 2026-12-28), so this hook is what
// keeps the agents to read.sh: it allows one shape, `scripts/review/read.sh <words>`, each word plain characters
// (no quote, $, ;, |, &, >, <, backtick, newline or space inside a word), and refuses everything else with exit 2.
// The agent file runs it as `bun <this> || exit 2`, so a hook that fails to start refuses too.
//
// Run by Claude Code with the tool call as JSON on stdin. Tests: bun test scripts/review

const WORD = /^[A-Za-z0-9_.\/,~^-]+$/;

export function verdict(command: string, projectDir?: string): string | null {
  const words = command.trim().split(/ +/);
  const [cmd, ...rest] = words;
  const ok = cmd === "scripts/review/read.sh" || (!!projectDir && cmd === `${projectDir.replace(/\/$/, "")}/scripts/review/read.sh`);
  if (!ok) return `only scripts/review/read.sh may run here (got: ${cmd?.slice(0, 60) ?? ""})`;
  if (/[\n\r\t]/.test(command)) return "one line only";
  const bad = rest.find((w) => !WORD.test(w));
  return bad ? `refused word: ${bad.slice(0, 60)} (plain words only, no shell characters)` : null;
}

if (import.meta.main) {
  let call: { tool_name?: string; tool_input?: { command?: unknown } };
  try { call = JSON.parse(await Bun.stdin.text()); } catch { console.error("review guard: unreadable tool call"); process.exit(2); }
  if (call.tool_name !== "Bash") process.exit(0);
  const command = call.tool_input?.command;
  const why = typeof command === "string" ? verdict(command, process.env.CLAUDE_PROJECT_DIR) : "no command";
  if (why) { console.error(`review guard (#1382): ${why}. Use scripts/review/read.sh <repo> <action> ...`); process.exit(2); }
}
