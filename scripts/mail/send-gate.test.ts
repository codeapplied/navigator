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

// Cc and an HTML part (#1187): only the job seeker's own two alumni addresses may be Cc'd.
import { ALLOWED_CC, checkCc } from "./send-gate";

test("checkCc takes only the two own addresses, lower-cased, no repeats", () => {
  expect(checkCc(ALLOWED_CC.join(", "))).toEqual(ALLOWED_CC);
  expect(checkCc(ALLOWED_CC[0].toUpperCase())).toEqual([ALLOWED_CC[0]]);
  for (const bad of ["boss@example.com", `${ALLOWED_CC[0]},boss@example.com`, `${ALLOWED_CC[0]},${ALLOWED_CC[0]}`, "", " , "]) expect(() => checkCc(bad)).toThrow();
});

test("the code changes with the Cc and with the HTML, and stays the old code without them", () => {
  const base = draftCode(d);
  expect(draftCode({ ...d, cc: [ALLOWED_CC[0]] })).not.toBe(base);
  expect(draftCode({ ...d, cc: [ALLOWED_CC[0]] })).not.toBe(draftCode({ ...d, cc: ALLOWED_CC }));
  expect(draftCode({ ...d, html: "<p>a</p>" })).not.toBe(base);
  expect(draftCode({ ...d, html: "<p>a</p>" })).not.toBe(draftCode({ ...d, html: "<p>b</p>" }));
  expect(draftCode({ ...d, cc: [] })).toBe(base);
});

test("the preview lists the Cc and every link in the HTML", () => {
  const p = preview({ ...d, cc: ALLOWED_CC, html: '<p><a href="https://example.com/x">X</a> <a href=\'https://wa.me/1\'>W</a></p>' });
  expect(p).toContain(`Cc:      ${ALLOWED_CC.join(", ")}`);
  expect(p).toContain("https://example.com/x | https://wa.me/1");
});

test("parseSendArgs reads --cc through the allowlist and --html-file", () => {
  const a = parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt", "--cc", ALLOWED_CC.join(","), "--html-file", "f.html"]);
  expect(a.cc).toEqual(ALLOWED_CC);
  expect(a.htmlFile).toBe("f.html");
  expect(() => parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt", "--cc", "x@y.co"])).toThrow("alumni");
});
