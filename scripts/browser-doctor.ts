// Checks the browser bridge hop by hop (#98): Playwright MCP on the VM drives
// the laptop's Chrome through an SSH reverse tunnel. Every broken hop looks the
// same from the VM ("Empty reply from server"), so this probes each hop in
// order and names the first broken one, with its fix.
//
//   Playwright MCP config → VM port (tunnel) → HTTP /json/version (Chrome) → CDP websocket → one session
//
// The laptop end is scripts/laptop/browser-bridge.ps1 (the "Navigator browser"
// shortcut): it starts Chrome and owns the tunnel. One Claude session drives
// the browser at a time: sessions share Chrome's window and tabs.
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
  bindFailures: number[]; // epoch ms of sshd "bind ...:<port>: Address already in use"
  otherSessions: Session[]; // Claude sessions, other than this one, whose Playwright MCP holds a connection to the port
}

export interface Session { claudePid: number; mcpPid: number; cwd: string; startedMs: number }

export interface Step { hop: string; ok: boolean; detail: string; fix?: string }

const LAUNCHER = "double-click Navigator browser (scripts/laptop/browser-bridge.ps1)";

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
    ? `sshd refused a second tunnel on port ${p.port} (last at ${ist(Math.max(...p.bindFailures))}): two laptop connections forward it. Remove RemoteForward from the navigator-vm entry in ~/.ssh/config, keep the launcher. After the laptop sleeps, the old connection holds the port until sshd drops it (up to 6 min); the launcher retries on its own.`
    : undefined;

  if (!p.tcpOpen) {
    steps.push({ hop: "tunnel", ok: false, detail: `nothing listens on VM port ${p.port}: the tunnel is down`,
      fix: `On the laptop, ${LAUNCHER}. If its window is already open, its last line says why the tunnel is down.` });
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

  if (p.otherSessions.length) {
    const list = p.otherSessions.map((s) => `claude pid ${s.claudePid} in ${s.cwd}, started ${ist(s.startedMs)}`).join("; ");
    steps.push({ hop: "session", ok: false, detail: `another Claude session drives this Chrome: ${list}`,
      fix: "One browser session at a time: finish the browser work there and /exit it, then run the doctor again." });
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

export async function probe(port: number): Promise<Probes> {
  const mcpEndpoint = readMcpEndpoint();
  const tcpOpen = await probeTcp(port);
  const http: Http = tcpOpen ? await probeHttp(port) : { kind: "refused" };
  const ws = http.kind === "json" ? http.body.webSocketDebuggerUrl : undefined;
  const cdp = ws ? await probeCdp(port, ws) : null;
  const portHolder = tcpOpen ? probePortHolder(port) : null;
  return { sandboxed: process.env.SANDBOX_RUNTIME === "1", port, mcpEndpoint, tcpOpen, portHolder, http, cdp, bindFailures: parseBindFailures(readJournal(), port), otherSessions: probeOtherSessions(port) };
}

if (import.meta.main) {
  const fromMcp = readMcpEndpoint();
  const port = Number(process.argv[2] ?? (fromMcp ? new URL(fromMcp).port : 9222));
  const steps = diagnose(await probe(port));
  console.log(`browser bridge, ${ist(Date.now())}`);
  for (const s of steps) {
    console.log(`${s.ok ? "ok  " : "FAIL"} ${s.hop.padEnd(8)}${s.detail}`);
    if (s.fix) console.log(s.fix.split("\n").map((l) => `     fix: ${l}`).join("\n"));
  }
  const failed = steps.some((s) => !s.ok);
  if (!failed) console.log("bridge ok: Playwright MCP can drive the laptop's Chrome");
  process.exit(failed ? 1 : 0);
}
