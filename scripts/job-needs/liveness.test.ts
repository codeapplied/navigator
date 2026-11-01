// Tests for scripts/job-needs/liveness.ts: the still-open check (#688).
import { test, expect } from "bun:test";
import { checkFeed, checkPageText, feedFor, type Fetcher } from "./liveness";

const answer = (status: number, body: unknown = {}): Fetcher => async () => ({ status, json: async () => body });

test("feedFor maps each supported site to its feed", () => {
  expect(feedFor("https://boards.greenhouse.io/acme/jobs/123")?.url).toBe("https://boards-api.greenhouse.io/v1/boards/acme/jobs/123");
  expect(feedFor("https://jobs.lever.co/acme/abc-def")?.url).toBe("https://api.lever.co/v0/postings/acme/abc-def");
  expect(feedFor("https://jobs.ashbyhq.com/acme/uuid-1")?.url).toBe("https://api.ashbyhq.com/posting-api/job-board/acme");
  expect(feedFor("https://millerknoll.wd5.myworkdayjobs.com/en-US/External/job/Zeeland/Dev_R1")?.url).toBe(
    "https://millerknoll.wd5.myworkdayjobs.com/wday/cxs/millerknoll/External/job/Zeeland/Dev_R1",
  );
  expect(feedFor("https://careers.example.com/jobs/1")).toBeNull();
});

test("an open feed posting is open, a 404 is closed, other answers are unknown", async () => {
  const url = "https://jobs.lever.co/acme/abc";
  expect((await checkFeed(url, answer(200))).status).toBe("open");
  expect((await checkFeed(url, answer(404))).status).toBe("closed");
  expect((await checkFeed(url, answer(500))).status).toBe("unknown");
  expect((await checkFeed(url, async () => { throw new Error("down"); })).status).toBe("unknown");
});

test("ashby is open only while the board lists the id", async () => {
  const url = "https://jobs.ashbyhq.com/acme/uuid-1";
  expect((await checkFeed(url, answer(200, { jobs: [{ id: "uuid-1" }] }))).status).toBe("open");
  expect((await checkFeed(url, answer(200, { jobs: [{ id: "other" }] }))).status).toBe("closed");
});

test("a site with no feed is unknown, to be read in the browser", async () => {
  const r = await checkFeed("https://careers.example.com/jobs/1", answer(200));
  expect(r).toMatchObject({ status: "unknown", via: "none" });
});

test("sample open page reads open", () => {
  expect(checkPageText("Senior Engineer\nRemote\nResponsibilities...\nApply now").status).toBe("open");
});

test("sample closed page reads closed with the phrase as evidence", () => {
  const r = checkPageText("Senior Engineer\nSorry, this role is no longer accepting applications.");
  expect(r.status).toBe("closed");
  expect(r.evidence).toContain("no longer accepting applications");
});

test("a page with neither signal is unknown", () => {
  expect(checkPageText("Loading...").status).toBe("unknown");
});

test("vague phrases on a live page do not mark it closed", () => {
  expect(checkPageText("Engineer. This benefit is no longer available to contractors. Page not found? Apply now").status).toBe("open");
});
