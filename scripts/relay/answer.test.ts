import { describe, expect, test } from "bun:test";
import { readAnswer, useAnswer, type Deps } from "./answer.ts";
import { usedMarker } from "./check.ts";
import { FP, ID, NOW, bot, comment, live } from "./forgeries.ts";

// A fake GitHub holding one record; each read returns a fresh copy of what is on it at that moment.
function fakeGitHub(record = live()) {
  const calls: string[] = [];
  const deps: Deps = {
    read: () => { calls.push("read"); return structuredClone(record); },
    post: (_, body) => { calls.push("post"); return comment(record, body, { author: bot(), at: "2026-11-08T11:00:00Z" }).databaseId; },
    now: () => new Date(NOW),
  };
  return { record, calls, deps };
}

describe("readAnswer reads GitHub on every call", () => {
  test("two calls, two reads: an answer changed in between is seen", () => {
    const gh = fakeGitHub();
    expect(readAnswer(852, ID, FP, gh.deps).ok).toBe(true);
    comment(gh.record, usedMarker(ID), { author: bot() });
    expect(readAnswer(852, ID, FP, gh.deps)).toMatchObject({ ok: false, reason: `${ID} was already acted on` });
    expect(gh.calls).toEqual(["read", "read"]);
  });

  test("GitHub unreachable: a refusal", () => {
    const gh = fakeGitHub();
    gh.deps.read = () => { throw new Error("HTTP 502"); };
    expect(readAnswer(852, ID, FP, gh.deps)).toMatchObject({ ok: false, reason: "GitHub could not be read: HTTP 502" });
  });
});

describe("useAnswer spends the question, then acts once", () => {
  test("read, check, post the marker, read it back, act", async () => {
    const gh = fakeGitHub();
    const acted: string[] = [];
    const out = await useAnswer(852, ID, FP, (v) => { acted.push(v.id); return "merged"; }, gh.deps);
    expect(out.result).toBe("merged");
    expect(acted).toEqual([ID]);
    expect(gh.calls).toEqual(["read", "post", "read"]);
  });

  test("the same yes again is refused, and nothing acts", async () => {
    const gh = fakeGitHub();
    await useAnswer(852, ID, FP, () => 1, gh.deps);
    let acted = false;
    const out = await useAnswer(852, ID, FP, () => { acted = true; }, gh.deps);
    expect(out.verdict).toMatchObject({ ok: false, reason: `${ID} was already acted on` });
    expect(acted).toBe(false);
  });

  test("another chat's marker landed first: this one does not act", async () => {
    const gh = fakeGitHub();
    const post = gh.deps.post;
    gh.deps.post = (issue, body) => { comment(gh.record, body, { author: bot(), at: "2026-11-08T10:59:00Z" }); return post(issue, body); };
    let acted = false;
    const out = await useAnswer(852, ID, FP, () => { acted = true; }, gh.deps);
    expect(out.verdict.ok).toBe(false);
    expect(acted).toBe(false);
  });

  test("a refused answer posts nothing", async () => {
    const gh = fakeGitHub();
    const out = await useAnswer(852, ID, "0".repeat(64), () => 1, gh.deps);
    expect(out.verdict.ok).toBe(false);
    expect(gh.calls).toEqual(["read"]);
  });
});
