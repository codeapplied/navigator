import { test, expect, beforeEach, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync, readFileSync, statSync, existsSync, readdirSync, mkdirSync, rmdirSync, utimesSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// claude-account against fake login files in a throwaway folder, never the real ones (#478).
const TOOL = join(import.meta.dir, "claude-account");
const root = mkdtempSync(join(tmpdir(), "t478-"));
const store = join(root, "accounts");
const cred = join(root, "credentials.json");
const cfg = join(root, "claude.json");
const env = { ...process.env, CLAUDE_ACCOUNTS_DIR: store, CLAUDE_CREDENTIALS: cred, CLAUDE_GLOBAL_CONFIG: cfg, CLAUDE_ACCOUNT_ALERT: "true" }; // no real screen or phone notice from a test (#927)

const run = (...a: string[]) => {
  const p = Bun.spawnSync(["bash", TOOL, ...a], { env, stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString().trim(), err: p.stderr.toString().trim() };
};
const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const signIn = (name: string, token: string) => {
  writeFileSync(cred, JSON.stringify({ claudeAiOauth: { accessToken: token, refreshToken: `r-${token}` }, mcpOAuth: { srv: { t: "mcp-1" } } }), { mode: 0o600 });
  writeFileSync(cfg, JSON.stringify({ oauthAccount: { emailAddress: `${name}@x.in`, organizationUuid: `org-${name}` }, theme: "light" }), { mode: 0o644 });
};

beforeEach(() => {
  rmSync(store, { recursive: true, force: true });
  signIn("alpha", "tok-a");
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

test("save keeps only the account part, in folders only the owner opens", () => {
  expect(run("save").out).toBe("saved alpha");
  expect(read(join(store, "alpha", "login.json"))).toEqual({ claudeAiOauth: { accessToken: "tok-a", refreshToken: "r-tok-a" } });
  expect(read(join(store, "alpha", "account.json")).emailAddress).toBe("alpha@x.in");
  expect(statSync(store).mode & 0o777).toBe(0o700);
  expect(statSync(join(store, "alpha")).mode & 0o777).toBe(0o700);
  expect(statSync(join(store, "alpha", "login.json")).mode & 0o777).toBe(0o600);
});

test("use swaps the account part only; MCP logins and other settings stay", () => {
  run("save");
  signIn("beta", "tok-b");
  run("save");
  const r = run("use", "alpha");
  expect(r).toMatchObject({ code: 0, out: "now alpha (was beta)" });
  const c = read(cred);
  expect(c.claudeAiOauth.accessToken).toBe("tok-a");
  expect(c.mcpOAuth).toEqual({ srv: { t: "mcp-1" } });
  const g = read(cfg);
  expect(g.oauthAccount.emailAddress).toBe("alpha@x.in");
  expect(g.theme).toBe("light");
  expect(run("current").out).toBe("alpha");
});

test("use keeps file modes: login 600, config as it was", () => {
  run("save");
  signIn("beta", "tok-b");
  run("use", "alpha");
  expect(statSync(cred).mode & 0o777).toBe(0o600);
  expect(statSync(cfg).mode & 0o777).toBe(0o644);
});

test("use saves the signed-in account's renewed login before swapping it out", () => {
  run("save");
  signIn("beta", "tok-b");
  run("save");
  run("use", "alpha");
  // alpha's login renews while signed in
  const c = read(cred);
  c.claudeAiOauth.accessToken = "tok-a2";
  writeFileSync(cred, JSON.stringify(c));
  run("use", "beta");
  expect(read(join(store, "alpha", "login.json")).claudeAiOauth.accessToken).toBe("tok-a2");
  expect(read(cred).claudeAiOauth.accessToken).toBe("tok-b");
});

test("list marks the signed-in account", () => {
  run("save");
  signIn("beta", "tok-b");
  run("save");
  expect(run("list").out.split("\n")).toEqual(["alpha", "* beta"]); // run() trims the leading spaces
});

test("use of an unknown or unsafe name changes nothing", () => {
  run("save");
  const before = readFileSync(cred, "utf8");
  for (const n of ["gamma", "../alpha", "a b", ""]) {
    const r = run("use", n);
    expect(r.code).not.toBe(0);
  }
  expect(readFileSync(cred, "utf8")).toBe(before);
});

test("use of the signed-in account says so and writes nothing", () => {
  run("save");
  const t = statSync(cred).mtimeMs;
  expect(run("use", "alpha").out).toBe("already alpha");
  expect(statSync(cred).mtimeMs).toBe(t);
});

test("a saved record naming another account is refused", () => {
  run("save");
  writeFileSync(join(store, "alpha", "account.json"), JSON.stringify({ emailAddress: "beta@x.in" }));
  signIn("beta", "tok-b");
  const r = run("use", "alpha");
  expect(r.code).not.toBe(0);
  expect(read(cred).claudeAiOauth.accessToken).toBe("tok-b");
});

test("an unreadable login file is never overwritten with nothing", () => {
  run("save");
  signIn("beta", "tok-b");
  run("save");
  writeFileSync(cred, "not json");
  const r = run("use", "alpha");
  expect(r.code).not.toBe(0);
  expect(readFileSync(cred, "utf8")).toBe("not json");
  expect(readdirSync(root).filter((f) => f.startsWith("credentials.json."))).toEqual([]);
});

test("no token ever reaches the output", () => {
  run("save");
  signIn("beta", "tok-b");
  run("save");
  const all = [run("list"), run("use", "alpha"), run("use", "beta"), run("current"), run("use", "nope")]
    .map((r) => r.out + r.err)
    .join("\n");
  expect(all).not.toMatch(/tok-|r-tok/);
});

test("info gives each saved account's details as JSON, the signed-in one marked, never the login", () => {
  writeFileSync(cfg, JSON.stringify({ oauthAccount: { emailAddress: "alpha@x.in", organizationType: "claude_pro", billingType: "apple_subscription", subscriptionCreatedAt: "2026-05-15T10:00:00Z", hasExtraUsageEnabled: false } }));
  run("save");
  signIn("beta", "tok-b");
  run("save");
  const r = run("info");
  expect(r.code).toBe(0);
  expect(JSON.parse(r.out)).toEqual([
    { name: "alpha", current: false, email: "alpha@x.in", plan: "claude_pro", billing: "apple_subscription", since: "2026-05-15", extra: false },
    { name: "beta", current: true, email: "beta@x.in", plan: "", billing: "", since: "", extra: false },
  ]);
  expect(r.out).not.toMatch(/tok-|r-tok/);
  rmSync(store, { recursive: true, force: true });
  expect(run("info").out).toBe("[]");
});

test("save with no one signed in fails plainly", () => {
  writeFileSync(cfg, "{}");
  const r = run("save");
  expect(r.code).not.toBe(0);
  expect(r.err).toContain("no account signed in");
  expect(existsSync(store)).toBe(false);
});

// Claude Code's own lock on the login file (#927): a folder beside it, stale after 15 s.
const lock = join(root, ".storage-write.lock");
const twoSaved = () => {
  run("save");
  signIn("beta", "tok-b");
  run("save");
};

test("use holds the lock while it writes and leaves none behind", () => {
  twoSaved();
  expect(run("use", "alpha").code).toBe(0);
  expect(existsSync(lock)).toBe(false);
}, 20000);

test("a lock another writer holds makes use wait, then give up writing nothing", () => {
  twoSaved();
  mkdirSync(lock);
  const p = Bun.spawnSync(["bash", TOOL, "use", "alpha"], { env: { ...env, CLAUDE_LOCK_TRIES: "2" }, stdout: "pipe", stderr: "pipe" });
  expect(p.exitCode).toBe(1);
  expect(p.stderr.toString()).toContain("locked by another writer");
  expect(read(cred).claudeAiOauth.accessToken).toBe("tok-b");
  expect(run("current").out).toBe("beta");
  expect(existsSync(lock)).toBe(true); // someone else's lock is never taken
  rmdirSync(lock);
}, 20000);

test("a stale lock (a writer that died) is taken over", () => {
  twoSaved();
  mkdirSync(lock);
  const old = new Date(Date.now() - 20000);
  utimesSync(lock, old, old);
  expect(run("use", "alpha")).toMatchObject({ code: 0, out: "now alpha (was beta)" });
  expect(existsSync(lock)).toBe(false);
}, 20000);

test("two swaps at once take turns: logins never cross accounts", async () => {
  twoSaved();
  const go = (n: string) => Bun.spawn(["bash", TOOL, "use", n], { env, stdout: "pipe", stderr: "pipe" });
  for (let i = 0; i < 5; i++) {
    const ps = [go("alpha"), go("beta"), go("alpha")];
    await Promise.all(ps.map((p) => p.exited));
    for (const p of ps) expect(p.exitCode).toBe(0);
    const now = run("current").out;
    expect(read(cred).claudeAiOauth.accessToken).toBe(now === "alpha" ? "tok-a" : "tok-b");
    expect(read(join(store, "alpha", "login.json")).claudeAiOauth.accessToken).toBe("tok-a");
    expect(read(join(store, "beta", "login.json")).claudeAiOauth.accessToken).toBe("tok-b");
  }
  expect(existsSync(lock)).toBe(false);
}, 20000);

test("a swap hands its notice to account-alert; a failing or missing one never stops the swap (#927)", async () => {
  twoSaved();
  const said = join(root, "alert-said");
  const fakeAlert = join(root, "fake-alert");
  writeFileSync(fakeAlert, `#!/bin/bash\necho "$@" > ${said}\nexit 3\n`, { mode: 0o755 });
  const p = Bun.spawnSync(["bash", TOOL, "use", "alpha"], { env: { ...env, CLAUDE_ACCOUNT_ALERT: fakeAlert }, stdout: "pipe", stderr: "pipe" });
  expect(p.exitCode).toBe(0);
  for (let i = 0; i < 50 && !existsSync(said); i++) await Bun.sleep(50);
  expect(readFileSync(said, "utf8").trim()).toBe("swapped beta alpha");
  const q = Bun.spawnSync(["bash", TOOL, "use", "beta"], { env: { ...env, CLAUDE_ACCOUNT_ALERT: join(root, "no-such-alert") }, stdout: "pipe", stderr: "pipe" });
  expect(q.exitCode).toBe(0);
  expect(q.stdout.toString().trim()).toBe("now beta (was alpha)");
}, 20000);

test("a half-written saved login is refused and the signed-in one stays (#927)", () => {
  twoSaved();
  const good = readFileSync(join(store, "alpha", "login.json"), "utf8");
  writeFileSync(join(store, "alpha", "login.json"), good.slice(0, Math.floor(good.length / 2)));
  const r = run("use", "alpha");
  expect(r.code).toBe(1);
  expect(r.err).toContain("saved login for alpha is unreadable");
  expect(read(cred).claudeAiOauth.accessToken).toBe("tok-b");
  expect(run("current").out).toBe("beta");
  expect(existsSync(lock)).toBe(false);
});
