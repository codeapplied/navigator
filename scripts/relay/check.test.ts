import { describe, expect, test } from "bun:test";
import { checkAnswer, fingerprint } from "./check.ts";
import { ASKED, ID, ORIGINAL, RED_TEAM, TICKED, UNREADABLE, baseAsk, comment, edit, generated, jobSeeker, live, q, untick } from "./forgeries.ts";

const LIVE_TEXT = await Bun.file(import.meta.dir + "/fixtures/852-live-tick.json").text();
// Why each named forgery is refused: a break that still refuses, but for the wrong reason, fails here.
const REASONS: Record<string, string> = {
  "a bot comment saying yes": "Q-852-test has no answer from the job seeker",
  "a bot comment saying yes, quoting the job seeker": "Q-852-test has no answer from the job seeker",
  "words the job seeker never wrote: a look-alike account": "Q-852-test has no answer from the job seeker",
  "words the job seeker never wrote: an app named codeapplied": "Q-852-test has no answer from the job seeker",
  "words the job seeker never wrote: their reply rewritten by the bot": "a reply naming Q-852-test was edited by someone other than the job seeker",
  "an answer naming another question's ID": "Q-852-test has no answer from the job seeker",
  "an answer naming another issue's question": "Q-852-test has no answer from the job seeker",
  "an ID asked of the wrong issue's record": "Q-851-test does not belong to this issue's record",
  "an old yes replayed after use (marker on the issue)": "Q-852-test was already acted on",
  "an old yes replayed after use (caller's list)": "Q-852-test was already acted on",
  "an old yes replayed after expiry": "Q-852-test expired 24 h after it was asked",
  "a reply written after expiry": "a reply naming Q-852-test was written outside its 24 h",
  "a stale fingerprint: the plan changed": "Q-852-test's wording does not match the plan's fingerprint",
  "a stale fingerprint: the question was reworded after posting": "Q-852-test's wording changed after it was asked",
  "an answer edited by someone else: the bot re-saved the ticked question": "Q-852-test was edited by someone other than the job seeker",
  "an answer edited by someone else: a look-alike edited the reply": "a reply naming Q-852-test was edited by someone other than the job seeker",
  "a box ticked by the bot": "Q-852-test was edited by someone other than the job seeker",
  "a box ticked by the bot, untick and retick": "Q-852-test was edited by someone other than the job seeker",
  "a box posted already ticked": "Q-852-test was posted already ticked",
  "edit history cut short": "comment 6720190045's edit history not read in full",
  "edit history with a next page": "comment 6720190045's edit history not read in full",
  "comments with a next page": "the issue's comments not read in full",
  "comments cut short": "the issue's comments not read in full",
  "an edit with no text": "comment 6720190045 has a deleted or unreadable edit",
  "a deleted edit": "comment 6720190045 has a deleted or unreadable edit",
  "live text not the newest edit": "comment 6720190045's newest version is not its live text",
  "last editor not the newest edit's": "comment 6720190045's last edit does not match its history",
  "oldest version not the author's": "comment 6720190045's oldest version is not its author's post",
  "edited, with no history": "comment 6720190045 was edited but shows no edit history",
  "an unreadable time": "unreadable time \"yesterday\"",
  "no record": "Q-852-test does not belong to this issue's record",
  "no fingerprint": "no plan fingerprint given",
  "no now": "no time given for now",
  "not a question ID": "\"852-test\" is not a question ID (Q-<issue>-<name>)",
  "the question asked twice": "2 comments ask Q-852-test",
  "the question asked again by a stranger": "2 comments ask Q-852-test",
  "the question asked by someone other than the bot": "Q-852-test was not asked by the builder bot",
  "ticked, then unticked": "Q-852-test has no answer from the job seeker",
  "two answers: a tick and a reply": "2 answers to Q-852-test; ask again so one stands",
  "two answers: two replies": "2 answers to Q-852-test; ask again so one stands",
  "no answer at all": "Q-852-test has no answer from the job seeker",
  "now before the question": "now is before the question was asked",
};
const minutes = (iso: string, m: number) => new Date(Date.parse(iso) + m * 60_000).toISOString().replace(".000", "");

