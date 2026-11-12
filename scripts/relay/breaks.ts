// Hand-written breaks of the answer check (#859, #852 Q4: no installs, so in place of a mutation tool), and of the
// question tool and its life (#864). Each break changes one rule in a copy of the relay folder, choices.ts and
// the doc holding the life table; the relay and Choices tests, run on that copy, must fail. The copy lives in a
// temp folder, removed at the end, so the live files are never touched.
//
// Run: bun scripts/relay/breaks.ts      exit 0 when every break is caught

import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Each break changes one rule in check.ts, or in the file it names (relative to scripts/relay).
export const BREAKS: { name: string; find: string; replace: string; file?: string }[] = [
  { name: "a look-alike account number passes as the job seeker", find: "a.databaseId === who.databaseId", replace: "true" },
  { name: "an app named codeapplied passes as the job seeker", find: "a.__typename === who.type && ", replace: "" },
  { name: "a yes lasts 48 h", find: "if (now > deadline)", replace: "if (now > deadline + LIFETIME_MS)" },
  { name: "the plan's fingerprint is not compared", find: "fingerprint(q.versions[0].body) !== ask.fingerprint", replace: "false" },
  { name: "the question's wording may change after posting", find: "q.versions.some((v) => unticked(v.body) !== unticked(q.versions[0].body))", replace: "false" },
  { name: "anyone may edit the question", find: "q.versions.slice(1).some((v) => !is(v.editor, JOB_SEEKER))", replace: "false" },
  { name: "a used question can be used again", find: "u[1] === id", replace: "false" },
  { name: "Q-852-test2 counts as naming Q-852-test", find: "(?<![\\\\w-])${escape(id)}(?![\\\\w-])", replace: "${escape(id)}" },
  { name: "a history cut short is read as whole", find: "list.totalCount !== nodes.length", replace: "false" },
  { name: "the live text need not be the newest edit", find: "lf(last.body) !== lf(raw.body)", replace: "false" },
  { name: "the first of two answers wins", find: "if (answers.length !== 1)", replace: "if (answers.length < 1)" },
  { name: "anyone may edit the job seeker's reply", find: "if (c.versions.some((v) => !is(v.editor, JOB_SEEKER)))", replace: "if (false)" },
  { name: "a box posted ticked counts", find: ".some((b) => b.ticked)) refuse(", replace: ".some(() => false)) refuse(" },
  { name: "an ID from another issue is read on this one", find: "issue.number !== Number(m![1])", replace: "false" },
  { name: "anyone may ask", find: "if (!is(q.author, ASKER))", replace: "if (false)" },
  { name: "the caller acts without spending the question", file: "answer.ts", find: "deps.edit(qid, `${body}\\n\\n${usedMarker(id, nonce)}`);", replace: "" },
  { name: "the caller acts without reading its spend back", file: "answer.ts", find: "!spentFirst(again.record, qid, id, nonce, body)", replace: "false" },
  { name: "two spends in one second read as ordered", file: "answer.ts", find: "if (versions.some((v) => v !== spend && v.editedAt === spend.editedAt)) return false;", replace: "" },
  { name: "a spend on top of an untick still acts", file: "answer.ts", find: "return i > 0 && typeof versions[i - 1].diff", replace: "return true || typeof versions[i - 1].diff" },
  { name: "the caller acts on a reply or another box", file: "answer.ts", find: "a.kind !== \"tick\" || a.label !== yes ?", replace: "false ?" },
  { name: "the caller reads a cached record", file: "answer.ts", find: "const again = read(issue, deps);", replace: "const again = { record, failed: undefined };" },
  // #864: the question's own end, the life table and its reader, the question tool, the Choices check.
  { name: "a question's marked end is ignored", file: "check.ts", find: "Math.min(q.createdAt + LIFETIME_MS, ends ?? Infinity)", replace: "q.createdAt + LIFETIME_MS" },
  { name: "a marker naming another question passes", file: "check.ts", find: "if (q !== id) refuse(", replace: "if (false) refuse(" },
  { name: "life: a spend leaves the question answered", file: "life.ts", find: "act: ok(\"spent\", \"the first spend", replace: "act: ok(\"answered\", \"the first spend" },
  { name: "life: a second ticked box stands as the answer", file: "life.ts", find: "tick: ok(\"refused\", \"a second box ticked", replace: "tick: ok(\"answered\", \"a second box ticked" },
  { name: "life: an answer outlives its end", file: "life.ts", find: "end: ok(\"expired\", \"answered but not acted on", replace: "end: ok(\"answered\", \"answered but not acted on" },
  { name: "life: an untick keeps the answer", file: "life.ts", find: "untick: ok(\"asked\", \"the job seeker took", replace: "untick: no(\"answered\", \"the job seeker took" },
  { name: "life: a withdrawn question can be acted on", file: "life.ts", find: "act: no(s, s === \"spent\"", replace: "act: s === \"withdrawn\" ? ok(\"spent\", \"planted\") : no(s, s === \"spent\"" },
  { name: "life: a second reminder is allowed", file: "life.ts", find: ": no(s, \"one reminder only: a second would be noise\")", replace: ": ok(\"nudged\", \"one reminder only: a second would be noise\")" },
  { name: "life: the job seeker's rewording reads as a tick", file: "life.ts", find: "is(v.editor, JOB_SEEKER) && words(v.body) === words(prev.body)", replace: "is(v.editor, JOB_SEEKER)" },
  { name: "life: the end is never read", file: "life.ts", find: "if (now.getTime() > end) out.push", replace: "if (false) out.push" },
  { name: "life: a second post asking the ID is ignored", file: "life.ts", find: "for (const other of askers.filter((c) => c !== q)) out.push", replace: "for (const other of [] as Comment[]) out.push" },
  { name: "life: a marker's end is ignored", file: "life.ts", find: "Math.min(q.createdAt + LIFETIME_MS, Number.isFinite(marked) ? marked : Infinity)", replace: "q.createdAt + LIFETIME_MS" },
  { name: "life: a reply's later edit by someone else is ignored", file: "life.ts", find: "for (const v of c.versions.slice(1)) if (!is(v.editor, JOB_SEEKER)) out.push({ at: v.at, event: \"bot edit\" });", replace: "" },
  { name: "the caller acts whatever the life says", file: "answer.ts", find: "if (cell.verdict !== \"allowed\") return { verdict:", replace: "if (false) return { verdict:" },
  { name: "a reply is spent on the reply, not the question", file: "answer.ts", find: "deps.edit(qid,", replace: "deps.edit(verdict.answer.commentId," },
  { name: "ask: Alone and Act-then-tell kinds may be asked", file: "ask.ts", find: "if (!k.ask) return", replace: "if (false) return" },
  { name: "ask: the stop words are not read", file: "ask.ts", find: "for (const w of STOP_WORDS) if (w.re.test(s)) return", replace: "for (const w of [] as typeof STOP_WORDS) if (w.re.test(s)) return" },
  { name: "ask: delete words are not stop words", file: "ask.ts", find: "{ what: \"delete\", re: /\\b(delet", replace: "{ what: \"delete\", re: /\\b(xdelet" },
  { name: "ask: markup may be posted", file: "ask.ts", find: ".test(s)) return `the ${what} holds markup", replace: ".test(s) && false) return `the ${what} holds markup" },
  { name: "ask: hidden characters may be posted", file: "ask.ts", find: ".test(s)) return `the ${what} holds hidden", replace: ".test(s) && false) return `the ${what} holds hidden" },
  { name: "ask: look-alike letters may be posted", file: "ask.ts", find: "if (!PLAIN.test(s)) return", replace: "if (false) return" },
  { name: "ask: a mention may be posted", file: "ask.ts", find: "if (/@/.test(s)) return", replace: "if (false) return" },
  { name: "ask: another question's ID may be posted", file: "ask.ts", find: ".test(s)) return `the ${what} names a question ID", replace: ".test(s) && false) return `the ${what} names a question ID" },
  { name: "ask: a question longer than 24 h", file: "ask.ts", find: "a.minutes <= 24 * 60", replace: "a.minutes <= 1e9" },
  { name: "ask: any issue may be asked on", file: "ask.ts", find: "if (issue !== own && deps.testOf(issue) !== own) stop(", replace: "if (false) stop(" },
  { name: "ask: GitHub's stored text is not checked", file: "ask.ts", find: ": fingerprint(mine.body) !== q.fp ?", replace: ": false ?" },
  { name: "ask: a racing second post is not checked", file: "ask.ts", find: ": askers.length !== 1 ?", replace: ": false ?" },
  { name: "ask: IDs restart at 1", file: "ask.ts", find: "Math.max(0, ...idsOn(record, issue)) + 1", replace: "1" },
  { name: "ask: the post mentions twice", file: "ask.ts", find: "`@${JOB_SEEKER.login} ${id}:`", replace: "`@${JOB_SEEKER.login} @${JOB_SEEKER.login} ${id}:`" },
  { name: "ask: a superseding question mentions", file: "ask.ts", find: "const lead = replaces ? `${id} replaces", replace: "const lead = replaces ? `@codeapplied ${id} replaces" },
  { name: "ask: withdraw ignores the life", file: "ask.ts", find: "if (cell.verdict !== \"allowed\") stop(`${id} is ${life.state}: ${cell.why}`);\n  const c = questionPost", replace: "if (false) stop(`${id} is ${life.state}: ${cell.why}`);\n  const c = questionPost" },
  { name: "ask: tidy frees the claim while a question waits", file: "ask.ts", find: "if (expired && !waiting.length && !botSince)", replace: "if (expired)" },
  { name: "ask: an HTML entity may spell a stop word", file: "ask.ts", find: "|\\\\~&]/.test(s)", replace: "|\\\\~]/.test(s)" },
  { name: "ask: a failed release is not retried", file: "ask.ts", find: "if (expired && !waiting.length && !botSince) { deps.release(issue)", replace: "if (done.length && !waiting.length && !botSince) { deps.release(issue)" },
  { name: "ask: tidy posts Stopped at twice", file: "ask.ts", find: "if (comments.some((c) => is(c.author, ASKER) && c.body.includes(tidiedMarker(l.id)))) continue;", replace: "" },
  { name: "choices: an unreadable record ends the question", file: "../choices.ts", find: "return l.unreadable ? { state: \"asked\", unreadable: l.unreadable } : { state: l.state };", replace: "return { state: l.state, unreadable: l.unreadable };" },
  { name: "choices: an ended question is not ended", file: "../choices.ts", find: "met: false, answered: answered.has(choice.id), ended: true,", replace: "met: false, answered: answered.has(choice.id), ended: false," },
  { name: "choices: a later edit un-meets a spent question", file: "../choices.ts", find: "total, met: true, answered: answered.has(choice.id) };", replace: "total, met: !why, answered: answered.has(choice.id) };" },
  // #871: the wake path (wait.ts) and the reconciler (reconcile.ts).
  { name: "wake: an answer the Action has not noted wakes the chat", file: "wait.ts", find: "const hit = pool.find((s) => !s.unreadable && s.state === \"answered\" && s.noted);", replace: "const hit = pool.find((s) => !s.unreadable && s.state === \"answered\");" },
  { name: "wake: an unreadable question ends the wait", file: "wait.ts", find: "if (pool.some((s) => s.unreadable || WAITING.includes(s.state))) return null;", replace: "if (pool.some((s) => WAITING.includes(s.state))) return null;" },
  { name: "wake: a wait for one question ends on another", file: "wait.ts", find: "const pool = want ? seen.filter((s) => s.q === want) : seen;", replace: "const pool = seen;" },
  { name: "wake: another issue's question is read as this one's", file: "wait.ts", find: "c.question.q.startsWith(`Q-${n}-`)", replace: "true" },
  { name: "wake: five failed reads never end the wait", file: "wait.ts", find: "if (++fails >= 5) return", replace: "if (++fails >= 5000) return" },
  { name: "wake: a good read does not clear the failed reads", file: "wait.ts", find: "if (line) return line;\n      fails = 0;", replace: "if (line) return line;" },
  { name: "wake: the wait never times out", file: "wait.ts", find: "if (deps.now().getTime() - start + everyMs > maxMs) return \"timeout\";", replace: "" },
  { name: "reconcile: an answer is acted on at once, not after 10 min", file: "reconcile.ts", find: "if (now - since < ORPHAN_MS) return", replace: "if (false) return" },
  { name: "reconcile: a reopened question is reopened again", file: "reconcile.ts", find: "if (v.reopenedAt !== undefined) return listed(", replace: "if (false) return listed(" },
  { name: "reconcile: a live chat is opened over", file: "reconcile.ts", find: "if (f.chat === \"alive\") return listed(", replace: "if (false) return listed(" },
  { name: "reconcile: a worktree with unsaved work is opened over", file: "reconcile.ts", find: "if (f.worktree === \"unsaved\") return listed(", replace: "if (false) return listed(" },
  { name: "reconcile: a closed issue is reopened", file: "reconcile.ts", find: "if (!f.issueOpen) return listed(", replace: "if (false) return listed(" },
  { name: "reconcile: a refused claim still opens a chat", file: "reconcile.ts", find: "if (!s.ok) { fail(", replace: "if (false) { fail(" },
  { name: "reconcile: a failed open keeps the claim", file: "reconcile.ts", find: "try { deps.release(o.issue); } catch { /* listed below either way */ }", replace: "" },
  { name: "reconcile: a dead chat's claim is not released first", file: "reconcile.ts", find: "if (o.reclaim) {", replace: "if (false) {" },
  { name: "reconcile: a crashed pane is not restarted", file: "reconcile.ts", find: "const r = o.respawn ? deps.respawn(o.respawn) : deps.open(o.issue);", replace: "const r = deps.open(o.issue);" },
  { name: "reconcile: two orphaned questions open two chats", file: "reconcile.ts", find: "if (d.open && !seen.has(v.issue))", replace: "if (d.open)" },
  { name: "reconcile: an unreadable record loses the label", file: "reconcile.ts", find: "views.push(...viewsOf(deps.record(n), n, now));\n      info.set(n, i);", replace: "info.set(n, i);\n      views.push(...viewsOf(deps.record(n), n, now));" },
  { name: "reconcile: the label is never set", file: "reconcile.ts", find: "labelled: new Set(items.map((i) => i.issue))", replace: "labelled: new Set<number>()" },
  { name: "reconcile: a dry run writes", file: "reconcile.ts", find: "if (dryRun) { deps.log(", replace: "if (false) { deps.log(" },
  { name: "reconcile: a dry run saves the list", file: "reconcile.ts", find: "if (!dryRun) deps.save(saved);", replace: "deps.save(saved);" },
  { name: "reconcile: a dismissed answer stays listed", file: "reconcile.ts", find: "if (v.lateAt !== undefined && !v.dismissed) {", replace: "if (v.lateAt !== undefined) {" },
  { name: "reconcile: anyone's marker counts", file: "reconcile.ts", find: "if (!is(c.author, ASKER) || c.versions.length !== 1) continue;", replace: "if (false) continue;" },
  { name: "reconcile: a stopped checker is not warned", file: "reconcile.ts", find: "if (age > STALE_MS)", replace: "if (false)" },
  { name: "reconcile: no run recorded reads as nothing waiting", file: "reconcile.ts", find: "if (!saved) return [", replace: "if (!saved) return []; [" },
  // #897: the authority check and the signer
  { name: "authority: no ancestry check", file: "authority.ts", find: "if (!deps.ancestors(input.me).some((c) => same(c, r.chat)))", replace: "if (false)" },
  { name: "authority: no hash check", file: "authority.ts", find: "if (hashOf(words) !== r.hash)", replace: "if (false)" },
  { name: "authority: no spend", file: "authority.ts", find: "const spent = deps.spend(id, qid);", replace: "const spent = null;" },
  { name: "authority: no misroute check", file: "authority.ts", find: "if (qIssue !== input.issue)", replace: "if (false)" },
  { name: "authority: no receipt-question match", file: "authority.ts", find: "if (r.qid !== qid) return no(", replace: "if (false) return no(" },
  { name: "authority: no wording check", file: "authority.ts", find: "if (q.fp !== r.fingerprint || q.current !== q.fp)", replace: "if (false)" },
  { name: "authority: no typed-before check", file: "authority.ts", find: "if (at < q.createdAt)", replace: "if (false)" },
  { name: "authority: no expiry / not-waiting check", file: "authority.ts", find: "if (!WAITING.includes(q.state as any))", replace: "if (false)" },
  { name: "authority: parent may carry Waits", file: "authority.ts", find: "if (k.right === \"Waits\") return no(\"parent\"", replace: "if (false) return no(\"parent\"" },
  { name: "authority: no passed-off wording check", file: "authority.ts", find: "if (PASSED_OFF.test(words))", replace: "if (false)" },
  { name: "authority: never-list empty", file: "authority.ts", find: "export const NEVER = [\"secret\", \"payment\", \"delete\", \"step\"];", replace: "export const NEVER: string[] = [];" },
  { name: "signer: signs relays and background notices", file: "signer.ts", find: "|| NOT_TYPED.test(prompt)", replace: "" },
  { name: "signer: signs a background job's notice", file: "signer.ts", find: "cross-session-message|task-notification|", replace: "cross-session-message|" },
  { name: "signer: signs a line opening with < (a parent's resume line, #946)", file: "signer.ts", find: "NOT_TYPED = /^\\s*<|", replace: "NOT_TYPED = /" },
  { name: "signer: binds with two waiting", file: "signer.ts", find: "return waiting.length === 1 ? waiting[0] : null;", replace: "return waiting[0] ?? null;" },
  { name: "signer: ignores named ID", file: "signer.ts", find: "if (ids.size === 1) return waiting.find((r) => ids.has(r.qid)) ?? null;", replace: "" },
  { name: "signer: registration not used up", file: "signer.ts", find: "put(join(dir(store, \"questions\"), `${chatKey(chat)}.json`), waiting.filter((w) => w !== bound));", replace: "" },
  { name: "signer: spend not exclusive", file: "signer.ts", find: "flag: \"wx\"", replace: "flag: \"w\"" },
  // The parent's queue and the proof (#898).
  { name: "authority: a row moved to ask-me passes as a parent call", file: "authority.ts", find: "if (deps.demoted?.().includes(input.kind)) return", replace: "if (false) return" },
  { name: "lint: a signed yes refused for any reason passes", file: "lint.ts", find: "if (!v.ok && !REFUSALS.some(", replace: "if (false && !REFUSALS.some(" },
  { name: "lint: an action with no typed line passes", file: "lint.ts", find: "!typedHashes(v.receipt.session).has(v.receipt.hash)", replace: "false" },
  { name: "stall: the /exit box counted as kept", file: "stall.ts", find: "if (a.topic === \"next issue or /exit\") return \"/exit\";", replace: "" },
  { name: "queue: newest first", file: "queue.ts", find: "a.askedAt - b.askedAt", replace: "b.askedAt - a.askedAt" },
  { name: "brief: a demoted row still decided alone", file: "brief.ts", find: "k.right === \"Alone\" && !demoted.includes(n)", replace: "k.right === \"Alone\"" },
];

