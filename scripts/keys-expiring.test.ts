import { test, expect } from "bun:test";
import { keysExpiring, VM_SETUP } from "./keys-expiring";

const DOC = [
  "- **GitHub key**: a token, created 2026-10-10, **expires 2027-04-10**. It reaches...",
  "  - Renew: ... then update **expires YYYY-MM-DD** above.",
  "- **Board key and `gh-project`**: a token, **expires 2027-10-04**.",
  "- **Public key and `gh-public`**: a token, **no expiry**.",
].join("\n");

const at = (iso: string) => new Date(iso);

test("a key 30 days out is listed, 31 days out is not", () => {
  expect(keysExpiring(DOC, at("2027-03-11T12:00:00Z"))).toEqual([{ name: "GitHub key", expires: "2027-04-10", days: 30 }]);
  expect(keysExpiring(DOC, at("2027-03-10T12:00:00Z"))).toEqual([]);
});

test("days count in IST: 19:00 UTC is already the next day", () => {
  expect(keysExpiring(DOC, at("2027-04-09T19:00:00Z"))[0].days).toBe(0);
  expect(keysExpiring(DOC, at("2027-04-09T18:00:00Z"))[0].days).toBe(1);
});

test("an expired key stays listed, soonest first", () => {
  expect(keysExpiring(DOC, at("2027-09-20T00:00:00Z")).map((k) => [k.name, k.days])).toEqual([
    ["GitHub key", -163],
    ["Board key and `gh-project`", 14],
  ]);
});

test("a key with no expiry and the renew step's placeholder are never listed", () => {
  const names = keysExpiring(DOC, at("2030-01-01T00:00:00Z")).map((k) => k.name);
  expect(names).not.toContain("Public key and `gh-public`");
  expect(names).toHaveLength(2);
});

test("the real doc holds the dates checked on GitHub 2026-10-14", async () => {
  const keys = keysExpiring(await Bun.file(VM_SETUP).text(), at("2030-01-01T00:00:00Z"));
  expect(keys.map((k) => k.expires).sort()).toEqual(["2027-04-10", "2027-10-04"]);
});
