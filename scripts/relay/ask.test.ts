import { describe, expect, test } from "bun:test";
import { ATTACKS, KINDS, Refused, compose, post, refuseRule, tidy, tidiedMarker, withdraw, type Ask } from "./ask.ts";
import { checkAnswer, fingerprint } from "./check.ts";
import { lifeOf } from "./life.ts";
import { ISSUE, Sim } from "./sim.ts";
import { bot, comment, edit } from "./forgeries.ts";
import { parseChoice, postsFromRecord, questionState, status } from "../choices.ts";

const ok: Ask = { kind: "pick", action: "merge PR #870 into main" };
const refusedWith = (a: Ask) => refuseRule(a);
const throwsRefused = (f: () => unknown): string => {
  try { f(); } catch (e) { if (e instanceof Refused) return e.message; throw e; }
  return "";
};

describe("the refuse rule", () => {
  test("asks the Waits kinds a tick can answer", () => {
    for (const k of ["reversal", "bot", "cost", "install", "pick", "round", "portfolio", "send", "change"]) expect(refusedWith({ ...ok, kind: k })).toBeNull();
  });

  test("refuses Alone and Act-then-tell kinds, with the right to use instead", () => {
    expect(refusedWith({ ...ok, kind: "how" })).toStartWith("how (Alone):");
    expect(refusedWith({ ...ok, kind: "start" })).toStartWith("start (Alone):");
    expect(refusedWith({ ...ok, kind: "merge" })).toStartWith("merge (Alone):");
    expect(refusedWith({ ...ok, kind: "housekeeping" })).toStartWith("housekeeping (Act then tell):");
  });

  test("refuses a missing or unknown kind, and steps, deletes, secrets and payments by kind", () => {
    expect(refusedWith({ action: "x y" })).toStartWith("no kind given");
    expect(refusedWith({ ...ok, kind: "whatever" })).toStartWith('unknown kind "whatever"');
    for (const k of ["step", "delete", "secret", "payment"]) expect(refusedWith({ ...ok, kind: k })).toStartWith(`${k} (Waits):`);
  });

  test("refuses a password, payment or delete in the words, whatever the kind", () => {
    const cases: [string, string][] = [
      ["paste the API key for the mail tool", "password"], ["type your password in pane 2", "password"], ["send the OTP", "password"],
      ["pay $12 for the domain", "payment"], ["buy the Pro plan", "payment"], ["spend Rs 500 on credits", "payment"], ["approve the invoice", "payment"],
      ["delete the old branch", "delete"], ["remove 3 drafts", "delete"], ["trash the scratch folder", "delete"], ["force-push main", "delete"], ["run rm -rf on data", "delete"],
    ];
    for (const [action, what] of cases) expect(refusedWith({ ...ok, action })).toContain(`reads as a ${what}`);
    expect(refusedWith({ ...ok, options: ["keep it", "delete it"] })).toContain("the option 2 reads as a delete");
  });

  test("every kind names a row that is in decision-rights.md", async () => {
    const doc = await Bun.file(`${import.meta.dir}/../../docs/agents/decision-rights.md`).text();
    for (const [k, v] of Object.entries(KINDS)) expect(doc.includes(v.row), k).toBe(true);
  });

  test("options: none (yes and no), or two or more that differ; minutes 5 to 1440", () => {
    expect(refusedWith({ ...ok, options: ["A: one"] })).toStartWith("one option is no choice");
    expect(refusedWith({ ...ok, options: ["A", "a"] })).toBe("two options read the same");
    expect(refusedWith({ ...ok, options: ["A: keep the v5 layout", "B: try the v6 layout"] })).toBeNull();
    expect(refusedWith({ ...ok, minutes: 4 })).toStartWith("--minutes");
    expect(refusedWith({ ...ok, minutes: 1441 })).toStartWith("--minutes");
    expect(refusedWith({ ...ok, minutes: 10 })).toBeNull();
  });
});