const run =(cmd: string[], cwd: string) => Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });

export function runBreaks(source = import.meta.dir, breaks = BREAKS): { name: string; caught: boolean; why?: string }[] {
  const tmp = mkdtempSync(join(tmpdir(), "relay-breaks-"));
  try {
    // The same layout as the repo: scripts/relay, scripts/choices.ts and its test, the docs the tests read.
    const dir = join(tmp, "scripts", "relay");
    cpSync(source, dir, { recursive: true, filter: (p) => !p.endsWith("breaks.ts") && !p.endsWith("breaks.test.ts") });
    // choices.ts and its test; the saved-chat readers replay-refuse.ts uses.
    for (const f of ["choices.ts", "choices.test.ts", "waits.ts", "chats.ts", "slips.ts"]) cpSync(join(source, "..", f), join(tmp, "scripts", f));
    // The family line authority.ts reads (#897).
    cpSync(join(source, "..", "vm", "family.ts"), join(tmp, "scripts", "vm", "family.ts"));
    // The decision log authority.ts and brief.ts read the moved rows from, and next-issue.ts's family (#898).
    for (const f of ["decision-log.ts", "data-dir.ts", "data-snapshot.ts"]) cpSync(join(source, "..", f), join(tmp, "scripts", f));
    // next-issue.ts reads the claims (#938).
    for (const f of ["next-issue.ts", "claims.ts"]) cpSync(join(source, "..", "vm", f), join(tmp, "scripts", "vm", f));
    for (const f of ["issue-tracker.md", "decision-rights.md"]) cpSync(join(source, "..", "..", "docs", "agents", f), join(tmp, "docs", "agents", f));
    const tests = ["bun", "test", "scripts/relay", "scripts/choices.test.ts"];
    // The unbroken copy must pass, or every break would look caught.
    if (run(tests, tmp).exitCode !== 0) throw new Error("the relay tests fail on the unbroken checker");
    return breaks.map((b) => {
      const name = b.file ?? "check.ts";
      const path = join(dir, name);
      const original = readFileSync(path, "utf8");
      const at = original.split(b.find).length - 1;
      if (at !== 1) return { name: b.name, caught: false, why: `its text is found ${at} times in ${name}, not once` };
      writeFileSync(path, original.replace(b.find, () => b.replace));
      try {
        // A broken copy that no longer loads would fail every test without testing anything.
        const loads = run(["bun", "-e", `await import(${JSON.stringify(path)})`], tmp);
        if (loads.exitCode !== 0) return { name: b.name, caught: false, why: `the broken copy does not load: ${loads.stderr.toString().trim().split("\n")[0]}` };
        const caught = run(tests, tmp).exitCode !== 0;
        return { name: b.name, caught, why: caught ? undefined : "every test still passes" };
      } finally {
        writeFileSync(path, original);
      }
    });
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const results = runBreaks();
  for (const r of results) console.log(`${r.caught ? "caught" : "MISSED"}  ${r.name}${r.why ? ` (${r.why})` : ""}`);
  const missed = results.filter((r) => !r.caught).length;
  console.log(`${results.length - missed} of ${results.length} breaks caught`);
  process.exit(missed ? 1 : 0);
}
