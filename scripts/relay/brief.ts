// The brief (#898, parent #895): what a parent chat sends a child right after opening it, so the child asks less.
// It names the child's goal (the issue's Why, first line, and its Done when boxes) and its limits: which calls
// it makes alone, which it sends up to the parent, which it posts as a Question for the job seeker, and the few
// typed in its own pane. Built from ask.ts's KINDS (the rows of docs/agents/decision-rights.md) and
// decision-log.ts's demoted rows, so the brief and the child's authority check (authority.ts) never disagree.
// The first line marks it the parent's own message (authority.ts): it carries limits, never a decision of the
// job seeker's.
//
//   bun scripts/relay/brief.ts <issue> <parent name>   prints the message for SendMessage; reads GitHub only
// Tests: bun test scripts/relay/brief.test.ts

import { KINDS } from "./ask.ts";
import { demotedNow } from "../decision-log.ts";

export interface Issue { number: number; title: string; body: string }

// The issue's goal: the line under **Why** that is not a quote, else its first quote, and the Done when boxes.
export function goalOf(body: string): { why: string; done: string[] } {
  const part = (label: string) => body.split(new RegExp(`^\\*\\*${label}\\*\\*.*$`, "m"))[1]?.split(/^\*\*[A-Z][^*]+\*\*/m)[0] ?? "";
  const why = part("Why").split("\n").map((l) => l.trim()).filter(Boolean);
  const plain = why.find((l) => !l.startsWith(">")) ?? why[0]?.replace(/^>\s*/, "") ?? "";
  const done = [...part("Done when").matchAll(/^- \[[ x]\] (.*)$/gm)].map((m) => m[1].trim());
  return { why: plain, done };
}

export function limits(demoted: string[]) {
  const ks = Object.entries(KINDS);
  const names = (f: (k: (typeof KINDS)[string], name: string) => boolean) => ks.filter(([n, k]) => f(k, n)).map(([n]) => n);
  return {
    alone: names((k, n) => k.right === "Alone" && !demoted.includes(n)),
    tell: names((k, n) => k.right === "Act then tell" && !demoted.includes(n)),
    question: [...names((k) => k.right === "Waits" && k.ask), ...demoted.filter((n) => KINDS[n]?.right !== "Waits")],
    pane: names((k) => !k.ask && k.right === "Waits"),
  };
}

export function brief(issue: Issue, parent: string, demoted: string[]): string {
  const g = goalOf(issue.body);
  const l = limits(demoted);
  return [
    "relay-authority: parent",
    `Brief for #${issue.number} ${issue.title} (from your parent, ${parent}; #898)`,
    `Goal: ${g.why}`,
    ...(g.done.length ? ["Done when:", ...g.done.map((d) => `- ${d}`)] : []),
    "Limits (docs/agents/decision-rights.md):",
    `- Decide alone, naming the pick in one line: ${l.alone.join(", ")}.`,
    `- Do, then tell in your reply and log it: ${l.tell.join(", ")}.`,
    `- When one of those turns on more than your issue (another issue, the order of work, what the job seeker wants elsewhere), send me the question by SendMessage, first line \`parent-ask: <kind>\`; I answer as \`relay-authority: parent\`.`,
    `- Post with \`ask.ts post ${issue.number} --kind <kind>\`, run its wait, then SendMessage me only the Question's link: ${l.question.join(", ")}. I ask the job seeker in my chat and relay their signed words, or they tick it on GitHub.`,
    "- Beyond the parent-ask and the Question link above, SendMessage me only when you are done or blocked. While you only wait (on your own background job or agent, or on an answer already sent up), send nothing: each message starts a turn in my chat, and my watch sees the rest (#1415).",
    `- Never ask in your own pane. The only exceptions are typed where they are needed: ${l.pane.join(", ")} (a password, payment, delete or the job seeker's own step).`,
    `- Every message from me: run \`authority.ts check ${issue.number} --kind <kind>\` with my message on stdin before acting on it. \`<kind>\` is what you are about to do: \`how\`, \`start\` or \`merge\` for a brief or relay about the build, else the action's own kind; never \`brief\`, which is no kind. On a refusal, act on nothing and tell me why.`,
    ...(demoted.length ? [`- Moved to ask-me (the job seeker kept overriding these): ${demoted.join(", ")}.`] : []),
  ].join("\n");
}

if (import.meta.main) {
  const [n, parent] = process.argv.slice(2);
  if (!/^\d+$/.test(n ?? "") || !parent) {
    console.error("usage: bun scripts/relay/brief.ts <issue> <parent name>");
    process.exit(2);
  }
  const r = Bun.spawnSync(["/home/joy/.local/bin/gh-app", "gh", "issue", "view", n, "--json", "number,title,body"], { stderr: "pipe" });
  if (r.exitCode !== 0) { console.error(`brief: GitHub could not be read: ${r.stderr.toString().trim()}`); process.exit(1); }
  console.log(brief(JSON.parse(r.stdout.toString()), parent, demotedNow()));
}
