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
  { name: "the caller acts without spending the question", file: "answer.ts", find: "deps.edit(verdict.answer.commentId, `${body}\\n\\n${usedMarker(id, nonce)}`);", replace: "" },
  { name: "the caller acts without reading its spend back", file: "answer.ts", find: "!spentFirst(again.record, verdict.answer.commentId, id, nonce, body)", replace: "false" },
  { name: "two spends in one second read as ordered", file: "answer.ts", find: "if (versions.some((v) => v !== spend && v.editedAt === spend.editedAt)) return false;", replace: "" },
  { name: "a spend on top of an untick still acts", file: "answer.ts", find: "return i > 0 && typeof versions[i - 1].diff", replace: "return true || typeof versions[i - 1].diff" },
  { name: "the caller acts on a reply or another box", file: "answer.ts", find: "verdict.answer.kind !== \"tick\" || verdict.answer.label !== yes", replace: "false" },
  { name: "the caller reads a cached record", file: "answer.ts", find: "const again = read(issue, deps);", replace: "const again = { record, failed: undefined };" },
];

const run = (cmd: string[], cwd: string) => Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });

export function runBreaks(source = import.meta.dir, breaks = BREAKS): { name: string; caught: boolean; why?: string }[] {
  const tmp = mkdtempSync(join(tmpdir(), "relay-breaks-"));
  try {
    // The same layout as the repo: scripts/relay, scripts/choices.ts and its test, the docs the tests read.
    const dir = join(tmp, "scripts", "relay");
    cpSync(source, dir, { recursive: true, filter: (p) => !p.endsWith("breaks.ts") && !p.endsWith("breaks.test.ts") });
    for (const f of ["choices.ts", "choices.test.ts"]) cpSync(join(source, "..", f), join(tmp, "scripts", f));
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
