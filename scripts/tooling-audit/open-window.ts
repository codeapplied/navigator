// Tooling audit (#962): opens a URL in a new Chrome window of the job seeker's Chrome (port 9222), or of Claude's own (9224) when that one is closed,
// so the audit page does not take over a tab the job seeker is using. Chrome DevTools Protocol, Target.createTarget with newWindow.
//
// Run: bun scripts/tooling-audit/open-window.ts <url>
export {};
const url = process.argv[2];
if (!url) { console.error("usage: bun scripts/tooling-audit/open-window.ts <url>"); process.exit(2); }
// A closed Windows port never answers from WSL (docs/laptop-setup.md), so each try has a time limit.
let ver: { webSocketDebuggerUrl: string } | undefined;
for (const port of [9222, 9224]) {
  try { ver = await (await fetch(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(3000) })).json(); break; } catch {}
}
if (!ver) { console.error("no Chrome answers on 9222 or 9224: run bun scripts/browser-doctor.ts, then try again"); process.exit(1); }
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id === 1) { console.log(m.error ? "failed: " + m.error.message : "opened target " + m.result.targetId); ws.close(); }
};
ws.send(JSON.stringify({ id: 1, method: "Target.createTarget", params: { url, newWindow: true } }));
