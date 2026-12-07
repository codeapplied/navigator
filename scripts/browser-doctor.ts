// Checks the browser bridge hop by hop (#98): Playwright MCP on the VM drives
// the laptop's Chrome through an SSH reverse tunnel. Every broken hop looks the
// same from the VM ("Empty reply from server"), so this probes each hop in
// order and names the first broken one, with its fix.
//
//   Playwright MCP config → VM port (tunnel) → HTTP /json/version (Chrome) → CDP websocket → every tab answers → other sessions (a note)
//
// The laptop end is scripts/laptop/browser-bridge.ps1 (the "Navigator browser"
// shortcut): it starts Chrome and owns the tunnel. Claude sessions share
// Chrome, a tab each (#600): the session hop lists the others as a note.
//
// When the tunnel is up but Chrome was closed, the doctor asks the launcher to
// open it, through the tunnel's wake port (#141), and checks again.
//
// A tab Chrome's Memory Saver put to sleep never answers page-level CDP, and
// Playwright's connectOverCDP waits for every tab, so one sleeping tab hangs
// every call at initializeServer for 30 s (#417). The tabs hop asks each page
// to answer, wakes any that doesn't, and fails naming the ones that stay asleep.
//
// Run: bun scripts/browser-doctor.ts [port]   (exit 1 when a hop fails)
import { readFileSync, readlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type Http =
  | { kind: "json"; body: { Browser?: string; webSocketDebuggerUrl?: string } }
  | { kind: "refused" }
  | { kind: "empty" }
  | { kind: "timeout" }
  | { kind: "other"; detail: string };

export interface Probes {
  sandboxed: boolean; // run inside Claude Code's sandbox, where the VM's ports are hidden (#101)
  port: number;
  mcpEndpoint: string | null | undefined; // undefined: no playwright MCP server configured
  tcpOpen: boolean;
  portHolder: string | null; // a process of this user listening on the VM port instead of sshd's tunnel, e.g. "bun pid 4242"
  http: Http;
  cdp: { ok: boolean; detail: string } | null; // null: not tried
  tabs: Tabs | null; // null: not tried
  bindFailures: number[]; // epoch ms of sshd "bind ...:<port>: Address already in use"
  otherSessions: Session[]; // Claude sessions, other than this one, whose Playwright MCP holds a connection to the port
  playwright?: PlaywrightProbe | null; // Playwright's own browser_tabs call; null or absent: not tried
}

// Playwright's own server asked for browser_tabs list (#1050). The CDP probes above
// can all answer while this call never does: one page never gets Playwright's
// Page.createIsolatedWorld, and the list waits on it. stalled names those pages.
export interface PlaywrightProbe { ok: boolean; ms: number; detail: string; stalled: string[] }

export interface Tabs { total: number; woken: string[]; sleeping: string[] } // addresses of the tabs woken, and of those still asleep

export interface Session { claudePid: number; mcpPid: number; cwd: string; startedMs: number }

export interface Step { hop: string; ok: boolean; detail: string; fix?: string }

const LAUNCHER = "double-click Navigator browser (scripts/laptop/browser-bridge.ps1)";

export const WAKE_PORT = 4902;
export const PW_PORT = 9224; // the Chrome only Playwright drives (#1050)

export function ist(ms: number): string {
  return new Date(ms + 330 * 60_000).toISOString().slice(0, 16).replace("T", " ") + " IST";
}

function laptopEndFix(port: number): string {
  return [
    `On the laptop, in PowerShell: curl.exe -s http://127.0.0.1:${port}/json/version`,
    `  - prints nothing: Chrome isn't serving the port. Close every navigator-chrome window, then ${LAUNCHER}.`,
    `  - prints JSON: the tunnel points elsewhere. The navigator-vm entry in ~/.ssh/config must have no RemoteForward (the launcher owns the tunnel, to 127.0.0.1, not localhost, which can resolve to IPv6 ::1). Fix it, reconnect VS Code, close the launcher window and ${LAUNCHER} again.`,
    `  - also: netstat -ano | findstr :${port} | findstr LISTENING, then Get-Process -Id <pid>. "Code" means a VS Code forwarding loop: Ports panel → Stop Forwarding Port ${port}.`,
  ].join("\n");
}

export function diagnose(p: Probes): Step[] {
  const steps: Step[] = [];

  // On Linux a sandboxed command's localhost is its own, so every port probe
  // would read as a down tunnel whatever the bridge's state.
  if (p.sandboxed) {
    steps.push({ hop: "sandbox", ok: false, detail: "running inside Claude Code's sandbox, where VM ports are hidden: no hop can be checked",
      fix: "Run it again outside the sandbox (Bash with dangerouslyDisableSandbox: true), as CLAUDE.md's Browser bridge says." });
    return steps;
  }

  if (p.mcpEndpoint === undefined) {
    steps.push({ hop: "mcp", ok: false, detail: "no playwright MCP server in ~/.claude.json",
      fix: `claude mcp add playwright --scope user -- bunx @playwright/mcp@0.0.83 --cdp-endpoint http://localhost:${p.port}` });
    return steps;
  }
  const mcpPort = p.mcpEndpoint ? Number(new URL(p.mcpEndpoint).port) : NaN;
  if (mcpPort !== p.port) {
    steps.push({ hop: "mcp", ok: false,
      detail: p.mcpEndpoint ? `playwright MCP uses ${p.mcpEndpoint}, not port ${p.port}` : "playwright MCP has no --cdp-endpoint: it launches its own browser on the VM",
      fix: `claude mcp remove playwright -s user, then add it again with --cdp-endpoint http://localhost:${p.port}` });
    return steps;
  }
  steps.push({ hop: "mcp", ok: true, detail: `playwright MCP → ${p.mcpEndpoint}` });

  const twoTunnels = p.bindFailures.length
    ? `sshd refused a second tunnel on port ${p.port} (last at ${ist(Math.max(...p.bindFailures))}): two laptop connections forward it. Remove RemoteForward from the navigator-vm entry in ~/.ssh/config, keep the launcher. After the laptop sleeps or a connection is reset, the old connection holds the port until the VM's TCP gives up on it (about 2 min); the launcher retries on its own.`
    : undefined;

  if (!p.tcpOpen) {
    steps.push({ hop: "tunnel", ok: false, detail: `nothing listens on VM port ${p.port}: the tunnel is down`,
      fix: `On the laptop, ${LAUNCHER}. If its window is already open, its last line says why the tunnel is down.\nSince #956 the VM's port rule refuses every account but navi-browse (a refusal reads the same as a closed port): run this check as navi-browse, through the browsing chat.` });
    return steps;
  }
  if (p.portHolder) {
    steps.push({ hop: "tunnel", ok: false, detail: `VM port ${p.port} is held by ${p.portHolder}, not the tunnel`,
      fix: `Stop that process on the VM (kill <pid>, after checking what it is); the launcher's next retry, within 10 s, opens the tunnel.` });
    return steps;
  }
  steps.push({ hop: "tunnel", ok: true, detail: `VM port ${p.port} listens` });

  const h = p.http;
  if (h.kind !== "json") {
    const detail = {
      refused: "the port closed between checks",
      empty: "the tunnel is up but its laptop end reaches no Chrome (empty reply)",
      timeout: "no answer within 3 s: the laptop end hangs, often a forwarding loop or a laptop asleep",
      other: h.kind === "other" ? `unexpected answer: ${h.detail}` : "",
    }[h.kind];
    steps.push({ hop: "chrome", ok: false, detail, fix: [laptopEndFix(p.port), twoTunnels].filter(Boolean).join("\n") });
    return steps;
  }
  const browser = h.body.Browser ?? "";
  if (!/^(Chrome|HeadlessChrome|Edg)\//.test(browser)) {
    steps.push({ hop: "chrome", ok: false, detail: `port ${p.port} answers as "${browser || "unknown"}", not Chrome`, fix: laptopEndFix(p.port) });
    return steps;
  }
  steps.push({ hop: "chrome", ok: true, detail: browser });

  if (!p.cdp?.ok) {
    steps.push({ hop: "cdp", ok: false, detail: `HTTP answers but the DevTools websocket fails: ${p.cdp?.detail ?? "not tried"}`,
      fix: `Close every navigator-chrome window on the laptop, then ${LAUNCHER}.` });
    return steps;
  }
  steps.push({ hop: "cdp", ok: true, detail: p.cdp.detail });

  if (p.tabs?.sleeping.length) {
    steps.push({ hop: "tabs", ok: false, detail: `${p.tabs.sleeping.length} tab(s) don't answer even after a wake, so every Playwright call would hang 30 s: ${p.tabs.sleeping.join(", ")}`,
      fix: "Close those tabs on the laptop's Chrome (or open chrome://discards and reload them), then run the doctor again." });
    return steps;
  }
  if (p.tabs) {
    const woke = p.tabs.woken.length ? `; woke ${p.tabs.woken.length} sleeping: ${p.tabs.woken.join(", ")}` : "";
    steps.push({ hop: "tabs", ok: true, detail: `${p.tabs.total} tab(s) answer${woke}` });
  }

  if (p.playwright && !p.playwright.ok) {
    const named = p.playwright.stalled.length ? ` Tab(s) Playwright never finished attaching to: ${p.playwright.stalled.join(", ")}.` : "";
    steps.push({ hop: "playwright", ok: false, detail: `${p.playwright.detail}.${named}`,
      fix: p.playwright.stalled.length
        ? p.port === PW_PORT
          ? "Even the dedicated Playwright Chrome stalled on those tabs: close its window (the launcher reopens it on the next wake), then run the doctor again."
          : "Chrome gave no answer to Playwright for those background tabs (which tabs varies between runs), so every call hangs. Use the dedicated Playwright Chrome (port 9224, no human tabs, tabs kept awake by launch flags)."
        : "Run the doctor again; if it repeats, run Playwright's server with DEBUG=pw:protocol and look for a page with no Page.createIsolatedWorld." });
    return steps;
  }
  if (p.playwright) steps.push({ hop: "playwright", ok: true, detail: `browser_tabs list answered in ${(p.playwright.ms / 1000).toFixed(1)} s` });

  if (p.otherSessions.length) {
    const list = p.otherSessions.map((s) => `claude pid ${s.claudePid} in ${s.cwd}, started ${ist(s.startedMs)}`).join("; ");
    steps.push({ hop: "session", ok: true, detail: `${p.otherSessions.length} other Claude session(s) share this Chrome, a tab each: ${list}` });
    return steps;
  }
  steps.push({ hop: "session", ok: true, detail: "no other Claude session drives this Chrome" });
  return steps;
}

// ---- probes ----

export function readMcpEndpoint(claudeJson = join(homedir(), ".claude.json")): string | null | undefined {
  let server: { args?: string[] } | undefined;
  try { server = JSON.parse(readFileSync(claudeJson, "utf8")).mcpServers?.playwright; } catch { return undefined; }
  if (!server) return undefined;
  const args = server.args ?? [];
  const i = args.indexOf("--cdp-endpoint");
  return i >= 0 ? args[i + 1] ?? null : null;
}

export async function probeTcp(port: number, host = "127.0.0.1"): Promise<boolean> {
  try {
    const socket = await Bun.connect({ hostname: host, port, socket: { data() {} } });
    socket.end();
    return true;
  } catch {
    return false;
  }
}

export async function probeHttp(port: number, timeoutMs = 3000): Promise<Http> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(timeoutMs) });
    const text = await res.text();
    try { return { kind: "json", body: JSON.parse(text) }; } catch { return { kind: "other", detail: `HTTP ${res.status}, not JSON` }; }
  } catch (e) {
    const err = e as { name?: string; code?: string; message?: string };
    if (err.name === "TimeoutError" || err.name === "AbortError") return { kind: "timeout" };
    if (err.code === "ConnectionRefused" || /refused/i.test(err.message ?? "")) return { kind: "refused" };
    if (err.code === "ECONNRESET" || /closed unexpectedly|socket hang up|empty reply|reset/i.test(err.message ?? "")) return { kind: "empty" };
    return { kind: "other", detail: err.code ?? err.message ?? String(e) };
  }
}

