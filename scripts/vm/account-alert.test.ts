import { test, expect, beforeEach, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// account-alert against a throwaway folder, with fake tmux and curl on the PATH that only record what
// they were asked (navigator #927): nothing reaches the real screen or ntfy.sh.
const TOOL = join(import.meta.dir, "account-alert");
const root = mkdtempSync(join(tmpdir(), "t927-"));
const store = join(root, "accounts");
const conf = join(root, "conf");
const bin = join(root, "bin");
const calls = join(root, "calls");
mkdirSync(bin);
const fake = (name: string, extra = "") =>
  writeFileSync(join(bin, name), `#!/bin/bash\n${extra}printf '${name}' >> ${calls}; printf ' <%s>' "$@" >> ${calls}; echo >> ${calls}\n`, { mode: 0o755 });
fake("tmux", `[ "$1" = list-clients ] && { echo client-1; echo client-2; exit 0; }\n`);
fake("curl");
const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, CLAUDE_ACCOUNTS_DIR: store, CLAUDE_ALERT_DIR: conf, CLAUDE_NTFY_URL: "https://ntfy.test" };
const TOPIC = "t927-topic-abcdefghijk";

const run = (...a: string[]) => {
  const p = Bun.spawnSync(["bash", TOOL, ...a], { env, stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
};
const sent = () => (existsSync(calls) ? readFileSync(calls, "utf8").trim().split("\n").filter(Boolean) : []);
const phoned = () => sent().filter((l) => l.startsWith("curl"));
const flashed = () => sent().filter((l) => l.startsWith("tmux <display-message>"));
const settings = (s: string) => writeFileSync(join(conf, "alert.conf"), s);
const END = "2026-11-12T03:10:00Z"; // 08:40 IST

beforeEach(() => {
  for (const p of [store, conf, calls]) rmSync(p, { recursive: true, force: true });
  mkdirSync(conf);
  writeFileSync(join(conf, "ntfy-topic"), `NTFY_TOPIC=${TOPIC}\n`);
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

test("the limit alert names the account to switch to, flashes every screen and is logged", () => {
  const r = run("near", "code.studio", "91.6", END, "online.nav");
  expect(r.code).toBe(0);
  expect(r.out).toBe("code.studio at 92% of its 5-hour limit (resets 08:40 IST). Switch: /account online.nav in any chat, or Switch in /account");
  expect(flashed().length).toBe(2);
  expect(readFileSync(join(store, "alerts.log"), "utf8")).toContain("near     code.studio at 92%");
  expect(phoned()).toEqual([]); // the limit alert stays on the VM screen (Q-927-4)
});

test("with no account to move to, it says the chats wait for the reset", () => {
  expect(run("near", "code.studio", "95", END).out).toBe("code.studio at 95% of its 5-hour limit, and no other account has room: chats wait for its reset at 08:40 IST");
});

test("once per account and window, however many chats ask at once", async () => {
  const go = () => Bun.spawn(["bash", TOOL, "near", "code.studio", "93", END, "online.nav"], { env, stdout: "pipe", stderr: "pipe" });
  const ps = Array.from({ length: 6 }, go);
  await Promise.all(ps.map((p) => p.exited));
  for (const p of ps) expect(p.exitCode).toBe(0);
  const outs = await Promise.all(ps.map((p) => new Response(p.stdout).text()));
  expect(outs.filter((o) => o.trim()).length).toBe(1);
  expect(flashed().length).toBe(2); // two screens, one alert
  // the next window alerts again; the other account alerts on its own
  expect(run("near", "code.studio", "93", "2026-11-12T08:10:00Z", "online.nav").out).not.toBe("");
  expect(run("near", "online.nav", "93", END, "code.studio").out).not.toBe("");
}, 20000);

test("after a swap the phone gets the account to open, sent to the topic and never printed", () => {
  const r = run("swapped", "code.studio", "online.nav");
  expect(r.out).toBe("Claude moved to online.nav (was code.studio). For Remote Control, open online.nav in the Claude app");
  expect(r.out + r.err).not.toContain(TOPIC);
  expect(phoned().length).toBe(1);
  expect(phoned()[0]).toContain(`<https://ntfy.test/${TOPIC}>`);
  expect(phoned()[0]).toContain("<Title: Claude accounts>");
  expect(readFileSync(join(store, "alerts.log"), "utf8")).not.toContain(TOPIC);
});

test("alert=off turns every alert and notice off; at= moves the line", () => {
  settings("alert=off\n");
  expect(run("at").out).toBe("off");
  expect(run("near", "code.studio", "99", END, "online.nav").out).toBe("");
  expect(run("swapped", "code.studio", "online.nav").out).toBe("");
  expect(sent()).toEqual([]);
  settings("at = 80\n");
  expect(run("at").out).toBe("80");
  settings("at=7\n");
  expect(run("at").out).toBe("90"); // out of range: the default
  rmSync(join(conf, "alert.conf"));
  expect(run("at").out).toBe("90");
});

test("no topic, or a broken one: no phone notice, and a broken one is logged", () => {
  rmSync(join(conf, "ntfy-topic"));
  run("swapped", "code.studio", "online.nav");
  expect(phoned()).toEqual([]);
  writeFileSync(join(conf, "ntfy-topic"), "short\n");
  run("swapped", "online.nav", "code.studio");
  expect(phoned()).toEqual([]);
  expect(readFileSync(join(store, "alerts.log"), "utf8")).toContain("holds no usable topic name");
});

test("ntfy unreachable: the alert still shows and the failure is logged", () => {
  fake("curl", "exit 7\n");
  try {
    expect(run("swapped", "code.studio", "online.nav").code).toBe(0);
    expect(readFileSync(join(store, "alerts.log"), "utf8")).toContain("did not go out");
  } finally {
    fake("curl");
  }
});

test("a name or text that could reach the screen as a command is refused or made plain", () => {
  expect(run("near", "a;rm", "90", END).code).toBe(1);
  expect(run("near", "code.studio", "9x", END).code).toBe(1);
  expect(run("near", "code.studio", "90", "not a time").code).toBe(1);
  expect(run("swapped", "code.studio", "$(id)").code).toBe(1);
  expect(sent()).toEqual([]);
});

test("log shows the last alerts", () => {
  expect(run("log").out).toBe("no alerts yet");
  run("near", "code.studio", "90", END, "online.nav");
  run("swapped", "code.studio", "online.nav");
  const lines = run("log", "5").out.split("\n");
  expect(lines.length).toBe(2);
  expect(lines[1]).toMatch(/^\d{4}-\d\d-\d\d \d\d:\d\d IST  swapped  Claude moved to online.nav/);
});

test("the topic file may hold the topic alone, and an empty NTFY_TOPIC= sends nothing", () => {
  writeFileSync(join(conf, "ntfy-topic"), TOPIC + "\n");
  run("swapped", "code.studio", "online.nav");
  expect(phoned().length).toBe(1);
  writeFileSync(join(conf, "ntfy-topic"), "NTFY_TOPIC=\n");
  run("swapped", "online.nav", "code.studio");
  expect(phoned().length).toBe(1);
});
