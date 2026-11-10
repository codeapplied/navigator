// Replay over the saved chats (#891): for each issue whose pane a chat opened, the new chat's first
// question, set beside the issue body as it was filed, and whether that question asked for something
// the body already said. The rule is fixed and printed with every row, so each verdict can be checked
// by eye; no model judges it.
//
//   re-asked   the question shares >= MIN_WORDS content words with one sentence of the filed body AND
//              those words are >= SHARE of the question's content words; or
//   story      it asks the job seeker to tell the story ("walk me through", "describe the last time",
//              "what bothers/bugs you") while the filed body already quotes their words (a `>` line).
//
//   bun scripts/scene-replay.ts [--since YYYY-MM-DD] [--split YYYY-MM-DD]
// Counts before and after --split (the rollout day) are printed last. GitHub goes through gh-app.

import { PROJECTS } from "./slips.ts";
import { readChats, textOf, typedIn } from "./chats.ts";

export const MIN_WORDS = 4;
export const SHARE = 0.5;
const STOP = new Set("the a an and or of to in on for with is are was were be been it this that these those you your i my me we our what which who when why how do does did can could should would will not no yes if then than so as at by from into about after before but also just any one all".split(" "));

export const words = (s: string): string[] =>
  s.toLowerCase().replace(/`[^`]*`/g, " ").split(/[^\p{L}\p{N}#]+/u).filter((w) => w.length > 2 && !STOP.has(w));

export const sentences = (body: string): string[] =>
  body.replace(/```[\s\S]*?```/g, " ").split(/(?<=[.!?])\s+|\n+/).map((s) => s.replace(/^[>\-*#\s\[\]x]+/, "").trim()).filter((s) => s.length > 15);

export const STORY = /walk me through|describe the (last )?(time|moment)|tell me (about )?the (last )?time|what (is )?(bother|bug)s? you|when did (it|this) (hurt|bother)/i;

export interface Verdict { kind: "re-asked" | "story" | "open"; matched: string; shared: string[] }

// The first question of a chat against the filed body.
export function judge(question: string, filedBody: string): Verdict {
  const q = [...new Set(words(question))];
  let best = { s: "", shared: [] as string[] };
  for (const s of sentences(filedBody)) {
    const w = new Set(words(s));
    const shared = q.filter((x) => w.has(x));
    if (shared.length > best.shared.length) best = { s, shared };
  }
  if (best.shared.length >= MIN_WORDS && best.shared.length / Math.max(q.length, 1) >= SHARE)
    return { kind: "re-asked", matched: best.s, shared: best.shared };
  if (STORY.test(question) && /^\s*>\s*\S/m.test(filedBody)) {
    const quote = filedBody.split("\n").find((l) => /^\s*>\s*\S/.test(l)) ?? "";
    return { kind: "story", matched: quote.replace(/^\s*>\s*/, ""), shared: [] };
  }
  return { kind: "open", matched: best.s, shared: best.shared };
}

// The first assistant text that holds a question mark, outside code.
export function firstQuestion(jsonl: string): { at: number; text: string } | null {
  for (const line of jsonl.split("\n")) {
    if (!line.includes('"assistant"')) continue;
    let j: any;
    try { j = JSON.parse(line); } catch { continue; }
    if (j.type !== "assistant" || j.isSidechain) continue;
    const t = textOf(j.message?.content).replace(/```[\s\S]*?```/g, "").replace(/`[^`]*`/g, " ");
    const at = Date.parse(j.timestamp);
    const q = t.split(/\n+/).filter((l) => l.includes("?") && !/^\s*\|/.test(l)).join(" ").trim();
    if (q && !Number.isNaN(at)) return { at, text: q.slice(0, 400) };
  }
  return null;
}

export interface Row { issue: number; chat: string; at: number; question: string; verdict: Verdict }

export const counts = (rows: Row[]) => ({
  chats: rows.length,
  reAsked: rows.filter((r) => r.verdict.kind !== "open").length,
});

const gh = () => (process.env.SCENE_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
function filedBody(n: number): string | null {
  const q = `query{repository(owner:"codeapplied",name:"navigator"){issue(number:${n}){body userContentEdits(first:50){nodes{editedAt diff}}}}}`;
  const r = Bun.spawnSync([...gh(), "api", "graphql", "-f", `query=${q}`], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) return null;
  const i = JSON.parse(r.stdout.toString()).data?.repository?.issue;
  if (!i) return null;
  const edits: { editedAt: string; diff: string }[] = i.userContentEdits?.nodes ?? [];
  // The oldest edit entry is the body as filed; an issue never edited has only its current body.
  return edits.length ? edits.sort((a, b) => a.editedAt.localeCompare(b.editedAt))[0]!.diff : i.body;
}

if (import.meta.main) {
  const arg = (n: string) => { const i = process.argv.indexOf(n); return i >= 0 ? process.argv[i + 1] : undefined; };
  const since = Date.parse(arg("--since") ?? "2026-10-20");
  const split = Date.parse(arg("--split") ?? "2026-11-11");
  const { index, text } = readChats(PROJECTS, since - 3 * 86_400_000);
  const rows: Row[] = [];
  for (const c of index.chats) {
    const link = index.links.get(c.chat);
    if (c.subagentOf || c.first < since) continue;
    // A pane the parent opened is named `<n>-<slug>`; a chat whose name never took (#890's was `main·issue-848`)
    // is found by its first typed line, `issue <n>`.
    const typed = typedIn(text.get(c.chat) ?? "")[0]?.text.match(/^issue\s+(\d+)\b/i)?.[1];
    const named = c.names.map((x) => x.match(/^(\d+)-/)?.[1]).find(Boolean);
    if (!(link?.via === "launch" && named) && !typed) continue;
    const n = Number(named ?? typed);
    if (!n) continue;
    const fq = firstQuestion(text.get(c.chat) ?? "");
    const body = filedBody(n);
    if (!fq || body == null) continue;
    rows.push({ issue: n, chat: c.chat.slice(0, 8), at: fq.at, question: fq.text, verdict: judge(fq.text, body) });
  }
  rows.sort((a, b) => a.at - b.at);
  for (const r of rows) {
    const v = r.verdict;
    console.log(`#${r.issue} [${new Date(r.at + 19_800_000).toISOString().slice(0, 16).replace("T", " ")} IST] ${v.kind.toUpperCase()}`);
    console.log(`  asked:  ${r.question.slice(0, 200)}`);
    if (v.kind !== "open" || v.matched) console.log(`  filed:  ${v.matched.slice(0, 200)}${v.shared.length ? `  [shared: ${v.shared.join(", ")}]` : ""}`);
  }
  const before = rows.filter((r) => r.at < split), after = rows.filter((r) => r.at >= split);
  const f = (x: Row[]) => { const c = counts(x); return `${c.reAsked} of ${c.chats} first questions asked what the issue already said`; };
  console.log(`\nBefore ${arg("--split") ?? "2026-11-11"}: ${f(before)}\nAfter: ${f(after)}`);
}