// Opens the browser websocket (as Playwright's connectOverCDP does) and asks
// Browser.getVersion. The URL's host is the laptop's; the tunnel maps it to
// the same port here.
export async function probeCdp(port: number, wsUrl: string, timeoutMs = 3000): Promise<{ ok: boolean; detail: string }> {
  const url = new URL(wsUrl);
  url.hostname = "127.0.0.1";
  url.port = String(port);
  return new Promise((resolve) => {
    const ws = new WebSocket(url.toString());
    const done = (r: { ok: boolean; detail: string }) => { clearTimeout(timer); try { ws.close(); } catch {} resolve(r); };
    const timer = setTimeout(() => done({ ok: false, detail: `no reply within ${timeoutMs} ms` }), timeoutMs);
    ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Browser.getVersion" }));
    ws.onmessage = (m) => {
      const msg = JSON.parse(String(m.data));
      if (msg.id === 1) done(msg.result ? { ok: true, detail: `Browser.getVersion → ${msg.result.product}` } : { ok: false, detail: JSON.stringify(msg.error) });
    };
    ws.onerror = () => done({ ok: false, detail: "websocket error" });
  });
}

interface Target { targetId: string; type: string; url: string }

// Asks each page tab to answer (attach, then Runtime.evaluate, 2.5 s) as
// Playwright's connectOverCDP needs. A tab that doesn't is woken with
// Target.activateTarget and asked again; the tab that was showing is
// activated last, so the laptop's screen ends where it began.
export async function probeTabs(port: number, wsUrl: string, answerMs = 2500, settleMs = 500): Promise<Tabs> {
  const url = new URL(wsUrl);
  url.hostname = "127.0.0.1";
  url.port = String(port);
  const ws = new WebSocket(url.toString());
  await new Promise<void>((res, rej) => { ws.onopen = () => res(); ws.onerror = () => rej(new Error("websocket error")); });
  let nextId = 1;
  const pending = new Map<number, (m: { result?: any; error?: unknown }) => void>();
  ws.onmessage = (m) => { const msg = JSON.parse(String(m.data)); pending.get(msg.id)?.(msg); pending.delete(msg.id); };
  const call = (method: string, params: object = {}, sessionId?: string, timeoutMs = answerMs) =>
    new Promise<{ result?: any; error?: unknown } | null>((res) => {
      const id = nextId++;
      const timer = setTimeout(() => { pending.delete(id); res(null); }, timeoutMs);
      pending.set(id, (m) => { clearTimeout(timer); res(m); });
      ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  // The tab's document.visibilityState, or null when it doesn't answer in time.
  const ask = async (t: Target): Promise<string | null> => {
    const started = Date.now();
    const att = await call("Target.attachToTarget", { targetId: t.targetId, flatten: true });
    const sessionId = att?.result?.sessionId;
    if (!sessionId) return null;
    const left = Math.max(answerMs - (Date.now() - started), 100);
    const ev = await call("Runtime.evaluate", { expression: "document.visibilityState", returnByValue: true }, sessionId, left);
    void call("Target.detachFromTarget", { sessionId }, undefined, 500);
    return ev?.result?.result?.value ?? null;
  };
  try {
    const got = await call("Target.getTargets", {}, undefined, 3000);
    const pages: Target[] = (got?.result?.targetInfos ?? []).filter((t: Target) => t.type === "page");
    const states = await Promise.all(pages.map(ask));
    const asleep = pages.filter((_, i) => states[i] === null);
    if (!asleep.length) return { total: pages.length, woken: [], sleeping: [] };
    const showing = pages.find((_, i) => states[i] === "visible");
    for (const t of asleep) await call("Target.activateTarget", { targetId: t.targetId });
    await new Promise((r) => setTimeout(r, settleMs));
    const again = await Promise.all(asleep.map(ask));
    if (showing) await call("Target.activateTarget", { targetId: showing.targetId });
    return {
      total: pages.length,
      woken: asleep.filter((_, i) => again[i] !== null).map((t) => t.url),
      sleeping: asleep.filter((_, i) => again[i] === null).map((t) => t.url),
    };
  } finally {
    try { ws.close(); } catch {}
  }
}

// Pages of a pw:protocol trace that were attached but never got createIsolatedWorld:
// the ones a browser_tabs list is still waiting on. Each is "title | url".
export function parseStalledPages(trace: string): string[] {
  const pages = new Map<string, string>();
  const done = new Set<string>();
  for (const l of trace.split("\n")) {
    const a = /attachedToTarget","params":\{"sessionId":"(\w+)","targetInfo":\{"targetId":"\w+","type":"(\w+)","title":"([^"]*)","url":"([^"]*)"/.exec(l);
    if (a && a[2] === "page") pages.set(a[1], `${a[3]} | ${a[4]}`.slice(0, 120));
    if (l.includes("createIsolatedWorld")) { const s = /"sessionId":"(\w+)"/.exec(l); if (s) done.add(s[1]); }
  }
  return [...pages].filter(([id]) => !done.has(id)).map(([, t]) => t);
}

// Runs Playwright's own MCP server against the port and asks it for browser_tabs
// list, as a chat does. No tab is navigated or changed.
export async function probePlaywright(port: number, timeoutMs = 20_000): Promise<PlaywrightProbe> {
  const started = Date.now();
  const proc = Bun.spawn(["bunx", "@playwright/mcp@0.0.83", "--cdp-endpoint", `http://127.0.0.1:${port}`], {
    stdin: "pipe", stdout: "pipe", stderr: "pipe", env: { ...process.env, DEBUG: "pw:protocol" },
  });
  let trace = "";
  let out = "";
  const drain = async (stream: ReadableStream<Uint8Array>, into: (t: string) => void) => {
    const dec = new TextDecoder();
    try { for await (const c of stream as any) into(dec.decode(c)); } catch {}
  };
  void drain(proc.stderr as ReadableStream<Uint8Array>, (t) => { trace += t; });
  const answered = new Promise<boolean>((res) => {
    void drain(proc.stdout as ReadableStream<Uint8Array>, (t) => { out += t; if (/"id":2[,}]/.test(out)) res(true); });
  });
  const send = (o: object) => proc.stdin.write(JSON.stringify(o) + "\n");
  send({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "browser-doctor", version: "1" } } });
  send({ jsonrpc: "2.0", method: "notifications/initialized" });
  send({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "browser_tabs", arguments: { action: "list" } } });
  proc.stdin.flush();
  const ok = await Promise.race([answered, new Promise<boolean>((r) => setTimeout(() => r(false), timeoutMs))]);
  const ms = Date.now() - started;
  const stalled = ok ? [] : parseStalledPages(trace);
  try { proc.kill(); } catch {}
  return { ok, ms, stalled, detail: ok ? "answered" : `Playwright's browser_tabs list gave no answer in ${timeoutMs / 1000} s although every CDP probe answered` };
}

