import { test, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { check, chromeArgs, chromePaths, claudeAncestor, diagnose, parseStalledPages, parsePortHolder, parseSsClients, probeCdp, probeHttp, probeTabs, probeTcp, readMcpEndpoint, type Opened, type Probes } from "./browser-doctor";

const dir = mkdtempSync(join(tmpdir(), "navigator-browser-doctor-test-"));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const healthy: Probes = {
  sandboxed: false,
  port: 9224,
  mcpEndpoint: "http://127.0.0.1:9224",
  tcpOpen: true,
  portHolder: null,
  http: { kind: "json", body: { Browser: "Chrome/155.0.8059.40", webSocketDebuggerUrl: "ws://127.0.0.1:9224/devtools/browser/x" } },
  cdp: { ok: true, detail: "Browser.getVersion → Chrome/155" },
  tabs: { total: 2, woken: [], sleeping: [] },
  otherSessions: [],
};
const firstFail = (p: Partial<Probes>) => diagnose({ ...healthy, ...p }).find((s) => !s.ok);

test("diagnose passes every hop when Chrome is well", () => {
  const steps = diagnose(healthy);
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "port", "chrome", "cdp", "tabs", "session"]);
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
  expect(firstFail({ tcpOpen: false })?.detail).toContain("that Chrome is closed");
  expect(firstFail({ http: { kind: "empty" } })?.detail).toContain("empty reply");
  expect(firstFail({ http: { kind: "timeout" } })?.detail).toContain("open but slow");
  expect(firstFail({ http: { kind: "json", body: { Browser: "nginx" } } })?.detail).toContain("not Chrome");
  expect(firstFail({ cdp: { ok: false, detail: "websocket error" } })?.hop).toBe("cdp");
});

test("diagnose accepts Edge", () => {
  expect(firstFail({ http: { kind: "json", body: { Browser: "Edg/140.0" } } })).toBeUndefined();
});

test("a closed Chrome that isn't Claude's own is not offered to be opened", () => {
  expect(firstFail({ tcpOpen: false })?.fix).toContain("it opens a fresh one");
  expect(firstFail({ port: 9222, mcpEndpoint: "http://127.0.0.1:9222", tcpOpen: false })?.fix).toContain("the doctor doesn't open it");
});

test("diagnose passes the session hop and lists another Claude session as a note", () => {
  const other = { claudePid: 4242, mcpPid: 4300, cwd: "/home/joy/navigator", startedMs: Date.UTC(2026, 9, 10, 2, 0) };
  const steps = diagnose({ ...healthy, otherSessions: [other] });
  expect(steps.every((s) => s.ok)).toBe(true);
  const step = steps.find((s) => s.hop === "session");
  expect(step?.detail).toContain("1 other Claude session(s) share this Chrome, a tab each");
  expect(step?.detail).toContain("claude pid 4242 in /home/joy/navigator, started 2026-10-10 07:30 IST");
});

test("diagnose names an Ubuntu process holding Chrome's port, open or not", () => {
  for (const tcpOpen of [true, false]) {
    const step = firstFail({ portHolder: "bun pid 4242", tcpOpen, http: { kind: "empty" } });
    expect(step?.hop).toBe("port");
    expect(step?.detail).toBe("port 9224 is held by bun pid 4242 in Ubuntu, not Chrome");
  }
});

