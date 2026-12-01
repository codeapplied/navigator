import { test, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, claudeAncestor, diagnose, parseBindFailures, parseStalledPages, parsePortHolder, parseSsClients, probeCdp, probeHttp, probeTabs, probeTcp, readMcpEndpoint, wake, type Probes, type Wake } from "./browser-doctor";

const dir = mkdtempSync(join(tmpdir(), "navigator-browser-doctor-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const healthy: Probes = {
  sandboxed: false,
  port: 9222,
  mcpEndpoint: "http://localhost:9222",
  tcpOpen: true,
  portHolder: null,
  http: { kind: "json", body: { Browser: "Chrome/155.0.8059.40", webSocketDebuggerUrl: "ws://127.0.0.1:9222/devtools/browser/x" } },
  cdp: { ok: true, detail: "Browser.getVersion → Chrome/155" },
  tabs: { total: 2, woken: [], sleeping: [] },
  bindFailures: [],
  otherSessions: [],
};
const firstFail = (p: Partial<Probes>) => diagnose({ ...healthy, ...p }).find((s) => !s.ok);

test("diagnose passes every hop on a healthy bridge", () => {
  const steps = diagnose(healthy);
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "tunnel", "chrome", "cdp", "tabs", "session"]);
  expect(steps.every((s) => s.ok)).toBe(true);
});

test("diagnose stops at the sandbox before probing any hop", () => {
  const steps = diagnose({ ...healthy, sandboxed: true, tcpOpen: false });
  expect(steps.map((s) => s.hop)).toEqual(["sandbox"]);
  expect(steps[0].fix).toContain("outside the sandbox");
});

test("diagnose names the first broken hop", () => {
  expect(firstFail({ mcpEndpoint: undefined })?.hop).toBe("mcp");
  expect(firstFail({ mcpEndpoint: null })?.detail).toContain("launches its own browser");
  expect(firstFail({ mcpEndpoint: "http://localhost:9333" })?.detail).toContain("9333");
  expect(firstFail({ tcpOpen: false })?.detail).toContain("tunnel is down");
  expect(firstFail({ tcpOpen: false })?.fix).toContain("double-click Navigator browser");
  expect(firstFail({ http: { kind: "empty" } })?.detail).toContain("reaches no Chrome");
  expect(firstFail({ http: { kind: "timeout" } })?.detail).toContain("forwarding loop");
  expect(firstFail({ http: { kind: "json", body: { Browser: "nginx" } } })?.detail).toContain("not Chrome");
  expect(firstFail({ cdp: { ok: false, detail: "websocket error" } })?.hop).toBe("cdp");
});

test("diagnose accepts Edge and points an empty reply at the laptop checks", () => {
  expect(firstFail({ http: { kind: "json", body: { Browser: "Edg/140.0" } } })).toBeUndefined();
  const fix = firstFail({ http: { kind: "empty" } })?.fix ?? "";
  expect(fix).toContain("curl.exe -s http://127.0.0.1:9222/json/version");
  expect(fix).toContain("must have no RemoteForward");
  expect(fix).toContain('"Code" means a VS Code forwarding loop');
});

test("diagnose reports a second tunnel that sshd refused, in IST", () => {
  const fix = firstFail({ http: { kind: "empty" }, bindFailures: [Date.UTC(2026, 9, 10, 1, 59)] })?.fix ?? "";
  expect(fix).toContain("two laptop connections forward it");
  expect(fix).toContain("2026-10-10 07:29 IST");
});

test("diagnose passes the session hop and lists another Claude session as a note", () => {
  const other = { claudePid: 4242, mcpPid: 4300, cwd: "/home/joy/navigator", startedMs: Date.UTC(2026, 9, 10, 2, 0) };
  const steps = diagnose({ ...healthy, otherSessions: [other] });
  expect(steps.every((s) => s.ok)).toBe(true);
  const step = steps.find((s) => s.hop === "session");
  expect(step?.detail).toContain("1 other Claude session(s) share this Chrome, a tab each");
  expect(step?.detail).toContain("claude pid 4242 in /home/joy/navigator, started 2026-10-10 07:30 IST");
});

test("diagnose names a VM process holding the tunnel's port", () => {
  const step = firstFail({ portHolder: "bun pid 4242", http: { kind: "empty" } });
  expect(step?.hop).toBe("tunnel");
  expect(step?.detail).toBe("VM port 9222 is held by bun pid 4242, not the tunnel");
});

