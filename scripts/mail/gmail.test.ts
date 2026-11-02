import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { buildAuthUrl, challengeOf, codeFromRedirect, formatRows, newPending, parseEnv, REDIRECT, SCOPE } from "./gmail";

test("parseEnv reads KEY=value lines and keeps '=' inside a value", () => {
  expect(parseEnv("A=1\nB=x=y\n\nnoequals\n")).toEqual({ A: "1", B: "x=y" });
});

test("the sign-in link asks for gmail.modify only, offline, with a PKCE challenge that matches the verifier", () => {
  const p = newPending();
  const u = new URL(buildAuthUrl("cid", p));
  expect(u.searchParams.get("scope")).toBe(SCOPE);
  expect(SCOPE.endsWith("gmail.modify")).toBe(true);
  expect(u.searchParams.get("redirect_uri")).toBe(REDIRECT);
  expect(u.searchParams.get("access_type")).toBe("offline");
  expect(u.searchParams.get("state")).toBe(p.state);
  expect(u.searchParams.get("code_challenge")).toBe(createHash("sha256").update(p.verifier).digest("base64url"));
  expect(challengeOf(p.verifier)).toBe(u.searchParams.get("code_challenge")!);
});

test("codeFromRedirect returns the code when the state matches", () => {
  expect(codeFromRedirect(`${REDIRECT}/?state=s1&code=abc&scope=x\n`, "s1")).toBe("abc");
});

test("codeFromRedirect refuses another sign-in's state, a refusal and a missing code", () => {
  expect(() => codeFromRedirect(`${REDIRECT}/?state=other&code=abc`, "s1")).toThrow("state differs");
  expect(() => codeFromRedirect(`${REDIRECT}/?error=access_denied&state=s1`, "s1")).toThrow("access_denied");
  expect(() => codeFromRedirect(`${REDIRECT}/?state=s1`, "s1")).toThrow("no code");
});

test("formatRows prints IST and keeps each mail on one line", () => {
  const out = formatRows([{ date: "Mon, 02 Nov 2026 12:00:00 +0000", from: "A <a@x.com>", subject: "Hi\nthere\tfriend" }]);
  expect(out).toBe("2 Nov 2026, 17:30 IST | A <a@x.com> | Hi there friend");
});

test("formatRows keeps an unreadable date as text", () => {
  expect(formatRows([{ date: "not a date", from: "f", subject: "s" }])).toBe("not a date | f | s");
});

test("codeFromRedirect accepts the quoted string the browser tool saves", () => {
  expect(codeFromRedirect(`"${REDIRECT}/?state=s1&code=abc"\n`, "s1")).toBe("abc");
});