export function parseBindFailures(journal: string, port: number): number[] {
  const re = new RegExp(`^(\\d+)\\.\\d+ .*sshd.*bind \\[[^\\]]*\\]:${port}: Address already in use`);
  return journal.split("\n").flatMap((line) => {
    const m = re.exec(line);
    return m ? [Number(m[1]) * 1000] : [];
  });
}

function readJournal(): string {
  const r = Bun.spawnSync(["journalctl", "--since", "-15min", "--no-pager", "-q", "-o", "short-unix"], { stderr: "ignore" });
  return r.success ? r.stdout.toString() : "";
}

// PIDs of processes holding an established connection to the port, from
// `ss -tnpH state established '( dport = :<port> )'`. ss shows only this
// user's processes, so sshd's end of the tunnel never appears.
export function parseSsClients(ss: string): number[] {
  return [...new Set([...ss.matchAll(/pid=(\d+)/g)].map((m) => Number(m[1])))];
}

function parentPid(pid: number): number {
  try {
    const stat = readFileSync(`/proc/${pid}/stat`, "utf8");
    return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[1]);
  } catch {
    return 0;
  }
}

function comm(pid: number): string {
  try { return readFileSync(`/proc/${pid}/comm`, "utf8").trim(); } catch { return ""; }
}

export function claudeAncestor(pid: number, parent = parentPid, name = comm): number | null {
  for (let p = pid; p > 1; p = parent(p)) if (name(p) === "claude") return p;
  return null;
}