test("parsePortHolder names this user's listener and passes over sshd's", () => {
  expect(parsePortHolder('LISTEN 0 512 127.0.0.1:9222 0.0.0.0:* users:(("bun",pid=4242,fd=12))')).toBe("bun pid 4242");
  expect(parsePortHolder("LISTEN 0 128 127.0.0.1:9222 0.0.0.0:*\nLISTEN 0 128 [::1]:9222 [::]:*")).toBeNull();
});

test("parseSsClients reads each connected process once", () => {
  const ss = [
    '0      0      [::1]:50150 [::1]:9222 users:(("node",pid=17917,fd=10))',
    '0      0      [::1]:50152 [::1]:9222 users:(("node",pid=17917,fd=11))',
    '0      0      127.0.0.1:50160 127.0.0.1:9222 users:(("node",pid=20001,fd=9))',
  ].join("\n");
  expect(parseSsClients(ss)).toEqual([17917, 20001]);
  expect(parseSsClients("")).toEqual([]);
});

test("claudeAncestor walks up to the claude process, or null", () => {
  const parents: Record<number, number> = { 300: 200, 200: 100, 100: 1, 50: 1 };
  const names: Record<number, string> = { 300: "node", 200: "bunx", 100: "claude", 50: "bash" };
  expect(claudeAncestor(300, (p) => parents[p] ?? 0, (p) => names[p] ?? "")).toBe(100);
  expect(claudeAncestor(50, (p) => parents[p] ?? 0, (p) => names[p] ?? "")).toBeNull();
});

test("parseBindFailures reads sshd's bind errors for the port only", () => {
  const journal = [
    "1791597554.960036 navigator-vm sshd[17228]: error: bind [127.0.0.1]:9222: Address already in use",
    "1791597554.960040 navigator-vm sshd[17228]: error: bind [::1]:9333: Address already in use",
    "1791597560.000000 navigator-vm sshd[17228]: Accepted publickey for joy",
  ].join("\n");
  expect(parseBindFailures(journal, 9222)).toEqual([1791597554000]);
});

test("readMcpEndpoint finds --cdp-endpoint, tells null from no server", () => {
  const f = join(dir, "claude.json");
  writeFileSync(f, JSON.stringify({ mcpServers: { playwright: { args: ["@playwright/mcp@0.0.83", "--cdp-endpoint", "http://localhost:9222"] } } }));
  expect(readMcpEndpoint(f)).toBe("http://localhost:9222");
  writeFileSync(f, JSON.stringify({ mcpServers: { playwright: { args: ["@playwright/mcp@0.0.83"] } } }));
  expect(readMcpEndpoint(f)).toBeNull();
  writeFileSync(f, JSON.stringify({ mcpServers: {} }));
  expect(readMcpEndpoint(f)).toBeUndefined();
  expect(readMcpEndpoint(join(dir, "missing.json"))).toBeUndefined();
});

test("probes tell a closed port, an empty reply and a hang apart", async () => {
  const closed = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } });
  const closedPort = closed.port;
  closed.stop(true);
  expect(await probeTcp(closedPort)).toBe(false);

  const empty = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { open(s) { s.end(); }, data() {} } });
  expect(await probeTcp(empty.port)).toBe(true);
  expect((await probeHttp(empty.port)).kind).toBe("empty");
  empty.stop(true);

  const hang = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } });
  expect((await probeHttp(hang.port, 300)).kind).toBe("timeout");
  hang.stop(true);
});

test("probes read a Chrome-like DevTools endpoint over HTTP and websocket", async () => {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req, srv) {
      const path = new URL(req.url).pathname;
      if (path === "/json/version") return Response.json({ Browser: "Chrome/155.0.8059.40", webSocketDebuggerUrl: `ws://127.0.0.1:1/devtools/browser/abc` });
      if (path === "/devtools/browser/abc" && srv.upgrade(req)) return;
      return new Response("not found", { status: 404 });
    },
    websocket: {
      message(ws, msg) {
        const { id } = JSON.parse(String(msg));
        ws.send(JSON.stringify({ id, result: { product: "Chrome/155.0.8059.40" } }));
      },
    },
  });
  const http = await probeHttp(server.port);
  expect(http.kind).toBe("json");
  // webSocketDebuggerUrl names the laptop's port; the probe swaps in the tunnel's.
  const cdp = await probeCdp(server.port, (http as { body: { webSocketDebuggerUrl: string } }).body.webSocketDebuggerUrl);
  expect(cdp).toEqual({ ok: true, detail: "Browser.getVersion → Chrome/155.0.8059.40" });
  server.stop(true);
});

