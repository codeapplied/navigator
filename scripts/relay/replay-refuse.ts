// The refuse rule over the real questions (#864): every question a build chat (a chat started in an
// issue-<n> worktree) asked the job seeker in the last 14 days, from the saved chats, sorted into a kind by
// waits.ts's topic and a fixed topic-to-kind table (no hand labels), then run through ask.ts's rule: the kind,
// and the password, payment and delete words. Only counts are printed; no chat text is kept. #861 reuses the
// same question set (questions()).
//
// Run: bun scripts/relay/replay-refuse.ts [--days N]

import { homedir } from "node:os";
import { join } from "node:path";
import { readChats } from "../chats.ts";
import { WINDOW_DAYS, scanChat, type Wait } from "../waits.ts";
import { KINDS, STOP_WORDS } from "./ask.ts";

const DAY = 86_400_000;
const PROJECTS = join(homedir(), ".claude", "projects");

// waits.ts's topics, each to the decision-rights kind it is ("other question" has none: a build names its kind).
export const TOPIC_KIND: Record<string, string | null> = {
  "start check": "start",
  "submit or send": "send",
  install: "install",
  secret: "secret",
  delete: "delete",
  "next issue or /exit": "step",
  "question round": "round",
  merge: "merge",
  "GitHub post or close": "housekeeping",
  save: "portfolio",
  "job seeker's own step": "step",
  "pick among options": "pick",
  "go-ahead on a change": "change",
  "other question": null,
};

export const isBuildChat = (cwd: string | null) => !!cwd && /\/worktrees\/issue-\d+-/.test(cwd);

// The questions build chats asked in the window, answered or not: permission prompts are no question.
export function questions(days = WINDOW_DAYS, now = Date.now()): Pick<Wait, "chat" | "topic" | "asked" | "at">[] {
  const since = now - days * DAY;
  const { index, text } = readChats(PROJECTS, since - DAY);
  return index.chats
    .filter((c) => !c.subagentOf && isBuildChat(c.cwd))
    .flatMap((c) => {
      const s = scanChat(text.get(c.chat)!, c.chat);
      return [...s.waits.filter((w) => w.kind !== "permission"), ...s.unanswered];
    })
    .filter((w) => w.at >= since);
}

export type Outcome = { verdict: "let through" | "stopped" | "no kind"; by: string };
export function judge(topic: string, asked: string): Outcome {
  const kind = TOPIC_KIND[topic];
  if (kind === undefined || kind === null) return { verdict: "no kind", by: topic };
  if (!KINDS[kind].ask) return { verdict: "stopped", by: `kind ${kind} (${KINDS[kind].right})` };
  const word = STOP_WORDS.find((w) => w.re.test(asked));
  return word ? { verdict: "stopped", by: `${word.what} words` } : { verdict: "let through", by: `kind ${kind}` };
}

if (import.meta.main) {
  const di = Bun.argv.indexOf("--days");
  const days = di >= 0 ? Number(Bun.argv[di + 1]) : WINDOW_DAYS;
  const qs = questions(days);
  const tally = new Map<string, number>();
  const totals = { "let through": 0, stopped: 0, "no kind": 0 };
  for (const q of qs) {
    const o = judge(q.topic, q.asked);
    totals[o.verdict]++;
    tally.set(`${o.verdict} · ${o.by}`, (tally.get(`${o.verdict} · ${o.by}`) ?? 0) + 1);
  }
  console.log(`${qs.length} questions build chats asked in ${days} days (${new Set(qs.map((q) => q.chat)).size} chats)`);
  console.log(`| Outcome | Count |\n|---|---|\n${Object.entries(totals).map(([k, v]) => `| ${k} | ${v} |`).join("\n")}`);
  console.log(`\n| Outcome · by | Count |\n|---|---|\n${[...tally].sort((a, b) => b[1] - a[1]).map(([k, v]) => `| ${k} | ${v} |`).join("\n")}`);
}
