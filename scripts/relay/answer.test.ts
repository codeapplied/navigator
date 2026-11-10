import { describe, expect, test } from "bun:test";
import { readAnswer, useAnswer, type Deps } from "./answer.ts";
import { usedMarker } from "./check.ts";
import { FP, ID, NOW, ORIGINAL, bot, comment, edit, jobSeeker, live, q, untick } from "./forgeries.ts";

const YES = `${ID}: ticked by the job seeker`;

// A fake GitHub holding one record; each read returns a fresh copy of what is on it at that moment, and the
// bot's edit of the question lands in its edit history the way GitHub saves it.
function fakeGitHub(record = live()) {
  const calls: string[] = [];
  let minute = 0;
  const deps: Deps = {
    read: () => { calls.push("read"); return structuredClone(record); },
    edit: (commentId, body) => {
      calls.push("edit");
      const c = record.data.repository.issue.comments.nodes.find((n: any) => n.databaseId === commentId);
      edit(c, body, bot(), `2026-11-08T11:${String(10 + minute++).padStart(2, "0")}:00Z`);
    },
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
    expect(readAnswer(852, ID, FP, gh.deps)).toMatchObject({ ok: false, id: ID, reason: "GitHub could not be read: HTTP 502" });
  });
});

describe("useAnswer spends the question, then acts once", () => {
  test("read, check, spend by editing the question, read it back, act", async () => {
    const gh = fakeGitHub();
    const acted: string[] = [];
    const out = await useAnswer(852, ID, FP, YES, (v) => { acted.push(v.id); return "merged"; }, gh.deps);
    expect(out.result).toBe("merged");
    expect(acted).toEqual([ID]);
    expect(gh.calls).toEqual(["read", "edit", "read"]);
  });

  test("the same yes again is refused, and nothing acts", async () => {
    const gh = fakeGitHub();
    await useAnswer(852, ID, FP, YES, () => 1, gh.deps);
    let acted = false;
    const out = await useAnswer(852, ID, FP, YES, () => { acted = true; }, gh.deps);
    expect(out.verdict.ok).toBe(false);
    expect(acted).toBe(false);
  });

  test("the spend can't be undone: putting the text back leaves the bot's edits in the history", async () => {
    const gh = fakeGitHub();
    await useAnswer(852, ID, FP, YES, () => 1, gh.deps);
    const c = q(gh.record);
    edit(c, c.userContentEdits.nodes[1].diff, bot(), "2026-11-08T11:30:00Z");
    expect(readAnswer(852, ID, FP, gh.deps)).toMatchObject({ ok: false, reason: `${ID} was already acted on` });
    // With no marker in any version, the bot's edits alone still refuse it.
    for (const v of c.userContentEdits.nodes) v.diff = v.diff.replace(/\n\n<!-- relay-used [^>]*-->/, "");
    expect(readAnswer(852, ID, FP, gh.deps)).toMatchObject({ ok: false, reason: `${ID} was edited by someone other than the job seeker` });
  });

  test("the spend can't be undone: deleting the spending edit leaves a deleted version", async () => {
    const gh = fakeGitHub();
    await useAnswer(852, ID, FP, YES, () => 1, gh.deps);
    const c = q(gh.record);
    c.userContentEdits.nodes[0].deletedAt = "2026-11-08T11:30:00Z";
    expect(readAnswer(852, ID, FP, gh.deps).ok).toBe(false);
  });

  test("another chat's spend landed first: this one does not act", async () => {
    const gh = fakeGitHub();
    const own = gh.deps.edit;
    gh.deps.edit = (commentId, body) => { own(commentId, `${q(gh.record).body}\n\n${usedMarker(ID, "the-other-chat")}`); own(commentId, body); };
    let acted = false;
    const out = await useAnswer(852, ID, FP, YES, () => { acted = true; }, gh.deps);
    expect(out.verdict).toMatchObject({ ok: false, reason: `${ID} was spent by another chat first, changed while it was spent, or its spend could not be read back` });
    expect(acted).toBe(false);
  });

  test("two spends saved in the same second can not be ordered: neither acts", async () => {
    const gh = fakeGitHub();
    gh.deps.edit = (_, body) => {
      const c = q(gh.record);
      edit(c, `${c.body}\n\n${usedMarker(ID, "the-other-chat")}`, bot(), "2026-11-08T11:20:00Z");
      edit(c, body, bot(), "2026-11-08T11:20:00Z");
    };
    let acted = false;
    const out = await useAnswer(852, ID, FP, YES, () => { acted = true; }, gh.deps);
    expect(out.verdict.ok).toBe(false);
    expect(acted).toBe(false);
  });

  test("the job seeker unticks between the check and the spend: nothing acts", async () => {
    const gh = fakeGitHub();
    const own = gh.deps.edit;
    gh.deps.edit = (commentId, body) => { edit(q(gh.record), ORIGINAL, jobSeeker(), "2026-11-08T11:05:00Z"); own(commentId, body); };
    let acted = false;
    const out = await useAnswer(852, ID, FP, YES, () => { acted = true; }, gh.deps);
    expect(out.verdict).toMatchObject({ ok: false, reason: `${ID} was spent by another chat first, changed while it was spent, or its spend could not be read back` });
    expect(acted).toBe(false);
  });

  test("the spend fails to save: nothing acts", async () => {
    const gh = fakeGitHub();
    gh.deps.edit = () => { throw new Error("HTTP 403"); };
    let acted = false;
    const out = await useAnswer(852, ID, FP, YES, () => { acted = true; }, gh.deps);
    expect(out.verdict).toMatchObject({ ok: false, reason: `${ID} could not be spent: HTTP 403` });
    expect(acted).toBe(false);
  });

  test("a reply saying no is returned unspent, and nothing acts", async () => {
    const gh = fakeGitHub(untick(live()));
    comment(gh.record, `no to ${ID}`);
    let acted = false;
    const out = await useAnswer(852, ID, FP, YES, () => { acted = true; }, gh.deps);
    expect(out.verdict).toMatchObject({ ok: false, reason: `${ID} was answered by reply: read it, then spendAnswer() it or ask again with a box` });
    expect(acted).toBe(false);
    expect(gh.calls).toEqual(["read"]);
  });

  test("a tick of a box other than the yes box: nothing acts", async () => {
    const gh = fakeGitHub();
    let acted = false;
    const out = await useAnswer(852, ID, FP, `${ID}: wait`, () => { acted = true; }, gh.deps);
    expect(out.verdict.ok).toBe(false);
    expect(acted).toBe(false);
  });

  test("a refused answer spends nothing", async () => {
    const gh = fakeGitHub();
    const out = await useAnswer(852, ID, "0".repeat(64), YES, () => 1, gh.deps);
    expect(out.verdict.ok).toBe(false);
    expect(gh.calls).toEqual(["read"]);
  });
});
