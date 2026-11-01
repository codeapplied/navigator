import { expect, test } from "bun:test";
import { check } from "./deal-breakers";

// The 3 past skips for years of experience, with the skip_reason line as the posting line.
test.each([
  ["MillerKnoll", "Requires minimum 4 years of related experience"],
  ["GenTwo", "Requires 3-5 years of experience"],
  ["Datadog", "Requires 2-4+ years experience in GTM strategy & operations, consulting, banking or analytics"],
])("%s years ask comes out as skip", (_c, line) => {
  const r = check(`About us\n${line}\nBenefits`, "india");
  expect(r.verdict).toBe("skip");
  expect(r.hits[0].line).toBe(line);
});

test("range starting at 1 flags", () => {
  expect(check("1-3 years of experience", "india").verdict).toBe("flag");
});

test("0-1 years passes", () => {
  expect(check("0-1 years of experience", "india").verdict).toBe("pass");
});

test("company age is not a years ask", () => {
  expect(check("We have 10 years of experience in fintech.", "india").verdict).toBe("pass");
});

test("years not about experience are ignored", () => {
  expect(check("We have been in business for 10 years.", "india").verdict).toBe("pass");
});

test("visa: flagged abroad, never a skip, even when the posting says no sponsorship", () => {
  const r = check("We do not offer visa sponsorship.", "international");
  expect(r.verdict).toBe("flag");
  expect(r.hits[0].rule).toBe("visa");
  expect(r.hits[0].line).toContain("sponsorship");
});

test("visa: flagged abroad when the posting says nothing", () => {
  expect(check("Remote role.", "international").hits[0].rule).toBe("visa");
});

test("visa: not checked for India", () => {
  expect(check("No sponsorship.", "india").verdict).toBe("pass");
});

test("pay: top under 12 LPA flags in India, 10 abroad", () => {
  expect(check("Salary 6-10 LPA", "india").hits[0].rule).toBe("pay");
  expect(check("Salary 8-11 LPA", "india").verdict).toBe("flag");
  expect(check("Salary 8-12 LPA", "india").verdict).toBe("pass");
  expect(check("Salary 9 LPA", "international").hits.some((h) => h.rule === "pay")).toBe(true);
});

test("a skip beats a flag", () => {
  expect(check("3+ years experience. Salary 5 LPA", "india").verdict).toBe("skip");
});
