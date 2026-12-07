// Tooling audit (#962): opens a URL in a new Chrome window of the laptop's Chrome (through the tunnel on localhost:9222),
// so the audit page does not take over a tab the job seeker is using. Chrome DevTools Protocol, Target.createTarget with newWindow.
//
// Since #956 the VM's port rule (scripts/vm/chrome-fence/) refuses every account but navi-browse on port 9222, so
// this runs only in the browsing chat (the top chat asks for it in /srv/navi-hand/task.md); from joy it fails to connect.
//
// Run: bun scripts/tooling-audit/open-window.ts <url>
export {};
const url = process.argv[2];
if (!url) { console.error("usage: bun scripts/tooling-audit/open-window.ts <url>"); process.exit(2); }
const ver = (await (await fetch("http://localhost:9222/json/version")).json()) as { webSocketDebuggerUrl: string };
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
ws.onmessage = (e) => {
  const m = JSON.parse(String(e.data));
  if (m.id === 1) { console.log(m.error ? "failed: " + m.error.message : "opened target " + m.result.targetId); ws.close(); }
};
ws.send(JSON.stringify({ id: 1, method: "Target.createTarget", params: { url, newWindow: true } }));
