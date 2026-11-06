// The "This annoys me" button every Lavish page carries (~/.claude/lavish.md, #239).
// One file, read by every page builder: Capture, Resume review, Fit check, Read-back (#685).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ANNOYS_BLOCK = readFileSync(join(import.meta.dir, "annoys.html"), "utf8");

// The same button for a page a navigator server draws outside Lavish (the
// Resume review, #808): the press goes to the server's /api/annoys, which
// prints it for Claude, and "sent ✓" shows only once the server answered.
// It sends the page's window.REVIEW_TOKEN, which the server checks (#811).
export const ANNOYS_SERVER_BLOCK = ANNOYS_BLOCK.replace(
  /btn\.addEventListener\('click'[\s\S]*?\n  \}\);/,
  `btn.addEventListener('click', async () => {
    const note = txt.value.trim();
    msg.textContent = 'sending…';
    try {
      const res = await fetch('/api/annoys', { method: 'POST', headers: { 'content-type': 'application/json', 'x-review-token': window.REVIEW_TOKEN || '' }, body: JSON.stringify({ text: note || 'This annoys me', page: document.title, section: section(), selection: sel }) });
      if (!res.ok) throw new Error(String(res.status));
      msg.textContent = 'sent ✓'; txt.value = ''; sel = '';
    } catch { msg.textContent = 'not saved ✗'; }
  });`,
)
  .replace("for (const h of document.querySelectorAll('h1,h2,h3')) {", "for (const h of document.querySelectorAll('h1,h2,h3')) { if (!h.offsetParent) continue;")
  .replace('<div id="annoys" ', '<div id="annoys" role="complementary" aria-label="Feedback" ');
