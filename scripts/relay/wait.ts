// The answer wake-up (#869, parent #865): a read-only wait the asking chat runs under the Monitor
// tool (timeout_ms 1800000, re-armed on expiry, #1375) right after ask.ts posts, so the chat wakes on the job
// seeker's answer with no message from them: a Monitor event starts a turn in an idle chat. It re-reads GitHub's record every 30 s and
// ends printing one line:
//
//   answered Q-<issue>-<n>     the question's life (life.ts) is answered and the Choices Action's answered note
//                              (github-actions, edited only by it) is on the issue. Act on it (answer.ts), then
//                              start the wait again: it re-arms until the question is spent
//   ended Q-<issue>-<n> <state>  the question can't be answered any more: spent, expired, withdrawn, superseded
//                              or refused. Stop waiting
//   none waiting               no Q-id given and no question on the issue still waits on the job seeker
//   error: <why>               no such question, or GitHub unreadable 5 reads running
//   timeout                    ANSWER_WAIT_MAX seconds with nothing (default 25 h, past any question's end).
//                              Under Monitor the tool ends the wait at 30 min with no line: re-arm it then (#1375)
//
//   bun scripts/relay/wait.ts <issue> [Q-<issue>-<n>]   wait for that question, or for any on the issue
//   bun scripts/relay/wait.ts <issue> --once            print each answered-and-noted question now, one line each,
//                                                       and exit: issue-window.sh watch reads it every 2 min
//   bun scripts/relay/wait.ts <issue> --open           print each Question still waiting (asked, nudged, or answered
//                                                       and not spent), "open Q-<n>-<k> <state>", and exit: family.ts
//                                                       reads it before a parent's /exit (#924)
//
// A tick wakes nobody until the answered note lands (about 15 s later on #867); a question answered but never
// noted (the Action stopped) waits here, and #870's reconciler finds it. ANSWER_WAIT_EVERY sets the seconds
// between reads. Reads only: one GraphQL read per round, through gh-app (RELAY_GH overrides).
//
// Tests: bun test scripts/relay/wait.test.ts

import { answeredIds, parseChoice, postsFromRecord, type Choice } from "../choices.ts";
import { WAITING, lifeOf, type State } from "./life.ts";
import { arm, disarm } from "./armed.ts";

export interface Seen { q: string; state: State; noted: boolean; unreadable?: string }

const QID = /^Q-(\d+)-[A-Za-z0-9]+$/;

// Every Question asked on issue n, with its life now and whether the answered note for its choice is on the record.
// The note names the choice id (of=q-867-4), not the Q-id: the two are matched through the choice marker.
export function questionsOf(record: unknown, n: number, now: Date): Seen[] {
  const posts = postsFromRecord(record);
  const noted = answeredIds(posts);
  const asked = posts.map(parseChoice).filter((c): c is Choice => !!c?.question && c.question.q.startsWith(`Q-${n}-`));
  const byQ = new Map<string, Choice[]>();
  for (const c of asked) byQ.set(c.question!.q, [...(byQ.get(c.question!.q) ?? []), c]);
  return [...byQ].map(([q, cs]) => {
    const life = lifeOf(record, q, now);
    return { q, state: life.state, noted: cs.some((c) => noted.has(c.id)), ...(life.unreadable && { unreadable: life.unreadable }) };
  });
}

// The line the wait ends on, or null to keep waiting. An unreadable question never ends the wait: the next read may do.
export function verdict(seen: Seen[], want?: string): string | null {
  const pool = want ? seen.filter((s) => s.q === want) : seen;
  if (want && !pool.length) return `error: no question ${want} on the issue`;
  const hit = pool.find((s) => !s.unreadable && s.state === "answered" && s.noted);
  if (hit) return `answered ${hit.q}`;
  if (pool.some((s) => s.unreadable || WAITING.includes(s.state))) return null;
  return want ? `ended ${want} ${pool[0].state}` : "none waiting";
}

// The lines `--open` prints: every Question still waiting on the job seeker, and every unreadable one (unknown is not clean).
export function openLines(seen: Seen[]): string[] {
  return seen.filter((s) => s.unreadable || WAITING.includes(s.state)).map((s) => `open ${s.q} ${s.state}`);
}

export interface Deps { read: (n: number) => unknown; now: () => Date; sleep: (ms: number) => Promise<void> }

export async function wait(n: number, want: string | undefined, deps: Deps, everyMs = 30_000, maxMs = 25 * 3600_000): Promise<string> {
  const start = deps.now().getTime();
  let fails = 0;
  for (;;) {
    try {
      const line = verdict(questionsOf(deps.read(n), n, deps.now()), want);
      if (line) return line;
      fails = 0;
    } catch (e) {
      if (++fails >= 5) return `error: GitHub unreadable 5 reads running: ${(e as Error).message.slice(0, 160)}`;
    }
    if (deps.now().getTime() - start + everyMs > maxMs) return "timeout";
    await deps.sleep(everyMs);
  }
}

if (import.meta.main) {
  const [issue, arg] = Bun.argv.slice(2);
  const usage = () => {
    console.error("usage: bun scripts/relay/wait.ts <issue> [Q-<issue>-<n> | --once | --open]");
    process.exit(2);
  };
  if (!/^\d+$/.test(issue ?? "")) usage();
  const n = Number(issue);
  const want = arg && !arg.startsWith("--") ? arg : undefined;
  if (want && (!QID.test(want) || want.match(QID)![1] !== issue)) usage();
  const { record } = await import("./record-choices.ts");
  if (arg === "--open") {
    for (const line of openLines(questionsOf(record(n), n, new Date()))) console.log(line);
  } else if (arg === "--once") {
    for (const s of questionsOf(record(n), n, new Date())) if (!s.unreadable && s.state === "answered" && s.noted) console.log(`answered ${s.q}`);
  } else {
    const every = Number(process.env.ANSWER_WAIT_EVERY ?? 30) * 1000;
    const max = Number(process.env.ANSWER_WAIT_MAX ?? 25 * 3600) * 1000;
    // The marker ask.ts post and the Stop check read (#880): one per Question this wait covers, gone when it ends.
    let marked: string[] = [];
    if (want) marked = [want]; // always: a read that misses the fresh post must not leave a running wait unmarked
    else try { marked = questionsOf(record(n), n, new Date()).filter((s) => WAITING.includes(s.state)).map((s) => s.q); } catch {}
    marked.forEach((q) => arm(q));
    for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { marked.forEach(disarm); process.exit(1); });
    console.log(await wait(n, want, { read: record, now: () => new Date(), sleep: Bun.sleep }, every, max));
    marked.forEach(disarm);
  }
}
