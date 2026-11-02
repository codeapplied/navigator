import { test, expect } from "bun:test";
import { checkOk, checkRecipient, draftCode, parseSendArgs, preview, type Draft } from "./send-gate";

const d: Draft = { from: "job@outlook.in", to: "me@example.com", subject: "Test", body: "Hello\nthere" };

test("the code is stable for the same draft and changes with any field", () => {
  expect(draftCode(d)).toBe(draftCode({ ...d }));
  for (const k of ["from", "to", "subject", "body"] as const) expect(draftCode({ ...d, [k]: d[k] + "x" })).not.toBe(draftCode(d));
});

test("checkOk refuses a missing code and a code for other text, and accepts the matching one", () => {
  expect(() => checkOk(d, undefined)).toThrow("no --ok");
  expect(() => checkOk({ ...d, body: "changed" }, draftCode(d))).toThrow("different text");
  expect(() => checkOk(d, draftCode(d))).not.toThrow();
});

test("the preview shows the exact text and the code, and says nothing is sent", () => {
  const p = preview(d);
  expect(p).toContain("From:    job@outlook.in");
  expect(p).toContain("Hello\nthere");
  expect(p).toContain(`--ok ${draftCode(d)}`);
  expect(p).toContain("Nothing is sent yet");
});

test("one plain recipient only", () => {
  expect(checkRecipient("a@b.co")).toBe("a@b.co");
  for (const bad of ["a@b.co,c@d.co", "a@b.co; c@d.co", "a b@c.co", "nope"]) expect(() => checkRecipient(bad)).toThrow();
});

test("parseSendArgs needs --to, --subject and --body-file; --ok is optional", () => {
  expect(parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt"])).toEqual({ to: "a@b.co", subject: "S", bodyFile: "f.txt", ok: undefined });
  expect(parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt", "--ok", "abc"]).ok).toBe("abc");
  expect(() => parseSendArgs(["--to", "a@b.co"])).toThrow("usage");
});
