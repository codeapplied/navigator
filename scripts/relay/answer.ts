// The caller of the answer check (#859): reads GitHub's record fresh on every call, never a cached answer,
// and spends a question before acting on it. check.ts holds the rules.
//
// Run: bun scripts/relay/answer.ts check <issue> <Q-id> <fingerprint>   prints the verdict; exit 0 on a proven
//      tick, 3 on a proven reply (its text printed, to be read), 1 on a refusal
// A build acts through useAnswer(), which re-reads, checks, spends the question, reads once more to make sure
// its spend came first, and only then runs the action.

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
  edit: (commentId: number, body: string) => void;
  now: () => Date;
}
export const github: Deps = {
  read: (issue) => JSON.parse(gh(["api", "graphql", "-F", `owner=${OWNER}`, "-F", `name=${NAME}`, "-F", `number=${issue}`, "-f", `query=${RECORD_QUERY}`])),
  // gh-app runs a gh api write only when it carries --write (#837). -f, not a file: gh-app refuses file input.
  edit: (commentId, body) => { gh(["api", "--write", "-X", "PATCH", `repos/${OWNER}/${NAME}/issues/comments/${commentId}`, "-f", `body=${body}`]); },
  now: () => new Date(),
};

function read(issue: number, deps: Deps): { record?: unknown; failed?: Verdict & { ok: false } } {
  try {
    return { record: deps.read(issue) };
  } catch (e) {
    return { failed: { ok: false, id: "", reason: `GitHub could not be read: ${(e as Error).message}` } };
  }
}

export function readAnswer(issue: number, id: string, fp: string, deps: Deps = github): Verdict {
  const { record, failed } = read(issue, deps);
  return failed ? { ...failed, id } : checkAnswer(record, { id, fingerprint: fp, now: deps.now() });
}

const question = (record: any, commentId: number) =>
  (record?.data?.repository?.issue?.comments?.nodes ?? []).find((c: any) => c.databaseId === commentId);

// Whether this chat's spend is the question's first, and was saved on top of the very text it checked. GitHub
// keeps times to the second, so a spend sharing its second with any other version can't be ordered: not ours.
// A version between the checked text and the spend (the job seeker unticking) means the spend put back a tick
// they had just removed: not ours either.
function spentFirst(record: unknown, commentId: number, id: string, nonce: string, checked: string): boolean {
  const versions: any[] = [...(question(record, commentId)?.userContentEdits?.nodes ?? [])].sort((a, b) => Date.parse(a.editedAt) - Date.parse(b.editedAt));
  const isSpend = (v: any) => typeof v.diff === "string" && v.diff.includes(`relay-used id=${id} `);
  const i = versions.findIndex(isSpend);
  const spend = versions[i];
  if (!spend?.diff.includes(nonce) || spend.editor?.__typename !== ASKER.type || spend.editor?.databaseId !== ASKER.databaseId) return false;
  if (versions.some((v) => v !== spend && v.editedAt === spend.editedAt)) return false;
  return i > 0 && typeof versions[i - 1].diff === "string" && versions[i - 1].diff.replace(/\r\n/g, "\n") === checked.replace(/\r\n/g, "\n");
}

// Acts once, and only on the job seeker's tick of the named yes box. A reply is returned unspent for the chat to
// read: "Q-859-1 no" is a proven answer, never a go. Anything that ever acts on a reply must spend it first, the
// same way, or it stays readable for its 24 h.
// The spend is the bot's own edit of the question, so it sits in GitHub's edit history: the check refuses any
// bot edit after posting, and deleting that edit leaves a deleted version, which it refuses too. Two chats
// racing both edit; the history keeps both, and only the one whose edit came first acts.
export async function useAnswer<T>(issue: number, id: string, fp: string, yes: string, act: (v: Verdict & { ok: true }) => T | Promise<T>, deps: Deps = github): Promise<{ verdict: Verdict; result?: T }> {
  const { record, failed } = read(issue, deps);
  if (failed) return { verdict: { ...failed, id } };
  const verdict = checkAnswer(record, { id, fingerprint: fp, now: deps.now() });
  if (!verdict.ok) return { verdict };
  if (verdict.answer.kind !== "tick" || verdict.answer.label !== yes) {
    return { verdict: { ok: false, id, reason: verdict.answer.kind === "reply" ? `${id} was answered by reply: read it, then ask again with a box` : `${id}'s ticked box is not "${yes}"` } };
  }
  const nonce = crypto.randomUUID();
  const body = question(record, verdict.answer.commentId).body;
  try {
    deps.edit(verdict.answer.commentId, `${body}\n\n${usedMarker(id, nonce)}`);
  } catch (e) {
    return { verdict: { ok: false, id, reason: `${id} could not be spent: ${(e as Error).message}` } };
  }
  const again = read(issue, deps);
  if (again.failed || !spentFirst(again.record, verdict.answer.commentId, id, nonce, body)) {
    return { verdict: { ok: false, id, reason: `${id} was spent by another chat first, changed while it was spent, or its spend could not be read back` } };
  }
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
  // 0 only for a tick: a reply may say no, so a caller reading the exit code alone never takes one as a go.
  process.exit(!v.ok ? 1 : v.answer.kind === "tick" ? 0 : 3);
}
