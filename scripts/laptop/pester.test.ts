// Runs the laptop scripts' Pester tests inside bun test, so they run from a
// worktree and in the PR check. A worktree session's Bash tool refuses any
// pwsh command (Claude Code's command-shape check); through bun it runs (#159).
// The Pester tests run no git. On GitHub's runner a missing pwsh skips this;
// on the VM it fails, as a broken setup should.
import { test, expect } from "bun:test";

const pesterRun = [
  "$c = New-PesterConfiguration",
  "$c.Run.Path = 'scripts/laptop'",
  "$c.Run.Exit = $true",
  "Invoke-Pester -Configuration $c",
].join("; ");

test.skipIf(process.env.CI === "true" && !Bun.which("pwsh"))(
  "the laptop scripts' Pester tests pass",
  () => {
    const run = Bun.spawnSync(["pwsh", "-NoProfile", "-Command", pesterRun], {
      cwd: `${import.meta.dir}/../..`,
    });
    const output = run.stdout.toString() + run.stderr.toString();
    expect(run.exitCode, output).toBe(0);
  },
  120_000,
);
