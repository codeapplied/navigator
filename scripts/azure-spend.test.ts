import { test, expect } from "bun:test";
import { spendLine, type Budget } from "./azure-spend";

const b = (amount: number, spent: number, timeGrain = "Monthly"): Budget => ({ name: "navigator-monthly", properties: { amount, timeGrain, currentSpend: { amount: spent, unit: "INR" } } });

test("spend over the budget says the budget is in the billing currency", () => {
  const line = spendLine([b(16, 1911.486)]);
  expect(line).toStartWith("Azure: ₹1,911 spent this month of a ₹16 budget (navigator-monthly, 11947%)");
  expect(line).toContain("billing currency (INR)");
});

test("spend under 80% is the plain line", () => {
  expect(spendLine([b(2000, 500)])).toBe("Azure: ₹500 spent this month of a ₹2,000 budget (navigator-monthly, 25%)");
});

test("the monthly budget is picked over an annual one; none gives a next step", () => {
  expect(spendLine([b(100, 1911, "Annually"), b(2000, 500)])).toContain("₹2,000");
  expect(spendLine([b(100, 1911, "Annually")])).toStartWith("Azure: no monthly budget");
});
