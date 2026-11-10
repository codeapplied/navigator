// The Navigator browser window's saved screens (#794) stay easy to read: each
// scores at least 60 on Flesch reading ease (plain English), counted over the
// rows and footer, not the title. A rough bar, not a guarantee: the job
// seeker's cold read of the real screens is the test that counts.
import { test, expect } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";

const dir = `${import.meta.dir}/screens`;

function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, "");
  if (!w) return 0;
  const groups = w.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "").replace(/^y/, "").match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function readingEase(text: string): number {
  const sentences = text.split(/[.!?:;]+(?:\s|$)/).filter((s) => /[a-z]/i.test(s));
  const words = text.split(/\s+/).filter((w) => /[a-z]/i.test(w));
  const syl = words.reduce((n, w) => n + syllables(w), 0);
  return 206.835 - 1.015 * (words.length / sentences.length) - 84.6 * (syl / words.length);
}

// The words a person reads: the row names and marks are labels, not prose.
function prose(screen: string): string {
  return screen
    .split("\n")
    .slice(1)
    .map((l) => l.replace(/^ {2}(Chrome|Link to VM|Pages)\s+(OK|!!|\.\.)\s+/, "").trim())
    .filter(Boolean)
    .join(" ");
}

const screens = readdirSync(dir).filter((f) => f.endsWith(".txt"));

test("there are saved screens", () => {
  expect(screens.length).toBeGreaterThan(10);
});

for (const f of screens) {
  test(`${f} reads as plain English`, () => {
    expect(readingEase(prose(readFileSync(`${dir}/${f}`, "utf8")))).toBeGreaterThanOrEqual(60);
  });
}
