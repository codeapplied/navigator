import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { arm, disarm, isArmed } from "./armed.ts";
import { post, Refused } from "./ask.ts";
import { Sim } from "./sim.ts";

const ISSUE = 852;
let dir: string;
beforeEach(() => { dir = mkdtempSync(`${tmpdir()}/armed-`); process.env.RELAY_ARMED_DIR = dir; });
afterEach(() => { delete process.env.RELAY_ARMED_DIR; rmSync(dir, { recursive: true, force: true }); });

test("a marker with a live pid is armed; none, a dead pid or a disarm is not", () => {
  expect(isArmed("Q-1-1")).toBe(false);
  arm("Q-1-1");
  expect(isArmed("Q-1-1")).toBe(true);
  disarm("Q-1-1");
  expect(isArmed("Q-1-1")).toBe(false);
  arm("Q-1-2", 2 ** 22 + 12345);
  expect(isArmed("Q-1-2")).toBe(false);
});

test("a second post is refused while the first Question has no wait, and allowed once it has", () => {
  const sim = new Sim();
  const unarmed = { ...sim.askDeps(), armed: isArmed };
  const first = post(ISSUE, { kind: "pick", action: "merge the test PR" }, unarmed);
  let why = "";
  try { post(ISSUE, { kind: "pick", action: "merge the other PR" }, unarmed); } catch (e) { if (e instanceof Refused) why = e.message; }
  expect(why).toContain(`${first.id} waits for an answer and no wait is running`);
  expect(why).toContain(`wait.ts ${ISSUE} ${first.id}`);
  arm(first.id);
  expect(post(ISSUE, { kind: "pick", action: "merge the other PR" }, unarmed).id).not.toBe(first.id);
});

test("unarmed lists a waiting Question with no wait, and none once it has one or is spent", async () => {
  const { unarmed } = await import("./ask.ts");
  const sim = new Sim();
  const deps = { ...sim.askDeps(), armed: isArmed };
  const q = post(ISSUE, { kind: "pick", action: "merge the test PR" }, deps);
  expect(unarmed(ISSUE, deps)).toEqual([q.id]);
  arm(q.id);
  expect(unarmed(ISSUE, deps)).toEqual([]);
  disarm(q.id);
  sim.clock = q.expires ? Date.parse(q.expires) + 60_000 : sim.clock;
  expect(unarmed(ISSUE, { ...sim.askDeps(), armed: isArmed })).toEqual([]);
});

test("wait.ts marks its Question while it runs and clears the mark on SIGTERM", async () => {
  const p = Bun.spawn(["bun", `${import.meta.dir}/wait.ts`, String(ISSUE), `Q-${ISSUE}-1`], { env: { ...process.env, RELAY_ARMED_DIR: dir, RELAY_GH: "false", ANSWER_WAIT_EVERY: "0.2" }, stdout: "pipe", stderr: "pipe" });
  for (let i = 0; i < 50 && !isArmed(`Q-${ISSUE}-1`); i++) await Bun.sleep(100);
  expect(isArmed(`Q-${ISSUE}-1`)).toBe(true);
  p.kill("SIGTERM");
  await p.exited;
  expect(isArmed(`Q-${ISSUE}-1`)).toBe(false);
});
