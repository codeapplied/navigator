// The caller of the answer check (#859): reads GitHub's record fresh on every call, never a cached answer,
// and spends a question before acting on it. check.ts holds the rules.
//
// Run: bun scripts/relay/answer.ts check <issue> <Q-id> <fingerprint>   prints the verdict; exit 0 on accept
// A build acts through useAnswer(), which re-reads, checks, posts the relay-used marker, reads once more to
// make sure its marker is the first, and only then runs the action.

import { ASKER, RECORD_QUERY, checkAnswer, usedMarker, type Verdict } from "./check.ts";

const OWNER = "codeapplied";
const NAME = "navigator";
const GH = (process.env.RELAY_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");

function gh(args: string[]): string {
  const r = Bun.spawnSync([...GH, ...args]);
  if (r.exitCode !== 0) throw new Error(`gh ${args[0]} ${args[1] ?? ""}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
}

export interface Deps {
  read: (issue: number) => unknown;
  post: (issue: number, body: string) => number;
  now: () => Date;
}
export const github: Deps = {
  read: (issue) => JSON.parse(gh(["api", "graphql", "-F", `owner=${OWNER}`, "-F", `name=${NAME}`, "-F", `number=${issue}`, "-f", `query=${RECORD_QUERY}`])),
  // gh-app runs a gh api write only when it carries --write (#837). -f, not a file: gh-app refuses file input.
  post: (issue, body) => JSON.parse(gh(["api", "--write", "-X", "POST", `repos/${OWNER}/${NAME}/issues/${issue}/comments`, "-f", `body=${body}`])).id,
  now: () => new Date(),
};

export function readAnswer(issue: number, id: string, fp: string, deps: Deps = github): Verdict {
  let record: unknown;
  try {
    record = deps.read(issue);
  } catch (e) {
    return { ok: false, id, reason: `GitHub could not be read: ${(e as Error).message}` };
  }
  return checkAnswer(record, { id, fingerprint: fp, now: deps.now() });
}

// The first relay-used marker for the ID among the builder bot's comments, oldest first: the one that spent it.
function firstMarker(record: any, id: string): number | undefined {
  const nodes: any[] = record?.data?.repository?.issue?.comments?.nodes ?? [];
  return nodes
    .filter((c) => c.author?.__typename === ASKER.type && c.author?.databaseId === ASKER.databaseId && c.body?.includes(usedMarker(id)))
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.databaseId - b.databaseId)[0]?.databaseId;
}

// Acts on the answer once: two chats racing on one question both post a marker, and only the first acts.
export async function useAnswer<T>(issue: number, id: string, fp: string, act: (v: Verdict & { ok: true }) => T | Promise<T>, deps: Deps = github): Promise<{ verdict: Verdict; result?: T }> {
  const verdict = readAnswer(issue, id, fp, deps);
  if (!verdict.ok) return { verdict };
  const what = verdict.answer.kind === "tick" ? `the job seeker's tick at ${verdict.answer.at}` : `the job seeker's reply ${verdict.answer.commentId}`;
  const mine = deps.post(issue, `${usedMarker(id)}\nActed on ${id}: ${what}. A yes is used once (#859).`);
  let first: number | undefined;
  try {
    first = firstMarker(deps.read(issue), id);
  } catch {}
  if (first !== mine) return { verdict: { ok: false, id, reason: `${id} was spent by another chat first, or its marker could not be read back` } };
  return { verdict, result: await act(verdict) };
}

if (import.meta.main) {
  const [cmd, issue, id, fp] = Bun.argv.slice(2);
  if (cmd !== "check" || !issue || !id || !fp) {
    console.error("usage: bun scripts/relay/answer.ts check <issue> <Q-id> <fingerprint>");
    process.exit(2);
  }
  const v = readAnswer(Number(issue), id, fp);
  console.log(v.ok ? `accept ${id}: ${v.answer.kind} by the job seeker at ${v.answer.at}` : `refuse ${id}: ${v.reason}`);
  if (v.ok && v.answer.kind === "reply") console.log(v.answer.text);
  process.exit(v.ok ? 0 : 1);
}