function startedMs(pid: number): number {
  const r = Bun.spawnSync(["ps", "-o", "lstart=", "-p", String(pid)], { env: { ...process.env, TZ: "UTC", LC_ALL: "C" } });
  return Date.parse(r.stdout.toString().trim() + " UTC") || 0;
}

function probeOtherSessions(port: number): Session[] {
  const r = Bun.spawnSync(["ss", "-tnpH", "state", "established", `( dport = :${port} )`], { stderr: "ignore" });
  const mine = claudeAncestor(process.pid);
  const seen = new Set<number>();
  return parseSsClients(r.success ? r.stdout.toString() : "").flatMap((mcpPid) => {
    const claudePid = claudeAncestor(mcpPid);
    if (!claudePid || claudePid === mine || seen.has(claudePid)) return [];
    seen.add(claudePid);
    let cwd = "?";
    try { cwd = readlinkSync(`/proc/${claudePid}/cwd`); } catch {}
    return [{ claudePid, mcpPid, cwd, startedMs: startedMs(claudePid) }];
  });
}

// The tunnel's listener belongs to sshd (root), which ss shows without a
// process; a process ss does name is this user's, holding the port instead.
export function parsePortHolder(ss: string): string | null {
  const m = /users:\(\("([^"]+)",pid=(\d+)/.exec(ss);
  return m ? `${m[1]} pid ${m[2]}` : null;
}

