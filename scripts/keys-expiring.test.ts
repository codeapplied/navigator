import { test, expect } from "bun:test";
import { istDate, keysExpiring, setExpires, VM_SETUP } from "./keys-expiring";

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

// The GitHub key (2027-04-10) is gone: #856 deleted it, and a date left in the doc would tell the job seeker to renew it.
test("the real doc holds the board key's date checked on GitHub 2026-10-14, and the Gmail sign-in", async () => {
  const keys = keysExpiring(await Bun.file(VM_SETUP).text(), at("2030-01-01T00:00:00Z"));
  expect(keys.map((k) => k.expires).sort()).toEqual(["2026-11-09", "2027-10-04"]);
});

test("the Gmail sign-in warns 2 days ahead, other keys keep 30 (#741)", () => {
  const doc = `${DOC}\n- **Gmail sign-in**: token, **expires 2026-11-09**.`;
  expect(keysExpiring(doc, at("2026-11-07T06:00:00Z")).map((k) => [k.name, k.days])).toEqual([["Gmail sign-in", 2]]);
  expect(keysExpiring(doc, at("2026-11-06T06:00:00Z"))).toEqual([]);
});

test("setExpires rewrites only the named key's date, and refuses a missing line", () => {
  const doc = "- **Gmail sign-in**: x **expires 2026-11-09**.\n- **GitHub key**: **expires 2027-04-10**";
  expect(setExpires(doc, "Gmail sign-in", "2026-11-16")).toBe("- **Gmail sign-in**: x **expires 2026-11-16**.\n- **GitHub key**: **expires 2027-04-10**");
  expect(() => setExpires(doc, "Nope", "2026-11-16")).toThrow("Nope");
});

test("istDate adds days to the IST calendar day", () => {
  expect(istDate(at("2026-11-02T19:00:00Z"), 7)).toBe("2026-11-10");
  expect(istDate(at("2026-11-02T10:00:00Z"), 7)).toBe("2026-11-09");
});