test("check wakes Chrome when the tunnel is up but Chrome was closed, then checks again", async () => {
  const probes: Probes[] = [{ ...healthy, http: { kind: "empty" }, cdp: null }, healthy];
  const woken: number[] = [];
  const steps = await check(9222, 4902, {
    probe: async () => probes.shift()!,
    wake: async (port: number): Promise<Wake> => { woken.push(port); return { ok: true, detail: "ok: Chrome/155.0.8059.40 on port 9222" }; },
  });
  expect(woken).toEqual([4902]);
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "tunnel", "wake", "chrome", "cdp", "tabs", "session"]);
  expect(steps.every((s) => s.ok)).toBe(true);
});

test("check keeps the chrome failure and adds the launcher's reason when the wake fails", async () => {
  const steps = await check(9222, 4902, {
    probe: async () => ({ ...healthy, http: { kind: "empty" }, cdp: null }),
    wake: async () => ({ ok: false, detail: "FAIL: laptop port 9222 is held by Code, not Chrome." }),
  });
  expect(steps.map((s) => `${s.hop} ${s.ok}`)).toEqual(["mcp true", "tunnel true", "wake false", "chrome false"]);
  expect(steps[2].detail).toContain("held by Code");
  expect(steps[3].fix).toContain("curl.exe");
});

test("check wakes nothing unless Chrome is all that's missing", async () => {
  let woken = 0;
  const io = (p: Partial<Probes>) => ({ probe: async () => ({ ...healthy, ...p }), wake: async () => { woken++; return { ok: true, detail: "" }; } });
  await check(9222, 4902, io({}));
  await check(9222, 4902, io({ tcpOpen: false }));
  await check(9222, 4902, io({ http: { kind: "timeout" } }));
  await check(9222, 4902, io({ sandboxed: true, http: { kind: "empty" } }));
  expect(woken).toBe(0);
});

test("wake reads the launcher's reply and names a launcher from before wake", async () => {
  const replies = [new Response("ok: Chrome/155.0.8059.40 on port 9222"), new Response("FAIL: Chrome didn't open port 9222 within 20 s.", { status: 503 })];
  const asked: string[] = [];
  const server = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch(req) { asked.push(`${req.method} ${new URL(req.url).pathname}`); return replies.shift()!; } });
  expect(await wake(server.port)).toEqual({ ok: true, detail: "ok: Chrome/155.0.8059.40 on port 9222" });
  expect(await wake(server.port)).toEqual({ ok: false, detail: "FAIL: Chrome didn't open port 9222 within 20 s." });
  expect(asked).toEqual(["POST /wake", "POST /wake"]);
  server.stop(true);

  const closed = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { data() {} } });
  const closedPort = closed.port;
  closed.stop(true);
  const old = await wake(closedPort);
  expect(old.detail).toContain("a copy from before wake");
  expect(old.fix).toContain("%USERPROFILE%\\navigator-bridge\\");

  const empty = Bun.listen({ hostname: "127.0.0.1", port: 0, socket: { open(s) { s.end(); }, data() {} } });
  expect((await wake(empty.port)).detail).toContain("wake listener didn't answer");
  empty.stop(true);
});

test("diagnose says which tabs it woke, and fails naming the ones still asleep", () => {
  const woke = diagnose({ ...healthy, tabs: { total: 3, woken: ["https://a.example/"], sleeping: [] } }).find((s) => s.hop === "tabs");
  expect(woke?.ok).toBe(true);
  expect(woke?.detail).toBe("3 tab(s) answer; woke 1 sleeping: https://a.example/");
  const steps = diagnose({ ...healthy, tabs: { total: 3, woken: [], sleeping: ["https://b.example/", "https://c.example/"] } });
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "tunnel", "chrome", "cdp", "tabs"]);
  expect(steps.at(-1)?.detail).toContain("https://b.example/, https://c.example/");
  expect(steps.at(-1)?.fix).toContain("chrome://discards");
});

