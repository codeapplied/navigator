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
// A reply carries the mail it answers: its id, thread and Message-ID, so Gmail keeps one conversation (#1201). The code covers the
// id, thread and Message-ID, so a reply to another mail can never ride on an old yes.
export type Reply = { id: string; threadId: string; messageId: string; references: string; from: string; to?: string; labels?: string[]; subject: string; date: string };
export type Draft = { from: string; to: string; subject: string; body: string; attachment?: Attachment; cc?: string[]; html?: string; reply?: Reply };

// The only Cc addresses a send may carry: the job seeker's own two mailboxes
// (2026-12-19, #1187): the IIT Madras alumni one and the IIM Udaipur one,
// corrected 2026-12-20 (the second was first listed as an alumni.iitm.ac.in
// address). Anything else in --cc is refused, so a typo or a hidden header can't fan
// out; to add one, change this list in a reviewed PR. The one other Cc a send may
// carry is --also-cc: the same person's second address (#1213).
export const ALLOWED_CC = ["joypal@alumni.iitm.ac.in", "navaneeth.joypal.2024@iimu.ac.in"];

// Cc takes any plain addresses (the job seeker, 2026-12-21): the preview shows each and the --ok code covers them. No Bcc: a
// hidden recipient is the one thing the preview cannot show.
const PLAIN = /^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
export function checkCc(list: string): string[] {
  const items = list.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean);
  if (!items.length) throw new Error("--cc needs at least one address");
  for (const a of items) if (!PLAIN.test(a)) throw new Error(`--cc needs plain addresses, got: ${a}`);
  if (new Set(items).size !== items.length) throw new Error("--cc has a repeated address");
  return items;
}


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
  const plain: string[] = d.attachment ? [d.from, d.to, d.subject, d.body, d.attachment.name, d.attachment.sha256] : [d.from, d.to, d.subject, d.body];
  // A draft with no Cc and no HTML keeps the code it always had. Any other draft is hashed as an object with fixed keys,
  // so no field can be moved or renamed into another (security review, #1187).
  const parts: unknown = d.cc?.length || d.html || d.reply
    ? { v: 2, from: d.from, to: d.to, subject: d.subject, body: d.body, attachment: d.attachment ? { name: d.attachment.name, sha256: d.attachment.sha256 } : null, cc: d.cc ?? [], htmlSha256: d.html ? createHash("sha256").update(d.html).digest("hex") : null, ...(d.reply ? { reply: { id: d.reply.id, threadId: d.reply.threadId, messageId: d.reply.messageId } } : {}) }
    : plain;
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 10);
};