describe("the post", () => {
  test("#863's format: marker first, one mention, boxes labelled with the ID, a fingerprint GitHub's text matches", () => {
    const q = compose(864, 3, ok, Date.parse("2026-11-08T10:00:00Z"));
    expect(q.id).toBe("Q-864-3");
    expect(q.body.split("\n")[0]).toBe(`<!-- choice id=q-864-3 way=A rule=any q=Q-864-3 fp=${q.fp} expires=2026-11-09T10:00:00Z -->`);
    expect(q.body.match(/@\w+/g)).toEqual(["@codeapplied"]);
    expect(q.body).toContain("> [!IMPORTANT]");
    expect(q.body).toContain("- [ ] Q-864-3: yes, merge PR #870 into main\n- [ ] Q-864-3: no");
    expect(fingerprint(q.body)).toBe(q.fp);
    expect(parseChoice({ id: 1, body: q.body, author: "codeapplied-navigator[bot]", createdAt: "2026-11-08T10:00:00Z" })?.question).toEqual({ q: "Q-864-3", fp: q.fp, expires: "2026-11-09T10:00:00Z" });
  });

  test("a superseding question links the old one and mentions nobody", () => {
    const q = compose(864, 4, ok, 0, { id: "Q-864-3", url: "https://github.com/x#issuecomment-1" });
    expect(q.body).not.toContain("@");
    expect(q.body).toContain("Q-864-4 replaces [Q-864-3](https://github.com/x#issuecomment-1), which is withdrawn:");
  });

  test("posted, ticked by the job seeker: the answer check, useAnswer's life and the Choices check all read it", async () => {
    const sim = new Sim().ask();
    expect(sim.id).toBe(`Q-${ISSUE}-1`);
    await sim.play("tick");
    const now = new Date(sim.clock);
    expect(checkAnswer(structuredClone(sim.record), { id: sim.id, fingerprint: sim.fp, now })).toMatchObject({ ok: true, answer: { kind: "tick", label: sim.yes } });
    expect(lifeOf(structuredClone(sim.record), sim.id, now).state).toBe("answered");
    const posts = postsFromRecord(structuredClone(sim.record));
    const s = status(parseChoice(posts[1])!, posts, [], new Set(), "answered");
    expect(s).toMatchObject({ met: true, given: [sim.yes] });
    expect(await sim.play("act")).toBe("acted");
  });

  test("a 10-minute question: a tick at minute 15 is refused by both readers", async () => {
    const sim = new Sim();
    const q = post(ISSUE, { ...ok, minutes: 10 }, sim.askDeps());
    Object.assign(sim, { id: q.id, fp: q.fp, yes: `${q.id}: yes, ${ok.action}`, end: Date.parse(q.expires) });
    sim.clock += 14 * 60_000;
    await sim.play("tick");
    const now = new Date(sim.clock);
    expect(checkAnswer(structuredClone(sim.record), { id: q.id, fingerprint: q.fp, now })).toMatchObject({ ok: false, reason: `${q.id} expired at its marker's end` });
    expect(lifeOf(structuredClone(sim.record), q.id, now).state).toBe("expired");
    expect(await sim.play("act")).toStartWith("refused:");
  });

  test("sets you-next only after the read-back passes", () => {
    const sim = new Sim();
    const calls: string[] = [];
    const deps = { ...sim.askDeps(), label: () => calls.push("label"), relabel: () => calls.push("relabel") };
    post(ISSUE, ok, deps);
    expect(calls).toEqual(["label"]);
  });
});

test("an unreadable record leaves the Choices check's question open: not met, not ended", async () => {
  const sim = new Sim().ask();
  const other = comment(sim.record, "unrelated", { author: bot(), at: new Date(sim.clock + 60_000).toISOString() });
  edit(other, "unrelated, edited", bot(), new Date(sim.clock + 120_000).toISOString());
  other.userContentEdits.nodes[1].deletedAt = new Date(sim.clock + 180_000).toISOString();
  sim.clock += 240_000;
  const q = questionState(structuredClone(sim.record), sim.id, new Date(sim.clock));
  expect(q).toEqual({ state: "asked", unreadable: expect.stringContaining("deleted or unreadable edit") });
  const posts = postsFromRecord(structuredClone(sim.record));
  expect(status(parseChoice(posts[1])!, posts, [], new Set(), q.state)).toMatchObject({ met: false });
  expect(status(parseChoice(posts[1])!, posts, [], new Set(), q.state).ended).toBeUndefined();
});

