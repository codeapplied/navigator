// Hand-written breaks of the answer check (#859, #852 Q4: no installs, so in place of a mutation tool). Each
// break changes one rule in a copy of check.ts; the relay tests, run on that copy, must fail. The copy lives
// in a temp folder, removed at the end, so the live file is never touched.
//
// Run: bun scripts/relay/breaks.ts      exit 0 when every break is caught

import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const BREAKS: { name: string; find: string; replace: string }[] = [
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
];

const run = (cmd: string[], cwd: string) => Bun.spawnSync(cmd, { cwd, stdout: "pipe", stderr: "pipe" });

export function runBreaks(source = import.meta.dir, breaks = BREAKS): { name: string; caught: boolean; why?: string }[] {
  const tmp = mkdtempSync(join(tmpdir(), "relay-breaks-"));
  try {
    const dir = join(tmp, "relay");
    cpSync(source, dir, { recursive: true, filter: (p) => !p.endsWith("breaks.ts") && !p.endsWith("breaks.test.ts") });
    const check = join(dir, "check.ts");
    const original = readFileSync(check, "utf8");
    // The unbroken copy must pass, or every break would look caught.
    if (run(["bun", "test", dir], tmp).exitCode !== 0) throw new Error("the relay tests fail on the unbroken checker");
    return breaks.map((b) => {
      const at = original.split(b.find).length - 1;
      if (at !== 1) return { name: b.name, caught: false, why: `its text is found ${at} times in check.ts, not once` };
      writeFileSync(check, original.replace(b.find, () => b.replace));
      // A broken copy that no longer loads would fail every test without testing anything.
      const loads = run(["bun", "-e", `await import(${JSON.stringify(check)})`], tmp);
      if (loads.exitCode !== 0) return { name: b.name, caught: false, why: `the broken copy does not load: ${loads.stderr.toString().trim().split("\n")[0]}` };
      const caught = run(["bun", "test", dir], tmp).exitCode !== 0;
      writeFileSync(check, original);
      return { name: b.name, caught, why: caught ? undefined : "every test still passes" };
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
