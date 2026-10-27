// Tests for scripts/capture/capture.ts: the Capture page (#238).
import { test, expect } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { type Card, type Item, KINDS, keepScreenshots, planOf, renderCapturePage } from "./capture";

const cards: Card[] = [
  { n: 1, kind: "story", text: "I ran the weekly <report>" },
  { n: 2, kind: "idea", text: "A jot word" },
  { n: 3, kind: "unsure", text: "hmm" },
];

test("every kind has a place; page has a card per item, OK all, Send and no write before Send", () => {
  expect(KINDS.map((k) => k.kind)).toEqual(["story", "idea", "pain", "question", "critique", "unsure"]);
  const html = renderCapturePage(cards, "t1");
  expect(html.match(/class="card card-border/g)?.length).toBe(3);
  expect(html).toContain("OK all");
  expect(html).toContain("tracked-batch");
  expect(html).toContain("I ran the weekly &lt;report&gt;");
  expect(html).not.toContain("<report>");
});

test("each card has a Clear button that undoes OK or Drop", () => {
  expect(renderCapturePage(cards, "t1").match(/class="btn btn-ghost btn-xs clear"/g)?.length).toBe(3);
});

test("the page carries the This annoys me button", () => {
  expect(renderCapturePage(cards, "t1")).toContain("annoys-btn");
  expect(renderCapturePage(cards, "t1", [])).toContain("annoys-btn");
});

test("the receipt page is read-only and shows where each card went", () => {
  const html = renderCapturePage(cards, "t1", [{ n: 1, went: "Portfolio chunk 7" }, { n: 2, went: "dropped" }]);
  expect(html).toContain("Portfolio chunk 7");
  expect(html).toContain("dropped");
  expect(html).toContain("left out");
  expect(html).not.toContain("send-btn");
});

test("plan routes by kind and lists the drops", () => {
  const items: Item[] = [
    { n: 2, kind: "pain", text: " slow ", action: "ok" },
    { n: 1, kind: "story", text: "story", action: "ok" },
    { n: 3, kind: "critique", text: "x", action: "drop" },
  ];
  const p = planOf(items);
  expect(p.routed.map((r) => [r.n, r.place.split(",")[0]])).toEqual([[1, "Portfolio"], [2, "catch tray"]]);
  expect(p.routed[1].text).toBe("slow");
  expect(p.dropped).toEqual([3]);
});

test("OK on an unsure card is refused; a dropped unsure card is fine", () => {
  expect(() => planOf([{ n: 1, kind: "unsure", text: "x", action: "ok" }])).toThrow("still unsure");
  expect(planOf([{ n: 1, kind: "unsure", text: "x", action: "drop" }]).dropped).toEqual([1]);
});

test("an OK'd card's screenshot is copied and named; a dropped card's is not kept", () => {
  const dir = mkdtempSync(join(tmpdir(), "cap-"));
  const shot = join(dir, "a.png");
  const gone = join(dir, "b.png");
  writeFileSync(shot, "png");
  writeFileSync(gone, "png");
  const out = join(dir, "captures");
  const plan = planOf([
    { n: 1, kind: "idea", text: "i", action: "ok", screenshot: shot },
    { n: 2, kind: "idea", text: "j", action: "drop", screenshot: gone },
  ]);
  const kept = keepScreenshots(plan, out, "S");
  expect(kept[0].screenshot).toBe(join(out, "S-card1-a.png"));
  expect(readdirSync(out)).toEqual(["S-card1-a.png"]);
  expect(existsSync(kept[0].screenshot!)).toBe(true);
});

test("a missing screenshot file stops the apply", () => {
  const plan = planOf([{ n: 1, kind: "idea", text: "i", action: "ok", screenshot: "/nope/x.png" }]);
  expect(() => keepScreenshots(plan, join(tmpdir(), "cap-none"), "S")).toThrow("not found");
});