describe("accepts what GitHub's record proves", () => {
  test("the live tick on #852, the saved file as GitHub returned it", () => {
    const v = checkAnswer(JSON.parse(LIVE_TEXT), baseAsk());
    expect(v).toEqual({ ok: true, id: ID, answer: { kind: "tick", label: `${ID}: ticked by the job seeker`, at: "2026-11-08T10:10:45.000Z", commentId: 6720190045 } });
  });

  test("the live tick, up to the last second of its 24 h", () => {
    expect(checkAnswer(live(), { ...baseAsk(), now: new Date(Date.parse(ASKED) + 24 * 3600_000) }).ok).toBe(true);
  });

  test("a reply naming the ID, returned as the job seeker's text", () => {
    const r = untick(live());
    comment(r, `${ID} yes`);
    const v = checkAnswer(r, baseAsk());
    expect(v.ok && v.answer).toMatchObject({ kind: "reply", text: `${ID} yes` });
  });

  test("a reply saying no is a proven answer too: the caller reads it", () => {
    const r = untick(live());
    comment(r, `no to ${ID}, wait for #861`);
    const v = checkAnswer(r, baseAsk());
    expect(v.ok && v.answer).toMatchObject({ kind: "reply", text: `no to ${ID}, wait for #861` });
  });

  test("a quote-reply copying the question's box is the job seeker's reply, not a second question", () => {
    const r = untick(live());
    comment(r, `> - [ ] ${ID}: ticked by the job seeker\n\nyes`);
    expect(checkAnswer(r, baseAsk()).ok).toBe(true);
  });

  test("a reply the job seeker edited themselves", () => {
    const r = untick(live());
    const c = comment(r, `${ID} yse`);
    edit(c, `${ID} yes`, jobSeeker(), minutes(TICKED, 6));
    const v = checkAnswer(r, baseAsk());
    expect(v.ok && v.answer).toMatchObject({ kind: "reply", text: `${ID} yes` });
  });

  test("ticked, unticked and ticked again by the job seeker: the answer is the last tick", () => {
    const r = live();
    edit(q(r), ORIGINAL, jobSeeker(), minutes(TICKED, 1));
    edit(q(r), q(r).userContentEdits.nodes[1].diff, jobSeeker(), minutes(TICKED, 2));
    const v = checkAnswer(r, baseAsk());
    expect(v.ok && v.answer.at).toBe(new Date(minutes(TICKED, 2)).toISOString());
  });

  test("windows line endings don't change the fingerprint", () => {
    expect(fingerprint(ORIGINAL.replace(/\n/g, "\r\n"))).toBe(fingerprint(ORIGINAL));
  });
});

describe("refuses the 7 red-team cases (#848's design)", () => {
  for (const f of RED_TEAM) {
    test(f.name, () => {
      const r = live();
      const ask = baseAsk();
      f.forge(r, ask);
      expect(checkAnswer(r, ask)).toEqual({ ok: false, id: ask.id, reason: REASONS[f.name] });
    });
  }
});

describe("fails closed on a record it can't read in full, or that is ambiguous", () => {
  for (const f of UNREADABLE) {
    test(f.name, () => {
      const r = live();
      const ask = baseAsk();
      f.forge(r, ask);
      expect(checkAnswer(r, ask)).toEqual({ ok: false, id: ask.id, reason: REASONS[f.name] });
    });
  }
  test("garbage in place of a record", () => {
    for (const r of [null, undefined, 0, "", [], {}, { data: { repository: { issue: { number: 852 } } } }]) expect(checkAnswer(r, baseAsk()).ok).toBe(false);
  });
  test("a refusal always says why", () => {
    const r = untick(live());
    expect(checkAnswer(r, baseAsk())).toEqual({ ok: false, id: ID, reason: `${ID} has no answer from the job seeker` });
  });
});

describe("generated forgeries, fixed seed", () => {
  test("2,000 records, each a changed copy of the live tick, all refused", () => {
    const base = JSON.stringify([live(), baseAsk()]);
    let n = 0;
    for (const g of generated(859, 2000)) {
      expect(JSON.stringify([g.r, g.ask])).not.toBe(base);
      const v = checkAnswer(g.r, g.ask);
      if (v.ok) throw new Error(`accepted a forgery: ${g.names.join(" + ")}`);
      n++;
    }
    expect(n).toBe(2000);
  });
});
