// Checks, hop by hop, that Playwright MCP in the laptop's Ubuntu (WSL) can drive
// Claude's own Chrome on Windows, and names the first broken hop with its fix.
//
//   Playwright MCP config → port → HTTP /json/version (Chrome) → CDP websocket → every tab answers → other sessions (a note)
//
// WSL's mirrored networking gives Ubuntu Windows' own 127.0.0.1, so no tunnel sits
// between them (#1423; it reverses #98's tunnel and #141's launcher, which served
// the VM). Under it a closed Windows port gives no answer at all, where Linux
// refuses at once: every connection here needs a time limit.
//
// When Claude's Chrome (port 9224) is closed, the doctor opens it and checks again.
// A Chrome that is open but slow is reported as slow, never opened twice. Claude
// sessions share it, a tab each (#600): the session hop lists the others as a note.
//
// A tab Chrome's Memory Saver put to sleep never answers page-level CDP, and
// Playwright's connectOverCDP waits for every tab, so one sleeping tab hangs
// every call at initializeServer for 30 s (#417). The tabs hop asks each page
// to answer, wakes any that doesn't, and fails naming the ones that stay asleep.
//
// Run: bun scripts/browser-doctor.ts [port]   (exit 1 when a hop fails)
import { existsSync, readFileSync, readlinkSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export type Http =
  | { kind: "json"; body: { Browser?: string; webSocketDebuggerUrl?: string } }
  | { kind: "refused" }
  | { kind: "empty" }
  | { kind: "timeout" }
  | { kind: "other"; detail: string };

export interface Probes {
  sandboxed: boolean; // run inside Claude Code's sandbox, where the laptop's ports are hidden (#101)
  port: number;
  mcpEndpoint: string | null | undefined; // undefined: no playwright MCP server configured
  tcpOpen: boolean;
  portHolder: string | null; // an Ubuntu process listening on the port, where Chrome on Windows should, e.g. "bun pid 4242"
  http: Http;
  cdp: { ok: boolean; detail: string } | null; // null: not tried
  tabs: Tabs | null; // null: not tried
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

export const PW_PORT = 9224; // the Chrome only Playwright drives (#1050)
const MCP_ADD = `claude mcp add playwright --scope user -- ${homedir()}/.bun/bin/bun x @playwright/mcp@0.0.83 --cdp-endpoint http://127.0.0.1:${PW_PORT}`;

export function ist(ms: number): string {
  return new Date(ms + 330 * 60_000).toISOString().slice(0, 16).replace("T", " ") + " IST";
}

function chromeFix(port: number): string {
  return port === PW_PORT
    ? "Close Claude's Chrome window on Windows (profile navigator-chrome-pw), then run the doctor again: it opens a fresh one."
    : `Port ${port} is not Claude's Chrome (${PW_PORT}), so the doctor doesn't open it: run it with no port, or ask the job seeker to open that Chrome.`;
}

export function diagnose(p: Probes): Step[] {
  const steps: Step[] = [];

  // On Linux a sandboxed command's localhost is its own, so every port probe
  // would read as a closed Chrome whatever its state.
  if (p.sandboxed) {
    steps.push({ hop: "sandbox", ok: false, detail: "running inside Claude Code's sandbox, where the laptop's ports are hidden: no hop can be checked",
      fix: "Run it again outside the sandbox (Bash with dangerouslyDisableSandbox: true)." });
    return steps;
  }

  if (p.mcpEndpoint === undefined) {
    steps.push({ hop: "mcp", ok: false, detail: "no playwright MCP server in ~/.claude.json",
      fix: MCP_ADD });
    return steps;
  }
  const mcpPort = p.mcpEndpoint ? Number(new URL(p.mcpEndpoint).port) : NaN;
  if (mcpPort !== p.port) {
    steps.push({ hop: "mcp", ok: false,
      detail: p.mcpEndpoint ? `playwright MCP uses ${p.mcpEndpoint}, not port ${p.port}` : "playwright MCP has no --cdp-endpoint: it launches its own browser in Ubuntu",
      fix: `claude mcp remove playwright -s user, then ${MCP_ADD}` });
    return steps;
  }
  steps.push({ hop: "mcp", ok: true, detail: `playwright MCP → ${p.mcpEndpoint}` });

  if (p.portHolder) {
    steps.push({ hop: "port", ok: false, detail: `port ${p.port} is held by ${p.portHolder} in Ubuntu, not Chrome`,
      fix: "Find out what that process is and ask the job seeker before stopping it, then run the doctor again." });
    return steps;
  }
  if (!p.tcpOpen) {
    steps.push({ hop: "port", ok: false, detail: `nothing answers on port ${p.port}: that Chrome is closed`, fix: chromeFix(p.port) });
    return steps;
  }
  steps.push({ hop: "port", ok: true, detail: `port ${p.port} is open` });

  const h = p.http;
  if (h.kind !== "json") {
    const detail = {
      refused: "the port closed between checks",
      empty: "the port is open but gives an empty reply",
      timeout: "Chrome is open but slow: no answer within 10 s, often a laptop short of memory",
      other: h.kind === "other" ? `unexpected answer: ${h.detail}` : "",
    }[h.kind];
    steps.push({ hop: "chrome", ok: false, detail, fix: h.kind === "timeout" ? "Wait a minute and run the doctor again. If it repeats, close spare Chrome tabs or other heavy programs first." : chromeFix(p.port) });
    return steps;
  }
  const browser = h.body.Browser ?? "";
  if (!/^(Chrome|HeadlessChrome|Edg)\//.test(browser)) {
    steps.push({ hop: "chrome", ok: false, detail: `port ${p.port} answers as "${browser || "unknown"}", not Chrome`, fix: chromeFix(p.port) });
    return steps;
  }
  steps.push({ hop: "chrome", ok: true, detail: browser });

  if (!p.cdp?.ok) {
    steps.push({ hop: "cdp", ok: false, detail: `HTTP answers but the DevTools websocket fails: ${p.cdp?.detail ?? "not tried"}`,
      fix: chromeFix(p.port) });
    return steps;
  }
  steps.push({ hop: "cdp", ok: true, detail: p.cdp.detail });

  if (p.tabs?.sleeping.length) {
    steps.push({ hop: "tabs", ok: false, detail: `${p.tabs.sleeping.length} tab(s) don't answer even after a wake, so every Playwright call would hang 30 s: ${p.tabs.sleeping.join(", ")}`,
      fix: "Close those tabs in Claude's Chrome (or open chrome://discards and reload them), then run the doctor again." });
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
          ? "Even the dedicated Playwright Chrome stalled on those tabs: close its window, then run the doctor again: it opens a fresh one."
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

// A closed Windows port never answers from WSL, so no answer in time is closed.
// A busy Chrome still connects at once: Windows itself accepts the connection.
export async function probeTcp(port: number, timeoutMs = 2000, connect: typeof Bun.connect = Bun.connect): Promise<boolean> {
  const tried = connect({ hostname: "127.0.0.1", port, socket: { data() {} } }).then((s) => { s.end(); return true; }, () => false);
  return Promise.race([tried, new Promise<boolean>((r) => setTimeout(() => r(false), timeoutMs))]);
}

export async function probeHttp(port: number, timeoutMs = 10_000): Promise<Http> {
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
// Browser.getVersion, on the port asked for whatever address the URL names.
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
// activated last, so the screen ends where it began.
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
  const proc = Bun.spawn([process.execPath, "x", "@playwright/mcp@0.0.83", "--cdp-endpoint", `http://127.0.0.1:${port}`], {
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

// PIDs of processes holding an established connection to the port, from
// `ss -tnpH state established '( dport = :<port> )'`.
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

// Chrome listens on Windows, which Ubuntu's ss doesn't show; a process ss does
// name runs in Ubuntu and holds the port instead.
export function parsePortHolder(ss: string): string | null {
  const m = /users:\(\("([^"]+)",pid=(\d+)/.exec(ss);
  return m ? `${m[1]} pid ${m[2]}` : null;
}

function probePortHolder(port: number): string | null {
  const r = Bun.spawnSync(["ss", "-tlnpH", `( sport = :${port} )`], { stderr: "ignore" });
  return r.success ? parsePortHolder(r.stdout.toString()) : null;
}

// Where Chrome's installers put it: for every user, 32-bit, or for one user.
export function chromePaths(localAppData: string): string[] {
  const exe = "Google/Chrome/Application/chrome.exe";
  const local = localAppData.replace(/^([A-Za-z]):/, (_, d: string) => `/mnt/${d.toLowerCase()}`).replaceAll("\\", "/");
  return [`/mnt/c/Program Files/${exe}`, `/mnt/c/Program Files (x86)/${exe}`, `${local}/${exe}`];
}

// Claude's Chrome: its own profile, so none of the job seeker's tabs are in it, and
// flags that keep its background tabs awake (#1050).
export function chromeArgs(localAppData: string, port = PW_PORT): string[] {
  return [
    `--remote-debugging-port=${port}`, `--user-data-dir=${localAppData}\\navigator-chrome-pw`,
    "--no-first-run", "--no-default-browser-check", "--disable-background-timer-throttling", "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows", "--disable-features=CalculateNativeWinOcclusion,IntensiveWakeUpThrottling",
  ];
}

export interface Opened { ok: boolean; detail: string; fix?: string }

// Opens Claude's Chrome on Windows and waits until it answers. Windows programs
// start from /mnt/c/Windows: cmd.exe refuses a folder inside Ubuntu.
export async function openChrome(port: number, waitMs = 30_000): Promise<Opened> {
  try {
    const env = Bun.spawnSync(["/mnt/c/Windows/System32/cmd.exe", "/c", "echo %LOCALAPPDATA%"], { cwd: "/mnt/c/Windows", stdout: "pipe", stderr: "ignore", timeout: 10_000 });
    const local = env.stdout.toString().trim();
    if (!/^[A-Za-z]:\\/.test(local)) return { ok: false, detail: `Windows gave no LOCALAPPDATA folder (${local || "empty"})`, fix: "Run any Windows program from Ubuntu to see its error: /mnt/c/Windows/System32/cmd.exe /c ver" };
    const chrome = chromePaths(local).find((p) => existsSync(p));
    if (!chrome) return { ok: false, detail: `no Chrome in ${chromePaths(local).join(", ")}`, fix: "Check that Chrome is installed on Windows." };
    Bun.spawn(["setsid", "nohup", chrome, ...chromeArgs(local, port)], { cwd: "/mnt/c/Windows", stdin: "ignore", stdout: "ignore", stderr: "ignore" }).unref();
  } catch (e) {
    return { ok: false, detail: `Windows programs don't start from Ubuntu: ${(e as Error).message}`, fix: "Check that drive C is there (ls /mnt/c). If it is, restart WSL (wsl --shutdown in PowerShell, on the job seeker's yes: it closes every chat), then run the doctor again." };
  }
  const until = Date.now() + waitMs;
  while (Date.now() < until) {
    if (await probeTcp(port, 1000)) return { ok: true, detail: "Claude's Chrome was closed: opened it" };
    await Bun.sleep(300);
  }
  return { ok: false, detail: `started Claude's Chrome, but port ${port} didn't open within ${waitMs / 1000} s`,
    fix: "Close every Claude Chrome window (profile navigator-chrome-pw), then run the doctor again: a window opened without the port keeps it shut. If the port still stays shut, check that C:\\Users\\<you>\\.wslconfig has networkingMode=mirrored (docs/laptop-setup.md)." };
}

// Probes and diagnoses. When Claude's own Chrome is closed, opens it, then checks again.
export async function check(port: number, io = { probe, open: openChrome }): Promise<Step[]> {
  const p = await io.probe(port);
  const steps = diagnose(p);
  const last = steps.at(-1);
  if (last?.ok || last?.hop !== "port" || p.tcpOpen || p.portHolder || port !== PW_PORT) return steps;
  const o = await io.open(port);
  if (!o.ok) return [...steps.slice(0, -1), { hop: "open", ok: false, detail: o.detail, fix: o.fix }];
  const again = diagnose(await io.probe(port));
  const i = again.findIndex((s) => s.hop === "port");
  again.splice(i < 0 ? again.length : i, 0, { hop: "open", ok: true, detail: o.detail });
  return again;
}

export async function probe(port: number): Promise<Probes> {
  const mcpEndpoint = readMcpEndpoint();
  const tcpOpen = await probeTcp(port);
  const http: Http = tcpOpen ? await probeHttp(port) : { kind: "refused" };
  const ws = http.kind === "json" ? http.body.webSocketDebuggerUrl : undefined;
  const cdp = ws ? await probeCdp(port, ws) : null;
  const tabs = ws && cdp?.ok ? await probeTabs(port, ws).catch(() => null) : null;
  const portHolder = probePortHolder(port);
  const playwright = tabs && !tabs.sleeping.length ? await probePlaywright(port).catch(() => null) : null;
  return { sandboxed: process.env.SANDBOX_RUNTIME === "1", port, mcpEndpoint, tcpOpen, portHolder, http, cdp, tabs, playwright, otherSessions: probeOtherSessions(port) };
}

if (import.meta.main) {
  const fromMcp = readMcpEndpoint();
  const port = Number(process.argv[2] ?? (fromMcp ? new URL(fromMcp).port : PW_PORT));
  const steps = await check(port);
  console.log(`browser check, ${ist(Date.now())}`);
  for (const s of steps) {
    console.log(`${s.ok ? "ok  " : "FAIL"} ${s.hop.padEnd(11)}${s.detail}`);
    if (s.fix) console.log(s.fix.split("\n").map((l) => `     fix: ${l}`).join("\n"));
  }
  const failed = steps.some((s) => !s.ok);
  if (!failed) console.log("browser ok: Playwright MCP can drive Claude's Chrome");
  process.exit(failed ? 1 : 0);
}
