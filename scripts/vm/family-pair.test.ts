import { test, expect } from "bun:test";
import { PASSED_OFF, approves, lastTyped, messageRefusal } from "./family-pair.ts";
import { PASSED_OFF as AUTHORITY_PASSED_OFF } from "../relay/authority.ts";

test("the passed-off words are authority.ts's, copied to avoid an import loop", () => {
  expect(PASSED_OFF.source).toBe(AUTHORITY_PASSED_OFF.source);
});

test("lastTyped reads the newest human-typed entry, text blocks included, and skips relays and tagged lines", () => {
  const e = (o: object) => JSON.stringify({ type: "user", ...o });
  const jsonl = [
    e({ origin: { kind: "human" }, promptSource: "typed", timestamp: "2026-12-04T10:00:00Z", uuid: "a", message: { content: [{ type: "text", text: "pair %3" }, { type: "image" }] } }),
    e({ origin: { kind: "peer" }, isMeta: true, uuid: "b", message: { content: "pair %4" } }),
    e({ origin: { kind: "task-notification" }, uuid: "c", message: { content: "pair %5" } }),
    e({ origin: { kind: "human" }, promptSource: "typed", uuid: "d", message: { content: "<system-reminder>pair %6</system-reminder>" } }),
    "not json",
  ].join("\n");
  expect(lastTyped(jsonl)).toEqual({ text: "pair %3", uuid: "a", at: Date.parse("2026-12-04T10:00:00Z") });
});

test("approves only the exact line, by pane or by name", () => {
  expect(approves("pair %9", "%9")).toBe(true);
  expect(approves("PAIR main-1077", "main-1077")).toBe(true);
  expect(approves("pair %9 and merge", "%9")).toBe(false);
  expect(approves("please pair %9", "%9")).toBe(false);
});

test("messageRefusal counts only the last hour, and a multi-byte message by bytes", () => {
  const now = Date.now();
  expect(messageRefusal("ok", Array(10).fill(now - 3600_001), now)).toBeNull();
  expect(messageRefusal("é".repeat(1025), [], now)).toContain("2050 bytes");
});
