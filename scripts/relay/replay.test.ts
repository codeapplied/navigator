import { describe, expect, test } from "bun:test";
import { tally, type Q } from "./replay.ts";

const q = (o: Partial<Q>): Q => ({ chat: "c1", askedAt: 0, waitedMs: 60_000, topic: "pick among options", asked: "which one?", routed: false, relayed: false, ...o });
const MIN = 60_000;

describe("the replay's counts", () => {
  test("an Alone kind is removed and its wait is minutes saved", () => {
    const t = tally([q({ topic: "start check", waitedMs: 5 * MIN })]);
    expect(t).toMatchObject({ total: 1, removed: 1, asked: 0, minutesSaved: 5 });
  });
  test("a stop word removes a question whatever its kind", () => {
    expect(tally([q({ asked: "ok to delete the branch?" })]).removed).toBe(1);
  });
  test("a topic with no kind is left alone", () => {
    expect(tally([q({ topic: "other question" })])).toMatchObject({ noKind: 1, removed: 0, asked: 0 });
  });
  test("two questions in one chat within 10 min group; a third 11 min later does not", () => {
    const t = tally([q({ askedAt: 0 }), q({ askedAt: 5 * MIN }), q({ askedAt: 16 * MIN })]);
    expect(t).toMatchObject({ asked: 3, grouped: 1 });
  });
  test("another chat's question never groups with this one's", () => {
    expect(tally([q({ chat: "a", askedAt: 0 }), q({ chat: "b", askedAt: MIN })]).grouped).toBe(0);
  });
  test("a question in a chat another chat started is routed; one answered by relay is counted apart", () => {
    expect(tally([q({ routed: true, relayed: true }), q({ routed: true, askedAt: 99 * MIN })])).toMatchObject({ routed: 2, relayedBefore: 1 });
  });
  test("an ask no answer followed is closed", () => {
    expect(tally([q({ waitedMs: null })])).toMatchObject({ closed: 1, asked: 1, minutesMoved: 0 });
  });
});