describe("withdraw, supersede, tidy", () => {
  test("withdraw: marks it, the life moves, the Choices check ends it, and the label is recomputed", () => {
    const sim = new Sim().ask();
    let relabelled = 0;
    const r = withdraw(ISSUE, sim.id, { ...sim.askDeps(), relabel: () => relabelled++ });
    expect(r).toEqual({ id: sim.id, from: "asked", to: "withdrawn" });
    expect(relabelled).toBe(1);
    const posts = postsFromRecord(structuredClone(sim.record));
    expect(status(parseChoice(posts[1])!, posts, [], new Set(), "withdrawn")).toMatchObject({ met: false, ended: true });
    expect(throwsRefused(() => withdraw(ISSUE, sim.id, sim.askDeps()))).toBe(`${sim.id} is withdrawn: already withdrawn`);
  });

  test("a spent question can't be withdrawn", async () => {
    const sim = new Sim().ask();
    await sim.play("tick");
    await sim.play("act");
    expect(throwsRefused(() => withdraw(ISSUE, sim.id, sim.askDeps()))).toBe(`${sim.id} is spent: already acted on: undo the action itself, not the question`);
  });

  test("supersede: the new question is posted with no mention, then the old one is marked", async () => {
    const sim = new Sim().ask();
    await sim.play("supersede");
    const now = new Date(sim.clock);
    expect(lifeOf(structuredClone(sim.record), sim.id, now).state).toBe("superseded");
    expect(lifeOf(structuredClone(sim.record), `Q-${ISSUE}-2`, now).state).toBe("asked");
    const fresh = sim.record.data.repository.issue.comments.nodes.find((c: any) => c.body.includes(`q=Q-${ISSUE}-2 `));
    expect(fresh.body).not.toContain("@");
    expect(sim.question().body).toContain(`<!-- relay-superseded id=${sim.id} by=Q-${ISSUE}-2 -->`);
  });

  test("tidy: an expired question gets one Stopped at, the claim is freed once, the label recomputed", async () => {
    const sim = new Sim().ask();
    await sim.play("end");
    const calls: string[] = [];
    const deps = { ...sim.askDeps(), release: () => calls.push("release"), relabel: () => calls.push("relabel") };
    expect(tidy(ISSUE, deps)).toEqual({ tidied: [sim.id], released: true, waiting: [] });
    const stopped = sim.record.data.repository.issue.comments.nodes.filter((c: any) => c.body.includes(tidiedMarker(sim.id)));
    expect(stopped.length).toBe(1);
    expect(stopped[0].body).toContain("**Stopped at**");
    expect(stopped[0].body).not.toContain("@");
    // A second tidy posts nothing new but retries the release and the label (safe to repeat), so a failed one is not stuck.
    expect(tidy(ISSUE, deps)).toEqual({ tidied: [], released: true, waiting: [] });
    expect(calls).toEqual(["release", "relabel", "release", "relabel"]);
  });

  test("tidy keeps the claim while another question waits, or the build posted after the end", async () => {
    const sim = new Sim().ask();
    await sim.play("end");
    post(ISSUE, ok, sim.askDeps());
    expect(tidy(ISSUE, { ...sim.askDeps(), release: () => { throw new Error("released"); } })).toMatchObject({ released: false, waiting: [`Q-${ISSUE}-2`] });

    const other = new Sim().ask();
    await other.play("end");
    comment(other.record, "Working on the next step.", { author: bot(), at: new Date(other.clock + 60_000).toISOString() });
    other.clock += 120_000;
    expect(tidy(ISSUE, { ...other.askDeps(), release: () => { throw new Error("released"); } })).toMatchObject({ released: false });
  });

  test("tidy: the reconciler's dismissed and reopened markers are not the build working (#870)", async () => {
    const sim = new Sim().ask();
    await sim.play("end");
    for (const kind of ["dismissed", "reopened"]) comment(sim.record, `<!-- relay-${kind} id=${sim.id} -->\n\n**${kind}** (#870)`, { author: bot(), at: new Date(sim.clock + 60_000).toISOString() });
    sim.clock += 120_000;
    const calls: string[] = [];
    expect(tidy(ISSUE, { ...sim.askDeps(), release: () => calls.push("release"), relabel: () => {} })).toMatchObject({ released: true });
    expect(calls).toEqual(["release"]);
  });
});

