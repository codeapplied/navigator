import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { audit, classify, events, summary } from "./alarm-audit";

const use = (id: string, command: string) => ({ type: "assistant", timestamp: "2026-11-05T10:00:00Z", message: { content: [{ type: "tool_use", id, name: "Bash", input: { command } }] } });
const res = (id: string, content: string) => ({ type: "user", timestamp: "2026-11-05T10:00:01Z", message: { content: [{ type: "tool_result", tool_use_id: id, content }] } });
const alarm = (t: string) => ({ type: "user", timestamp: t, message: { content: "yaarjoy-git: 1 commit(s) on feat not pushed in /x." } });
const jsonl = (rows: object[]) => rows.map((r) => JSON.stringify(r)).join("\n");
const commit = (id: string) => [use(id, "git commit -m x"), res(id, "[feat abc] x")];
const push = (id: string) => [use(id, "gh-app git push navigator origin feat"), res(id, "   a..b  feat -> feat")];

test("a push after the last commit makes the alarm false", () => {
  const [a] = classify("c", events(jsonl([...commit("1"), ...push("2"), alarm("2026-11-05T11:00:00Z")])));
  expect(a.verdict).toBe("FALSE");
});

test("a commit after the last push makes it true", () => {
  const [a] = classify("c", events(jsonl([...push("1"), ...commit("2"), alarm("2026-11-05T11:00:00Z")])));
  expect(a.verdict).toBe("TRUE");
});

test("an alarm with no commit or push around it is unsure", () => {
  const [a] = classify("c", events(jsonl([alarm("2026-11-05T11:00:00Z")])));
  expect(a.verdict).toBe("UNSURE");
});

test("a failed push does not count", () => {
  const rows = [...commit("1"), use("2", "gh-app git push navigator origin feat"), res("2", "error: failed to push some refs"), alarm("2026-11-05T11:00:00Z")];
  expect(classify("c", events(jsonl(rows)))[0].verdict).toBe("TRUE");
});

test("audit reads saved chats and --since drops older alarms", async () => {
  const root = mkdtempSync(`${tmpdir()}/alarm-audit-`);
  mkdirSync(`${root}/p`);
  writeFileSync(`${root}/p/old.jsonl`, jsonl([...commit("1"), ...push("2"), alarm("2026-10-01T11:00:00Z")]));
  writeFileSync(`${root}/p/new.jsonl`, jsonl([...push("1"), ...commit("2"), alarm("2026-11-06T11:00:00Z")]));
  const all = await audit(root);
  expect(all.length).toBe(2);
  const since = await audit(root, "2026-11-01");
  expect(since.map((a) => a.verdict)).toEqual(["TRUE"]);
  expect(summary(since)).toContain("alarms: 1 in 1 chats");
});