function probePortHolder(port: number): string | null {
  const r = Bun.spawnSync(["ss", "-tlnpH", `( sport = :${port} )`], { stderr: "ignore" });
  return r.success ? parsePortHolder(r.stdout.toString()) : null;
}

export interface Wake { ok: boolean; detail: string; fix?: string }

const COPY_LAUNCHER = `Copy scripts/laptop/browser-bridge.ps1 to %USERPROFILE%\\navigator-bridge\\, close the launcher window, then ${LAUNCHER}.`;

// Asks the launcher to open Chrome. It replies once Chrome answers (up to
// 20 s): 200, or 503 with its chrome line saying why not.
export async function wake(port: number, timeoutMs = 50_000): Promise<Wake> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/wake`, { method: "POST", signal: AbortSignal.timeout(timeoutMs) });
    const text = (await res.text()).trim();
    return { ok: res.ok, detail: text || `HTTP ${res.status}` };
  } catch (e) {
    const err = e as { name?: string; code?: string; message?: string };
    if (err.name === "TimeoutError" || err.name === "AbortError") return { ok: false, detail: `the launcher gave no answer within ${timeoutMs / 1000} s` };
    if (err.code === "ConnectionRefused" || /refused/i.test(err.message ?? ""))
      return { ok: false, detail: `nothing listens on VM port ${port}: the launcher on the laptop is a copy from before wake`, fix: COPY_LAUNCHER };
    return { ok: false, detail: `the launcher's wake listener didn't answer (${err.code ?? err.message ?? String(e)}): its window says why`,
      fix: `Read the launcher window's wake line. A copy from before wake: ${COPY_LAUNCHER}` };
  }
}