// A fake browser websocket with three page tabs: A is showing, B sleeps until
// activated, C never answers. Records every activation, in order.
function fakeChrome(deaf: string[] = ["B", "C"]) {
  const activated: string[] = [];
  const awake = new Set(["A"]);
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch(req, srv) { if (srv.upgrade(req)) return; return new Response("no", { status: 404 }); },
    websocket: {
      message(ws, raw) {
        const { id, method, params, sessionId } = JSON.parse(String(raw));
        const reply = (result: object) => ws.send(JSON.stringify({ id, result, ...(sessionId ? { sessionId } : {}) }));
        if (method === "Target.getTargets") reply({ targetInfos: ["A", "B", "C"].map((n) => ({ targetId: n, type: "page", url: `https://${n.toLowerCase()}.example/` })).concat([{ targetId: "W", type: "service_worker", url: "sw.js" }]) });
        else if (method === "Target.attachToTarget") { if (params.targetId === "C" ? deaf.includes("C") : deaf.includes(params.targetId) && !awake.has(params.targetId)) return; reply({ sessionId: params.targetId }); }
        else if (method === "Runtime.evaluate") reply({ result: { value: sessionId === "A" && !activated.length ? "visible" : "hidden" } });
        else if (method === "Target.activateTarget") { activated.push(params.targetId); awake.add(params.targetId); reply({}); }
        else reply({});
      },
    },
  });
  return { server, activated };
}

test("probeTabs wakes a sleeping tab, reports one that stays asleep, and ends on the tab that was showing", async () => {
  const { server, activated } = fakeChrome();
  const tabs = await probeTabs(server.port, "ws://127.0.0.1:1/devtools/browser/x", 300, 50);
  expect(tabs).toEqual({ total: 3, woken: ["https://b.example/"], sleeping: ["https://c.example/"] });
  expect(activated).toEqual(["B", "C", "A"]);
  server.stop(true);
});

test("probeTabs wakes nothing when every tab answers", async () => {
  const { server, activated } = fakeChrome([]);
  const tabs = await probeTabs(server.port, "ws://127.0.0.1:1/devtools/browser/x", 300, 50);
  expect(tabs).toEqual({ total: 3, woken: [], sleeping: [] });
  expect(activated).toEqual([]);
  server.stop(true);
});

// #1050: CDP answers on every tab, yet Playwright's own browser_tabs list never does.
const attach = (id: string, type: string, title: string, url: string) =>
  `x pw:protocol RECV ◀ {"method":"Target.attachedToTarget","params":{"sessionId":"${id}","targetInfo":{"targetId":"T${id}","type":"${type}","title":"${title}","url":"${url}","attached":true}}}`;
const world = (id: string) => `x pw:protocol SEND ► {"id":9,"method":"Page.createIsolatedWorld","sessionId":"${id}"}`;

test("parseStalledPages names a page that never got createIsolatedWorld", () => {
  const trace = [attach("A1", "page", "Resume", "https://a.test/"), attach("B2", "page", "about:blank", "about:blank"),
    attach("C3", "browser_ui", "Omnibox", "chrome://omnibox"), world("A1")].join("\n");
  expect(parseStalledPages(trace)).toEqual(["about:blank | about:blank"]);
  expect(parseStalledPages(attach("A1", "page", "R", "https://a.test/") + "\n" + world("A1"))).toEqual([]);
});

test("diagnose fails the playwright hop naming the stalled tab, and passes when it answers", () => {
  const stalled = firstFail({ playwright: { ok: false, ms: 20000, detail: "no answer in 20 s", stalled: ["about:blank | about:blank"] } });
  expect(stalled?.hop).toBe("playwright");
  expect(stalled?.detail).toContain("about:blank | about:blank");
  expect(diagnose({ ...healthy, playwright: { ok: true, ms: 800, detail: "answered", stalled: [] } }).map((s) => s.hop)).toContain("playwright");
  expect(firstFail({ playwright: { ok: true, ms: 800, detail: "answered", stalled: [] } })).toBeUndefined();
});

test("the stalled-tab advice differs on the dedicated Playwright Chrome (9224) (#1050)", () => {
  const stall = { ok: false, ms: 20000, detail: "no answer", stalled: ["x | y"] };
  expect(firstFail({ playwright: stall })?.fix).toContain("Use the dedicated Playwright Chrome");
  expect(firstFail({ port: 9224, mcpEndpoint: "http://localhost:9224", playwright: stall })?.fix).toContain("Even the dedicated Playwright Chrome stalled");
});