test("parsePortHolder names an Ubuntu listener, and none when ss lists nothing", () => {
  expect(parsePortHolder('LISTEN 0 512 127.0.0.1:9224 0.0.0.0:* users:(("bun",pid=4242,fd=12))')).toBe("bun pid 4242");
  expect(parsePortHolder("")).toBeNull();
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

// #1423: WSL's mirrored networking drops a connection to a closed Windows port, so it neither opens nor
// fails. The old probe waited on it for good, and the doctor printed nothing in 110 s.
test("probeTcp calls a port that never answers closed, in the time given", async () => {
  const started = Date.now();
  expect(await probeTcp(9224, 200, (() => new Promise(() => {})) as unknown as typeof Bun.connect)).toBe(false);
  expect(Date.now() - started).toBeLessThan(2000);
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
  // webSocketDebuggerUrl names another port; the probe uses the one asked for.
  const cdp = await probeCdp(server.port, (http as { body: { webSocketDebuggerUrl: string } }).body.webSocketDebuggerUrl);
  expect(cdp).toEqual({ ok: true, detail: "Browser.getVersion → Chrome/155.0.8059.40" });
  server.stop(true);
});

test("check opens Claude's Chrome when it is closed, then checks again", async () => {
  const probes: Probes[] = [{ ...healthy, tcpOpen: false, http: { kind: "refused" }, cdp: null }, healthy];
  const opened: number[] = [];
  const steps = await check(9224, {
    probe: async () => probes.shift()!,
    open: async (port: number): Promise<Opened> => { opened.push(port); return { ok: true, detail: "Claude's Chrome was closed: opened it" }; },
  });
  expect(opened).toEqual([9224]);
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "open", "port", "chrome", "cdp", "tabs", "session"]);
  expect(steps.every((s) => s.ok)).toBe(true);
});

test("check says why Chrome didn't open, with its fix", async () => {
  const steps = await check(9224, {
    probe: async () => ({ ...healthy, tcpOpen: false, http: { kind: "refused" }, cdp: null }),
    open: async () => ({ ok: false, detail: "no Chrome at /mnt/c/x", fix: "Check drive C" }),
  });
  expect(steps.map((s) => `${s.hop} ${s.ok}`)).toEqual(["mcp true", "open false"]);
  expect(steps[1].fix).toBe("Check drive C");
});

test("check opens nothing when Chrome is open, slow, held by another program, sandboxed, or not Claude's", async () => {
  let opened = 0;
  const io = (p: Partial<Probes>) => ({ probe: async () => ({ ...healthy, ...p }), open: async () => { opened++; return { ok: true, detail: "" }; } });
  await check(9224, io({}));
  await check(9224, io({ http: { kind: "timeout" } }));
  await check(9224, io({ tcpOpen: false, portHolder: "bun pid 4242" }));
  await check(9224, io({ sandboxed: true, tcpOpen: false }));
  await check(9222, io({ port: 9222, mcpEndpoint: "http://127.0.0.1:9222", tcpOpen: false }));
  expect(opened).toBe(0);
});

test("chromePaths looks in all three install places, the user's own included", () => {
  expect(chromePaths("C:\\Users\\O'Brien Test\\AppData\\Local")).toEqual([
    "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe",
    "/mnt/c/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/mnt/c/Users/O'Brien Test/AppData/Local/Google/Chrome/Application/chrome.exe",
  ]);
});

test("Claude's Chrome gets its own profile, never the job seeker's", () => {
  const args = chromeArgs("C:\\Users\\O'Brien Test\\AppData\\Local");
  expect(args).toContain("--remote-debugging-port=9224");
  expect(args).toContain("--user-data-dir=C:\\Users\\O'Brien Test\\AppData\\Local\\navigator-chrome-pw");
});

test("diagnose says which tabs it woke, and fails naming the ones still asleep", () => {
  const woke = diagnose({ ...healthy, tabs: { total: 3, woken: ["https://a.example/"], sleeping: [] } }).find((s) => s.hop === "tabs");
  expect(woke?.ok).toBe(true);
  expect(woke?.detail).toBe("3 tab(s) answer; woke 1 sleeping: https://a.example/");
  const steps = diagnose({ ...healthy, tabs: { total: 3, woken: [], sleeping: ["https://b.example/", "https://c.example/"] } });
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "port", "chrome", "cdp", "tabs"]);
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
  expect(firstFail({ port: 9222, mcpEndpoint: "http://127.0.0.1:9222", playwright: stall })?.fix).toContain("Use the dedicated Playwright Chrome");
  expect(firstFail({ playwright: stall })?.fix).toContain("Even the dedicated Playwright Chrome stalled");
});
