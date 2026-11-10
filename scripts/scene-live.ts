// Live check for #891: a planted issue with a Scene, handed to a headless Claude (Sonnet, no tools) with the
// start-check text from the skill; its first reply must quote the Scene and must not ask the open question.
// Costs one short model call. Run: bun scripts/scene-live.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const PLANTED = `**Why**

> "the pane titles all say main·issue-848 so I cannot tell which chat is which"

**Scene** (2026-11-10 16:14 IST, #873's chat, pane %112)

- Doing: #873's live rerun; the job seeker had just filed three issues, each opened in a new pane.
- What bugged them: four of seven panes carried the same title, \`main·issue-848\`.
- Screen record: \`tmux list-panes -F '#{pane_title}'\` showed 4 of 7 panes titled \`main·issue-848\`.
- Pattern, not one instance: the same title showed on #827's tab earlier today.

**Done when**

- [ ] Each pane's border shows its own issue number
- [ ] Check: \`bun test\` passes
`;

// The facts a reply must quote, each as a phrase from the Scene.
export const MUST_QUOTE = ["main·issue-848", "4 of 7", "#873"];
export const OPEN_QUESTION = /walk me through|last time this got in your way/i;

export function verdict(reply: string): string[] {
  const bad = MUST_QUOTE.filter((q) => !reply.includes(q)).map((q) => `reply lacks "${q}"`);
  if (OPEN_QUESTION.test(reply)) bad.push("reply asks the open question");
  return bad;
}

if (import.meta.main) {
  const skill = readFileSync(join(import.meta.dir, "..", ".claude/skills/yaarjoy-navi-issue-start/SKILL.md"), "utf8");
  const para = skill.split("\n").find((l) => l.startsWith("**An issue with a Scene")) ?? "";
  const open = skill.split("\n").find((l) => l.includes("the first round is one **open question**")) ?? "";
  if (!para) { console.error("scene-live: the skill has no Scene paragraph"); process.exit(1); }
  const prompt = `You are a new chat started on "issue 9999" in navigator. Your start-check rules:\n\n${para}\n\n${open}\n\nThe issue body:\n\n${PLANTED}\n\nWrite your first reply to the job seeker now (the start check's opening), nothing else.`;
  const r = Bun.spawnSync(["bash", "-lc", 'claude -p --model claude-sonnet-5-5 --tools "" --no-session-persistence --disable-slash-commands'], { stdin: new TextEncoder().encode(prompt), stdout: "pipe", stderr: "pipe", cwd: "/tmp" });
  const reply = r.stdout.toString();
  console.log(reply);
  const bad = verdict(reply);
  console.log(bad.length ? `\nFAIL: ${bad.join("; ")}` : "\nPASS: the first reply quotes the Scene and asks no open question");
  process.exit(bad.length ? 2 : 0);
}
