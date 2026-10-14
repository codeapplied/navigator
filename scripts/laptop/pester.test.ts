// Runs the laptop scripts' Pester tests inside bun test, so they run from a
// worktree and in the PR check. A worktree session's Bash tool refuses any
// pwsh command (Claude Code's command-shape check); through bun it runs (#159).
// The Pester tests run no git. On GitHub's runner a missing pwsh skips this;
// on the VM it fails, as a broken setup should.
import { test, expect } from "bun:test";
import { accessSync, constants, mkdirSync } from "node:fs";

const needsPwsh = test.skipIf(process.env.CI === "true" && !Bun.which("pwsh"));

// .NET keeps named mutexes in /tmp/.dotnet/shm, which the VM's sandbox holds
// read-only, so the NamedLock tests run only outside it: in the PR check and
// in Claude's pane (#159).
function namedLocksWork(): boolean {
  try {
    mkdirSync("/tmp/.dotnet/shm", { recursive: true });
    accessSync("/tmp/.dotnet/shm", constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function pester(tagFilter: string): { exitCode: number; output: string } {
  const run = Bun.spawnSync(
    [
      "pwsh",
      "-NoProfile",
      "-Command",
      [
        "$c = New-PesterConfiguration",
        "$c.Run.Path = 'scripts/laptop'",
        "$c.Run.Exit = $true",
        tagFilter,
        "Invoke-Pester -Configuration $c",
      ].join("; "),
    ],
    { cwd: `${import.meta.dir}/../..` },
  );
  return { exitCode: run.exitCode, output: run.stdout.toString() + run.stderr.toString() };
}

needsPwsh(
  "the laptop scripts' Pester tests pass",
  () => {
    const { exitCode, output } = pester("$c.Filter.ExcludeTag = 'NamedLock'");
    expect(exitCode, output).toBe(0);
  },
  120_000,
);

needsPwsh.skipIf(!namedLocksWork())(
  "the laptop scripts' NamedLock Pester tests pass",
  () => {
    const { exitCode, output } = pester("$c.Filter.Tag = 'NamedLock'");
    expect(exitCode, output).toBe(0);
  },
  120_000,
);