// Probes and diagnoses. When the tunnel is up but nothing answers at the laptop
// end, Chrome was closed: ask the launcher to open it, then check again.
export async function check(port: number, wakePort: number, io = { probe, wake }): Promise<Step[]> {
  const p = await io.probe(port);
  const steps = diagnose(p);
  const last = steps.at(-1);
  if (last?.ok || last?.hop !== "chrome" || p.http.kind !== "empty") return steps;
  const w = await io.wake(wakePort);
  if (!w.ok) return [...steps.slice(0, -1), { hop: "wake", ok: false, detail: `asked the launcher to open Chrome: ${w.detail}`, fix: w.fix }, last];
  const again = diagnose(await io.probe(port));
  const i = again.findIndex((s) => s.hop === "chrome");
  again.splice(i < 0 ? again.length : i, 0, { hop: "wake", ok: true, detail: "Chrome was closed: the launcher opened it" });
  return again;
}

export async function probe(port: number): Promise<Probes> {
  const mcpEndpoint = readMcpEndpoint();
  const tcpOpen = await probeTcp(port);
  const http: Http = tcpOpen ? await probeHttp(port) : { kind: "refused" };
  const ws = http.kind === "json" ? http.body.webSocketDebuggerUrl : undefined;
  const cdp = ws ? await probeCdp(port, ws) : null;
  const tabs = ws && cdp?.ok ? await probeTabs(port, ws).catch(() => null) : null;
  const portHolder = tcpOpen ? probePortHolder(port) : null;
  const playwright = tabs && !tabs.sleeping.length ? await probePlaywright(port).catch(() => null) : null;
  return { sandboxed: process.env.SANDBOX_RUNTIME === "1", port, mcpEndpoint, tcpOpen, portHolder, http, cdp, tabs, playwright, bindFailures: parseBindFailures(readJournal(), port), otherSessions: probeOtherSessions(port) };
}

if (import.meta.main) {
  const fromMcp = readMcpEndpoint();
  const port = Number(process.argv[2] ?? (fromMcp ? new URL(fromMcp).port : 9222));
  const steps = await check(port, WAKE_PORT);
  console.log(`browser bridge, ${ist(Date.now())}`);
  for (const s of steps) {
    console.log(`${s.ok ? "ok  " : "FAIL"} ${s.hop.padEnd(11)}${s.detail}`);
    if (s.fix) console.log(s.fix.split("\n").map((l) => `     fix: ${l}`).join("\n"));
  }
  const failed = steps.some((s) => !s.ok);
  if (!failed) console.log("bridge ok: Playwright MCP can drive the laptop's Chrome");
  process.exit(failed ? 1 : 0);
}
