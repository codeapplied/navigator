import { describe, expect, test } from "bun:test";
import { atLimit, hitsIn, report, resetAt } from "./limit-replay.ts";

const user = (ts: string, content: any, extra = {}) => ({ type: "user", timestamp: ts, message: { content }, ...extra });
const said = (ts: string, t: string) => ({ type: "assistant", timestamp: ts, message: { content: [{ type: "text", text: t }] } });
const limit = (ts: string, reset = "2:30pm") => ({ type: "assistant", timestamp: ts, isApiErrorMessage: true, error: "rate_limit", message: { content: [{ type: "text", text: `You've hit your session limit · resets ${reset} (Asia/Kolkata)` }] } });
const AUTO_TEXT = "Your claude.ai usage limit has reset. Continue the task you were working on when the limit was reached; do not repeat work that is already complete.";

describe("resetAt", () => {
  test("a reset later the same IST day", () => {
    expect(new Date(resetAt(Date.parse("2026-11-10T08:46:00Z"), "2:30pm")).toISOString()).toBe("2026-11-10T09:00:00.000Z");
  });
  test("a reset past midnight rolls to the next day", () => {
    expect(new Date(resetAt(Date.parse("2026-10-31T17:27:00Z"), "1:30am")).toISOString()).toBe("2026-10-31T20:00:00.000Z");
  });
});

describe("atLimit", () => {
  const hit = [user("2026-11-10T08:40:00Z", "go"), limit("2026-11-10T08:46:00Z"), { type: "last-prompt" }];
  test("waiting until the reset (2:30pm IST = 09:00Z) plus slack", () => {
    expect(atLimit(hit, Date.parse("2026-11-10T09:02:00Z"))).toEqual({ reset: "2:30pm (Asia/Kolkata)", passed: false });
  });
  test("passed once the reset and slack are behind", () => {
    expect(atLimit(hit, Date.parse("2026-11-10T09:06:00Z"))?.passed).toBe(true);
  });
  test("a chat that carried on is not at the limit", () => {
    expect(atLimit([...hit, user("2026-11-10T09:01:00Z", "Your claude.ai usage limit has reset. Continue the task", { isMeta: true })])).toBeNull();
  });
});

describe("hitsIn", () => {
  test("Claude quoting a limit line is no hit", () => {
    expect(hitsIn("c", [user("2026-11-10T08:00:00Z", "go"), said("2026-11-10T08:01:00Z", "hit your session limit · resets 2:30pm")])).toEqual([]);
  });

  test("the job seeker restarting it after the reset", () => {
    const [h] = hitsIn("c", [user("2026-11-10T08:40:00Z", "go"), limit("2026-11-10T08:46:00Z"), user("2026-11-10T09:15:00Z", "continue")]);
    expect(h.who).toBe("job seeker");
    expect(h.state).toBe("turn start (after the job seeker's prompt)");
    expect(report([h], false)).toContain("median 15 min after reset");
  });

  test("Claude Code's auto-continue writes the next line", () => {
    const [h] = hitsIn("c", [
      user("2026-11-10T08:40:00Z", "go"),
      said("2026-11-10T08:41:00Z", "running"),
      user("2026-11-10T08:42:00Z", [{ type: "tool_result", content: "ok" }]),
      limit("2026-11-10T08:46:00Z"),
      user("2026-11-10T09:01:00Z", AUTO_TEXT, { isMeta: true }),
    ]);
    expect(h.who).toBe("auto-continue");
    expect(h.state).toBe("mid-turn (after a tool result)");
  });

  test("a turn a background notice started, with a job still running, and nobody back yet", () => {
    const [h] = hitsIn("c", [
      user("2026-11-10T08:30:00Z", [{ type: "tool_result", content: "Command running in background with ID: b1. Output is being written to: x" }]),
      user("2026-11-10T08:31:00Z", [{ type: "tool_result", content: "Command running in background with ID: b2." }]),
      user("2026-11-10T08:40:00Z", "<task-notification><task-id>b1</task-id> done</task-notification>"),
      limit("2026-11-10T08:46:00Z"),
    ]);
    expect(h.state).toBe("turn start (after a background job's notice), 1 background job running");
    expect(h.who).toBe("nobody yet");
    expect(report([h], true)).toContain("| none | nobody yet |");
  });

  test("a hit before --since is left out", () => {
    expect(hitsIn("c", [limit("2026-11-01T08:46:00Z")], Date.parse("2026-11-05T00:00:00Z"))).toEqual([]);
  });
});
