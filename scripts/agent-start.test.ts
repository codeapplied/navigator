// #1426: every navigator agent starts without the always-read files; its start size only warns (#1311 D1).
import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { AGENTS_DIR, agentNames, firstTurnTokens, hasOmitFlag, newestRuns, WARN_TOKENS } from "./agent-start.ts";

describe("agent start (#1426)", () => {
  test("every agent file sets omitClaudeMd: true in its frontmatter", () => {
    const names = agentNames();
    expect(names.length).toBeGreaterThan(0);
    const missing = names.filter((n) => !hasOmitFlag(readFileSync(join(AGENTS_DIR, `${n}.md`), "utf8")));
    expect(missing).toEqual([]);
  });

  test("the flag counts only in the frontmatter, set to true", () => {
    expect(hasOmitFlag("---\nname: a\nomitClaudeMd: true\n---\nbody\n")).toBe(true);
    expect(hasOmitFlag("---\r\nname: a\r\nomitClaudeMd: true\r\n---\r\nbody\r\n")).toBe(true);
    expect(hasOmitFlag("---\nname: a\nomitClaudeMd: false\n---\n")).toBe(false);
    expect(hasOmitFlag("---\nname: a\n---\nomitClaudeMd: true\n")).toBe(false);
    expect(hasOmitFlag("omitClaudeMd: true\n")).toBe(false);
  });

  test("first-turn tokens add new, cache-write and cache-read input; a cut-off line is skipped", () => {
    // Shape of a real saved run (2026-12-30, PR #1424 fix finder): user brief, then the first assistant turn.
    const run = [
      JSON.stringify({ type: "user", message: { content: "review: PR #1424 head e29b0b1" } }),
      '{"type":"assistant","mess', // half-written
      JSON.stringify({ type: "assistant", message: { usage: { input_tokens: 2, cache_creation_input_tokens: 22621, cache_read_input_tokens: 0, output_tokens: 137 } } }),
      JSON.stringify({ type: "assistant", message: { usage: { input_tokens: 5, cache_creation_input_tokens: 900, cache_read_input_tokens: 22623 } } }),
    ].join("\n");
    expect(firstTurnTokens(run)).toBe(22623);
    expect(firstTurnTokens("")).toBeNull();
  });

  test("start size above the mark warns, never fails (#1311 D1)", () => {
    const names = agentNames();
    for (const [n, run] of newestRuns(names)) {
      const t = firstTurnTokens(readFileSync(run.file, "utf8"));
      if (t != null && t > WARN_TOKENS) console.warn(`⚠ agent start: ${n} started at ${t} tokens, above ${WARN_TOKENS} (${run.file})`);
    }
    expect(true).toBe(true);
  });
});
