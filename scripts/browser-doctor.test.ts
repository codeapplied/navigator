import { test, expect, afterAll } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { claudeAncestor, diagnose, parseBindFailures, parsePortHolder, parseSsClients, probeCdp, probeHttp, probeTcp, readMcpEndpoint, type Probes } from "./browser-doctor";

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
  bindFailures: [],
  otherSessions: [],
};
const firstFail = (p: Partial<Probes>) => diagnose({ ...healthy, ...p }).find((s) => !s.ok);

test("diagnose passes every hop on a healthy bridge", () => {
  const steps = diagnose(healthy);
  expect(steps.map((s) => s.hop)).toEqual(["mcp", "tunnel", "chrome", "cdp", "session"]);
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

test("diagnose fails when another Claude session drives the same Chrome", () => {
  const other = { claudePid: 4242, mcpPid: 4300, cwd: "/home/joy/navigator", startedMs: Date.UTC(2026, 9, 10, 2, 0) };
  const step = firstFail({ otherSessions: [other] });
  expect(step?.hop).toBe("session");
  expect(step?.detail).toContain("claude pid 4242 in /home/joy/navigator, started 2026-10-10 07:30 IST");
  expect(step?.fix).toContain("One browser session at a time");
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