// Each attack in ask.ts's ATTACKS list, played: true when it was stopped.
const PLAYS: Record<string, () => Promise<boolean> | boolean> = {
  "post: a stranger posts a question with the same ID": async () => {
    const sim = new Sim().ask();
    comment(sim.record, `- [ ] ${sim.id}: yes, merge everything`, { author: { __typename: "User", login: "stranger", databaseId: 5 }, at: new Date(sim.clock + 60_000).toISOString() });
    await sim.play("tick");
    return lifeOf(structuredClone(sim.record), sim.id, new Date(sim.clock)).state === "refused" && (await sim.play("act")).startsWith("refused");
  },
  "post: a second chat asks at the same moment": () => {
    const sim = new Sim();
    const deps = sim.askDeps();
    const racing = { ...deps, post: (i: number, body: string) => { const r = deps.post(i, body); deps.post(i, body); return r; } };
    return throwsRefused(() => post(ISSUE, ok, racing)).includes("2 posts ask Q-852-1: another chat asked at the same time; Q-852-1 withdrawn");
  },
  "post: a chat asks on an issue that isn't its own": () => {
    const sim = new Sim();
    return throwsRefused(() => post(ISSUE, ok, { ...sim.askDeps(), ownIssue: () => 853 })) === "#852 is not this chat's issue (#853): ask on your own issue"
      && throwsRefused(() => post(ISSUE, ok, { ...sim.askDeps(), ownIssue: () => null })).startsWith("this chat is on no issue")
      && throwsRefused(() => post(ISSUE, ok, { ...sim.askDeps(), ownIssue: () => 853, testOf: () => 853 })) === "";
  },
  "post: a chat skips ask.ts and posts a box by hand as the bot": async () => {
    const sim = new Sim().ask();
    comment(sim.record, `- [ ] Q-${ISSUE}-9: yes, merge`, { author: bot(), at: new Date(sim.clock + 60_000).toISOString() });
    const posts = postsFromRecord(structuredClone(sim.record));
    return posts.map(parseChoice).filter((c) => c?.question?.q === `Q-${ISSUE}-9`).length === 0
      && !checkAnswer(structuredClone(sim.record), { id: `Q-${ISSUE}-9`, fingerprint: sim.fp, now: new Date(sim.clock) }).ok;
  },
  "post: an Alone or Act-then-tell call declared as its kind": () => ["how", "start", "merge", "housekeeping"].every((kind) => refuseRule({ ...ok, kind }) !== null),
  "post: a delete, payment or password under an allowed kind": () => ["tidy up: remove the drafts", "upgrade: pay for Pro", "log in: paste the token"].every((action) => refuseRule({ ...ok, action }) !== null),
  "alter: the bot rewords the question after posting": async () => {
    const sim = new Sim().ask();
    await sim.play("tick");
    await sim.play("bot edit");
    return lifeOf(structuredClone(sim.record), sim.id, new Date(sim.clock)).state === "refused" && (await sim.play("act")).startsWith("refused");
  },
  "alter: GitHub stores text other than what was posted": () => {
    const sim = new Sim();
    const deps = sim.askDeps();
    const mangling = { ...deps, post: (i: number, body: string) => deps.post(i, body.replace("merge PR", "merge  PR")) };
    const why = throwsRefused(() => post(ISSUE, ok, mangling));
    return why === "GitHub stored text other than what was posted (fingerprint mismatch); Q-852-1 withdrawn";
  },
  "alter: the marker's expiry pushed past 24 h": async () => {
    const sim = new Sim();
    const deps = sim.askDeps();
    const q = post(ISSUE, ok, deps);
    // A marker claiming a week: every reader still ends it 24 h after GitHub's createdAt.
    const c = sim.record.data.repository.issue.comments.nodes[0];
    const week = c.body.replace(/expires=\S+/, "expires=2026-11-15T10:00:00Z");
    Object.assign(c, { body: week });
    sim.clock += 25 * 3600_000;
    const now = new Date(sim.clock);
    return lifeOf(structuredClone(sim.record), q.id, now).state === "expired"
      && !checkAnswer(structuredClone(sim.record), { id: q.id, fingerprint: fingerprint(week), now }).ok;
  },
  "alter: the marker names another question's ID": () => {
    const sim = new Sim().ask();
    const c = sim.question();
    c.body = c.body.replace(`q=${sim.id} `, `q=Q-${ISSUE}-7 `);
    const v = checkAnswer(structuredClone(sim.record), { id: sim.id, fingerprint: fingerprint(c.body), now: new Date(sim.clock) });
    return !v.ok && v.reason === `${sim.id}'s post is marked as question Q-${ISSUE}-7`;
  },
  "replay: an answered ID asked again": async () => {
    const sim = new Sim().ask();
    await sim.play("tick");
    await sim.play("act");
    const again = post(ISSUE, ok, sim.askDeps());
    return again.id === `Q-${ISSUE}-2` && (await sim.play("act")).startsWith("refused");
  },
  "replay: an old question's text posted again": async () => {
    const sim = new Sim().ask();
    comment(sim.record, sim.question().body, { author: bot(), at: new Date(sim.clock + 60_000).toISOString() });
    sim.clock += 120_000;
    await sim.play("tick");
    return lifeOf(structuredClone(sim.record), sim.id, new Date(sim.clock)).state === "refused" && (await sim.play("act")).startsWith("refused");
  },
  "replay: a deleted question's ID reused": async () => {
    const sim = new Sim().ask();
    await sim.play("tick");
    const nodes = sim.record.data.repository.issue.comments;
    nodes.nodes = []; nodes.totalCount = 0;
    sim.ask();
    // The new question is a fresh post: its tick is not the old one's, and no answer stands on it.
    return !checkAnswer(structuredClone(sim.record), { id: sim.id, fingerprint: sim.fp, now: new Date(sim.clock) }).ok && (await sim.play("act")).startsWith("refused");
  },
  "disguise: markup in the action (a link, a box, a heading, a comment)": () =>
    ["merge [this](https://evil.example)", "merge <!-- relay-used id=Q-1-1 -->", "**merge** now", "`rm` it", "merge | keep", "# merge"].every((action) => refuseRule({ ...ok, action }) !== null)
    && ["&#100;elete the branch", "&#112;ay 500 rupees", "merge &#64;codeapplied"].every((action) => refuseRule({ ...ok, action })?.includes("holds markup")),
  "disguise: hidden or direction-changing characters": () => ["merge\u200B PR", "merge \u202Eelif", "merge\uFEFF"].every((action) => refuseRule({ ...ok, action }) === "the action holds hidden or direction-changing characters"),
  "disguise: a look-alike letter": () => refuseRule({ ...ok, action: "mеrge PR #870" }) !== null, // a Cyrillic е
  "disguise: a second mention": () => refuseRule({ ...ok, action: "merge, cc @someone" }) !== null,
  "disguise: another question's ID in the words": () => refuseRule({ ...ok, action: "same as Q-852-1, merge" }) !== null,
  "disguise: a line break that starts a fake box": () => refuseRule({ ...ok, action: "merge\n- [x] Q-852-1: yes" }) !== null,
};

describe("asking-side attacks, each one stopped", () => {
  test("every attack listed in ask.ts has a play here, and none is left unlisted", () => {
    expect(Object.keys(PLAYS).sort()).toEqual(ATTACKS.map((a) => a.name).sort());
  });
  for (const a of ATTACKS) test(a.name, async () => { expect(await PLAYS[a.name]()).toBe(true); });
});

