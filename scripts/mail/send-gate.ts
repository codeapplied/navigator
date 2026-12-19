// The send gate (#739): "every send needs the job seeker's yes on the exact
// text". A send command first prints a preview and a short code that stands
// for exactly that sender, recipient, subject and body; it sends only when run
// again with `--ok <code>`, so changed text can never ride on an old yes.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { basename } from "node:path";

// One attached file, read once. The code covers its name and its bytes' hash,
// so a changed file can never ride on an old yes.
export type Attachment = { name: string; data: Buffer; sha256: string };
export type Draft = { from: string; to: string; subject: string; body: string; attachment?: Attachment; cc?: string[]; html?: string };

// The only Cc addresses a send may carry: the job seeker's own alumni
// mailboxes (2026-12-19, #1187). Anything else is refused, so a typo or a
// hidden header can't fan out; to add one, change this list in a reviewed PR.
export const ALLOWED_CC = ["joypal@alumni.iitm.ac.in", "navaneeth.joypal.2024@alumni.iitm.ac.in"];

export function checkCc(list: string): string[] {
  const items = list.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (!items.length) throw new Error("--cc needs at least one address");
  for (const a of items) if (!ALLOWED_CC.includes(a)) throw new Error(`--cc may only hold the job seeker's own alumni addresses; refused: ${a}`);
  if (new Set(items).size !== items.length) throw new Error("--cc has a repeated address");
  return items;
}

const hrefs = (html: string) => [...html.matchAll(/href\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);

export const MAX_ATTACHMENT = 5 * 1024 * 1024;

export function readAttachment(path: string): Attachment {
  const data = readFileSync(path);
  if (data.length > MAX_ATTACHMENT) throw new Error(`${basename(path)} is over 5 MB; refused`);
  const name = checkHeaderText("attachment name", basename(path));
  if (/["\\]/.test(name)) throw new Error("attachment name has a quote or backslash; rename the file");
  return { name, data, sha256: createHash("sha256").update(data).digest("hex") };
}

// With no attachment the code is the one it always was.
export const draftCode = (d: Draft) => {
  const parts: string[] = d.attachment ? [d.from, d.to, d.subject, d.body, d.attachment.name, d.attachment.sha256] : [d.from, d.to, d.subject, d.body];
  if (d.cc?.length) parts.push("cc", ...d.cc);
  if (d.html) parts.push("html", createHash("sha256").update(d.html).digest("hex"));
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 10);
};

export function preview(d: Draft): string {
  const att = d.attachment ? [`Attached: ${d.attachment.name} (${Math.ceil(d.attachment.data.length / 1024)} KB, sha256 ${d.attachment.sha256.slice(0, 12)})`] : [];
  const cc = d.cc?.length ? [`Cc:      ${d.cc.join(", ")}`] : [];
  const html = d.html ? [`HTML part: ${d.html.length} characters, sha256 ${createHash("sha256").update(d.html).digest("hex").slice(0, 12)}; links in it: ${hrefs(d.html).join(" | ") || "none"}`] : [];
  return [`From:    ${d.from}`, `To:      ${d.to}`, ...cc, `Subject: ${d.subject}`, ...att, ...html, "", d.body, "", `Nothing is sent yet. To send exactly this, run again with: --ok ${draftCode(d)}`].join("\n");
}

// One recipient per send: a typo can't fan out.
export function checkRecipient(to: string): string {
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) throw new Error(`one plain address in --to, got: ${to}`);
  return to;
}

// A line break or other control character in a header value would start a new
// header (a hidden Bcc, say): refuse it rather than strip it.
export function checkHeaderText(label: string, s: string): string {
  if (/[\u0000-\u001f\u007f\u0085\u2028\u2029]/.test(s)) throw new Error(`${label} has a line break or control character; refused`);
  return s;
}

export function checkOk(d: Draft, ok: string | undefined): void {
  if (!ok) throw new Error("no --ok: show the preview to the job seeker first");
  if (ok !== draftCode(d)) throw new Error("the --ok code is for different text: preview again and ask again");
}

export function parseSendArgs(argv: string[]): { to: string; subject: string; bodyFile: string; attach?: string; ok?: string; cc?: string[]; htmlFile?: string } {
  const get = (name: string) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const to = get("to");
  const subject = get("subject");
  const bodyFile = get("body-file");
  if (!to || !subject || !bodyFile) throw new Error("usage: send --to <address> --subject <text> --body-file <file> [--attach <file>] [--cc <own alumni addresses>] [--html-file <file>] [--ok <code>]");
  if (argv.filter((a) => a === "--attach").length > 1) throw new Error("one --attach per send");
  const cc = get("cc");
  return { to: checkRecipient(to), subject, bodyFile, attach: get("attach"), ok: get("ok"), ...(cc ? { cc: checkCc(cc) } : {}), ...(get("html-file") ? { htmlFile: get("html-file") } : {}) };
}