// The HTML part may only show what the plain part says, with its links and images. Allowed tags are a short list with no attributes
// except a quoted https or mailto href on <a> and an https src (alt, width) on <img>; scripts, forms, styles, comments and unknown entities are refused
// (security review, #1187). Links in the plain part are written `text (https://...)`; the visible HTML text must equal the
// plain text once those bracketed addresses are removed, and every link must appear in the plain part.
const TAGS = new Set(["p", "br", "a", "b", "strong", "i", "em", "div", "span", "ul", "ol", "li", "blockquote", "h2", "h3", "hr", "img"]);
export type HtmlLink = { text: string; href: string };
export type HtmlImage = { src: string; alt: string };
export function checkHtml(html: string, body: string): { visible: string; links: HtmlLink[]; images: HtmlImage[] } {
  if (/<!--|<!\[|<\?/.test(html)) throw new Error("html has a comment or declaration; refused");
  const entities: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
  const decode = (t: string) => t.replace(/&[#a-zA-Z0-9]+;/g, (e) => { if (!(e in entities)) throw new Error(`html entity ${e} is not allowed; refused`); return entities[e]; });
  const links: HtmlLink[] = [];
  const images: HtmlImage[] = [];
  let visible = "";
  let open: (HtmlLink & { start: number }) | null = null;
  let last = 0;
  for (const m of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)([^<>]*)>/g)) {
    visible += html.slice(last, m.index);
    last = m.index! + m[0].length;
    const [, close, tag, attrs] = m;
    const name = tag.toLowerCase();
    if (!TAGS.has(name)) throw new Error(`html tag <${name}> is not allowed; refused`);
    if (close) {
      if (attrs.trim()) throw new Error("html closing tag with attributes; refused");
      if (name === "a" && open) { links.push({ href: open.href, text: visible.slice(open.start).replace(/\s+/g, " ").trim() }); open = null; }
      continue;
    }
    if (name === "a") {
      const href = attrs.match(/^\s+href=(["'])(https:\/\/[^"'<>\s]+|mailto:[^"'<>\s]+)\1\s*$/i);
      if (!href) throw new Error("an <a> must hold only a quoted https or mailto href; refused");
      if (open) throw new Error("nested <a>; refused");
      open = { text: "", href: decode(href[2]), start: visible.length };
    } else if (name === "img") {
      // An image: an https src, an optional alt and width. The preview lists every src, so the job seeker's yes covers each one.
      const im = attrs.match(/^\s+src=(["'])(https:\/\/[^"'<>\s]+)\1(?:\s+alt=(["'])([^"'<>]*)\3)?(?:\s+width=(["'])(\d{1,4})\5)?\s*\/?$/i);
      if (!im) throw new Error("an <img> must hold a quoted https src, then optionally alt and width, nothing else; refused");
      images.push({ src: decode(im[2]), alt: decode(im[4] ?? "") });
    } else if (attrs.trim() && attrs.trim() !== "/") throw new Error(`html tag <${name}> may not have attributes; refused`);
    if (["br", "p", "div", "li", "blockquote", "h2", "h3", "hr"].includes(name)) visible += " ";
  }
  visible += html.slice(last);
  if (/[<>]/.test(visible)) throw new Error("html has a stray < or >; refused");
  if (open) throw new Error("an <a> is not closed; refused");
  
  const norm = (t: string) => t.replace(/\s+/g, " ").trim();
  const visibleText = norm(decode(visible));
  const plain = norm(body.replace(/\s*\((https:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, ""));
  if (visibleText !== plain) throw new Error("the HTML shows different text from the plain part (links are written `text (https://...)` in the plain part); refused");
  for (const l of links) if (!body.includes(l.href)) throw new Error(`link ${l.href} is not written in the plain part; refused`);
  return { visible: visibleText, links, images };
}

export function preview(d: Draft): string {
  const att = d.attachment ? [`Attached: ${d.attachment.name} (${Math.ceil(d.attachment.data.length / 1024)} KB, sha256 ${d.attachment.sha256.slice(0, 12)})`] : [];
  const cc = d.cc?.length ? [`Cc:      ${d.cc.join(", ")}`] : [];
  const checked = d.html ? checkHtml(d.html, d.body) : null;
  const html = checked ? [`HTML part: ${d.html!.length} characters, its text equals the plain text above; links: ${checked.links.map((l) => `${l.text} -> ${l.href}`).join(" | ") || "none"}; images: ${checked.images.map((i) => `${i.alt || "(no alt)"} -> ${i.src}`).join(" | ") || "none"}`] : [];
  const reply = d.reply ? [`Reply to: mail ${d.reply.id}, "${d.reply.subject}" from ${d.reply.from}, ${d.reply.date}; goes in that conversation`] : [];
  return [`From:    ${d.from}`, `To:      ${d.to}`, ...cc, ...reply, `Subject: ${d.subject}`, ...att, ...html, "", d.body, "", `Nothing is sent yet. To send exactly this, run again with: --ok ${draftCode(d)}`].join("\n");
}

// One extra Cc for the same person's second address (#1213, reverses #1187 D7 in part): one plain address, never a
// list, never the To or one of the own two, and the --ok code covers it like any Cc. Everything else in --cc stays refused.
export function checkAlsoCc(also: string, to: string): string {
  if (also.includes(",")) throw new Error(`one plain address in --also-cc, got: ${also}`);
  const addr = checkRecipient(also).toLowerCase();
  if (!/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(addr)) throw new Error(`--also-cc must be a bare address, got: ${also}`);
  if (to.toLowerCase().split(",").map((a) => a.trim()).includes(addr)) throw new Error("--also-cc is the same address as --to; refused");
  if (ALLOWED_CC.includes(addr)) throw new Error("--also-cc is for the person's second address; the own two go in --cc");
  return addr;
}

// Who a reply may go to (#1201, partly reversed by #1216): the sender of the mail it answers; or, when the job seeker's own
// account sent that mail, one of the people it was sent to, so a follow-up joins the same conversation. Never anyone else.
// Addresses of a From or To header, one per entry (reviews of #1217 and #1218). A small RFC 5322 reader: entries split on commas
// outside quotes and comments; a backslash escapes the next character; quoted strings and (comments) are dropped before the
// address is read; an entry's address is the one inside its single pair of angle brackets, else the bare value. Anything the
// reader cannot be sure of (an unbalanced quote or comment, more than one bracket pair, an invalid address) makes the whole
// header read as no address, so the check that uses it refuses. A display name like "evil@x.com" <real@y.com> never counts.
const BARE = /^[^\s@,;<>()"\\]+@[^\s@,;<>()"\\]+$/;
export function addressesIn(header: string): string[] {
  const entries: string[] = [];
  let cur = "";
  let quoted = false;
  let depth = 0;
  for (let i = 0; i < header.length; i++) {
    const ch = header[i];
    if (ch === "\\") { i++; if (!quoted && depth === 0) cur += " "; continue; } // an escaped character is never structure
    if (quoted) { if (ch === '"') { quoted = false; cur += " "; } continue; }
    if (depth > 0) { if (ch === "(") depth++; else if (ch === ")") depth--; if (depth === 0) cur += " "; continue; }
    if (ch === '"') { quoted = true; continue; }
    if (ch === "(") { depth = 1; continue; }
    if (ch === ",") { entries.push(cur); cur = ""; continue; }
    cur += ch;
  }
  if (quoted || depth > 0) return [];
  entries.push(cur);
  const out: string[] = [];
  for (const e of entries) {
    const opens = (e.match(/</g) ?? []).length;
    const closes = (e.match(/>/g) ?? []).length;
    if (opens !== closes || opens > 1) return [];
    const m = opens === 1 ? /<([^<>]*)>/.exec(e) : null;
    const addr = (m ? m[1] : e).trim().toLowerCase();
    if (!BARE.test(addr)) return [];
    out.push(addr);
  }
  return out;
}
export function checkReplyRecipient(reply: Pick<Reply, "id" | "from" | "to" | "labels">, to: string, ownAddress: string): void {
  // A reply may go to several people only when each one passes the single-address check.
  const each = to.split(",").map((a) => a.trim()).filter(Boolean);
  if (each.length > 1) { for (const a of each) checkReplyRecipient(reply, a, ownAddress); return; }
  const target = to.toLowerCase();
  const sender = addressesIn(reply.from)[0] ?? "";
  if (sender && sender === target) return;
  // Sent by the job seeker only when Gmail itself filed it under SENT as well as the From header saying so.
  if (sender && sender === ownAddress.toLowerCase() && reply.labels?.includes("SENT") && addressesIn(reply.to ?? "").includes(target)) return;
  throw new Error(`--to must be the sender of mail ${reply.id} (${sender}), or one of its recipients when you sent it; refused`);
}

// One or several plain addresses in --to, comma-separated (the job seeker, 2026-12-21); the preview shows each and the code covers them.
export function checkRecipient(to: string): string {
  const items = to.split(",").map((a) => a.trim());
  if (!items.length || items.some((a) => !/^[^\s@,;<>"()\\]+@[^\s@,;<>"()\\]+\.[^\s@,;<>"()\\]+$/.test(a))) throw new Error(`plain addresses in --to, comma-separated, got: ${to}`);
  if (new Set(items.map((a) => a.toLowerCase())).size !== items.length) throw new Error("--to has a repeated address");
  return items.join(", ");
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

export function parseSendArgs(argv: string[]): { to: string; subject?: string; bodyFile: string; attach?: string; ok?: string; cc?: string[]; htmlFile?: string; replyTo?: string } {
  const get = (name: string) => {
    const i = argv.indexOf(`--${name}`);
    if (i < 0) return undefined;
    // A flag with no value (a trailing --cc, say) is an error, never a silent omission.
    if (argv[i + 1] === undefined || argv[i + 1].startsWith("--")) throw new Error(`--${name} needs a value`);
    return argv[i + 1];
  };
  const to = get("to");
  const subject = get("subject");
  const bodyFile = get("body-file");
  const replyTo = get("reply-to");
  if (!to || (!subject && !replyTo) || !bodyFile) throw new Error("usage: send --to <address> (--subject <text> | --reply-to <mail id>) --body-file <file> [--attach <file>] [--cc <addresses>] [--also-cc <the person's second address>] [--html-file <file>] [--ok <code>]");
  if (replyTo && subject) throw new Error("--reply-to sets the subject itself (Re: the original); drop --subject");
  if (argv.filter((a) => a === "--attach").length > 1) throw new Error("one --attach per send");
  if (argv.filter((a) => a === "--also-cc").length > 1) throw new Error("one --also-cc per send");
  const own = get("cc");
  const also = get("also-cc");
  const cc = [...(own ? checkCc(own) : []), ...(also ? [checkAlsoCc(also, to)] : [])];
  return { to: checkRecipient(to), ...(subject ? { subject } : {}), ...(replyTo ? { replyTo } : {}), bodyFile, attach: get("attach"), ok: get("ok"), ...(cc.length ? { cc } : {}), ...(get("html-file") ? { htmlFile: get("html-file") } : {}) };
}
