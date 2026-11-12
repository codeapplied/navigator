import { test, expect } from "bun:test";
import { section, decisionsInForce, meaning, render, type Brief, type Comment } from "./issue-brief.ts";

const body = [
  "**Why**", "", "> quote", "",
  "**Done when**", "", "- [ ] a", "",
  "**Decisions**", "",
  "| ID | Decision | Status | Who, when |", "|---|---|---|---|",
  "| D1 | first | in force | me |",
  "| D2 | second | superseded by D3 | me |",
  "| D3 | third | in force | Claude |", "",
  "**Handover**", "", "Not started.", "Start with box 1.", "",
  "**Not included**", "", "- x",
].join("\n");

const c = (b: string): Comment => ({ author: "a", at: "2026-11-12T00:00:00Z", body: b });

test("section runs from its label to the next bold label, and is empty when absent", () => {
  expect(section(body, "Handover")).toBe("Not started.\nStart with box 1.");
  expect(section(body, "Why")).toBe("> quote");
  expect(section(body, "Result")).toBe("");
});

test("decisions in force: only rows with Status exactly 'in force', header and superseded rows dropped", () => {
  expect(decisionsInForce(body)).toEqual(["D1 | first | in force | me", "D3 | third | in force | Claude"]);
  expect(decisionsInForce("**Why**\n\nno table")).toEqual([]);
  // before #855: no Status column, every row counts
  const old = "**Decisions**\n\n| # | Decision | Who, when |\n|---|---|---|\n| 1 | a | me |\n| 2 | b | me |";
  expect(decisionsInForce(old)).toEqual(["1 | a | me", "2 | b | me"]);
});

test("meaning is the body, unless an older issue's rewrite comment is newer than any body rewrite", () => {
  expect(meaning("b", [c("hi")])).toEqual({ text: "b", from: "body" });
  const r = meaning("b", [c("x"), c("## Rewrite of the issue above\nnew"), c("y")]);
  expect(r.text).toContain("new");
  expect(r.from).toContain("Rewrite");
  expect(meaning("b", [c("Rewrite of the issue above"), c("body updated (start check agreed 2026-11-12)")]).from).toBe("body");
  // the newest rewrite wins
  expect(meaning("b", [c("Rewrite of the issue above\none"), c("Rewrite of the issue above\ntwo")]).text).toContain("two");
});

const brief = (o: Partial<Brief> = {}): Brief => ({
  number: 383, title: "t", state: "OPEN", labels: ["setup"], milestone: null,
  meaning: { text: "BODY", from: "body" }, decisions: ["D1 | x | in force | me"], handover: "H",
  comments: [c("first"), c("second")], blockers: [], claims: [], board: { status: "In progress", track: "Setup", size: "S", priority: "" },
  parent: { number: 830, title: "p", decisions: ["D2 | y | in force | me"], order: [{ number: 855, state: "closed" }, { number: 383, state: "open" }, { number: 839, state: "open" }] },
  ...o,
});

test("render shows blockers, board, the place in the parent's order and both Decision sets", () => {
  const out = render(brief({ blockers: [{ number: 9, open: true }, { number: 8, open: false }] }));
  expect(out).toContain("blockers: 2 (open: #9)");
  expect(out).toContain("board: status In progress · Track Setup · Size S · Priority -");
  expect(out).toContain("place 2 of 3 in its sub-issue order: #855✓ #383 #839");
  expect(out).toContain("## Decisions in force (own, by ID)\nD1 | x | in force | me");
  expect(out).toContain("## Decisions in force (parent #830)\nD2 | y | in force | me");
  expect(out.indexOf("first")).toBeLessThan(out.indexOf("second"));
});

test("render handles no parent, no blockers, nothing on the board", () => {
  const out = render(brief({ parent: null, decisions: [], handover: "", board: { status: "", track: "", size: "", priority: "" } }));
  expect(out).toContain("blockers: none");
  expect(out).toContain("board: status not on board");
  expect(out).toContain("claim: none");
  expect(out).toContain("parent: none");
  expect(out).toContain("## Handover\nnone");
});

test("render shows the claim: the open PR on the issue (#938)", () => {
  const out = render(brief({ claims: [{ issue: 1, pr: 950, branch: "issue-1-x", draft: true, since: "2026-11-12T06:00:00Z" }] }));
  expect(out).toContain("claim: PR #950 (draft) on issue-1-x, since 2026-11-12T06:00:00Z");
});
