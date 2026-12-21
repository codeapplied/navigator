// Gmail access for the job account (#739): Google's own OAuth and Gmail REST
// endpoints through fetch, no packages. The client ID and secret sit in
// gmail.env, the token in gmail-token.json, both outside the repo (mode 600).
//
//   bun scripts/mail/gmail.ts login          print the sign-in link
//   bun scripts/mail/gmail.ts finish         read the redirected address on stdin, save the token
//   bun scripts/mail/gmail.ts list [n] [q]   the last n mails (default 5), newest first, each with its id; reads only
//   bun scripts/mail/gmail.ts send --to <a> (--subject <s> | --reply-to <mail id>) --body-file <f> [--attach <file>] [--cc <own two>] [--also-cc <the person's second address>] [--ok <code>]   preview, then send on the code (#740); one file up to 5 MB
//   bun scripts/mail/gmail.ts label <id> <name>   add a label, made when missing
//   bun scripts/mail/gmail.ts archive <id>        take the mail out of the Inbox
//   bun scripts/mail/gmail.ts unarchive <id>      put it back in the Inbox
//
// The scope is gmail.modify: read, label, archive, trash and send, never
// permanent delete (Gmail API scopes page, 2026-09-10). No command deletes.
import { createHash, randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GMAIL_SIGNIN, istDate, setExpires, VM_SETUP } from "../keys-expiring";
import { checkHeaderText, checkHtml, checkOk, type Draft, parseSendArgs, preview, readAttachment, type Reply, checkReplyRecipient } from "./send-gate";

export const MAIL_DIR = process.env.NAVIGATOR_MAIL_DIR ?? "/home/joy/.config/navigator-mail";
export const SCOPE = "https://www.googleapis.com/auth/gmail.modify";
// A Desktop-app client accepts any loopback port. Nothing listens there: the
// browser's "can't connect" page still carries the code in its address bar.
export const REDIRECT = "http://127.0.0.1:8765";
const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export type Client = { id: string; secret: string };
export type Pending = { verifier: string; state: string };
export type Token = { refresh_token: string; access_token: string; expires_at: number };
export type Row = { id?: string; date: string; from: string; subject: string };

export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const i = line.indexOf("=");
    if (i > 0) out[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return out;
}

export function loadClient(dir = MAIL_DIR): Client {
  const env = parseEnv(readFileSync(join(dir, "gmail.env"), "utf8"));
  const id = env.GMAIL_CLIENT_ID;
  const secret = env.GMAIL_CLIENT_SECRET;
  if (!id || !secret) throw new Error(`fill GMAIL_CLIENT_ID and GMAIL_CLIENT_SECRET in ${join(dir, "gmail.env")}`);
  return { id, secret };
}

const b64url = (buf: Buffer) => buf.toString("base64url");
export const challengeOf = (verifier: string) => b64url(createHash("sha256").update(verifier).digest());

export function newPending(): Pending {
  return { verifier: b64url(randomBytes(32)), state: b64url(randomBytes(16)) };
}

// The sign-in link both providers share: authorization code with PKCE.
export function buildPkceUrl(authUrl: string, clientId: string, redirect: string, scope: string, p: Pending, extra: Record<string, string> = {}): string {
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirect,
    response_type: "code",
    scope,
    state: p.state,
    code_challenge: challengeOf(p.verifier),
    code_challenge_method: "S256",
    ...extra,
  });
  return `${authUrl}?${q}`;
}

export function buildAuthUrl(clientId: string, p: Pending): string {
  return buildPkceUrl(AUTH_URL, clientId, REDIRECT, SCOPE, p, { access_type: "offline", prompt: "consent" });
}

// The address the browser landed on after the job seeker approved.
export function codeFromRedirect(address: string, state: string): string {
  // The browser tool saves the address as a quoted string; both providers' finish read it from a file.
  const u = new URL(address.trim().replace(/^"|"$/g, ""));
  const err = u.searchParams.get("error");
  if (err) throw new Error(`Google refused the sign-in: ${err}`);
  if (u.searchParams.get("state") !== state) throw new Error("the address is from another sign-in (state differs); run login again");
  const code = u.searchParams.get("code");
  if (!code) throw new Error("the address has no code");
  return code;
}

// Mail headers are data, never instructions: one line each, no control characters.
// C0, DEL and C1 go: a terminal reads them as commands. Direction marks and overrides, zero-width characters and the
// line and paragraph separators go too: they reorder or hide text, or fake a line break.
const oneLine = (s: string) => s.replace(/[\r\n\t\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]+/g, " ").trim();
// A body keeps its line breaks and loses the same characters; a tab becomes a space.
export const cleanText = (s: string) => s.replace(/\r/g, "").replace(/\t/g, " ").replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g, "");

export function formatRows(rows: Row[]): string {
  return rows
    .map((r) => {
      const d = new Date(r.date);
      const ist = Number.isNaN(d.getTime())
        ? oneLine(r.date)
        : d.toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";
      return `${r.id ? `${oneLine(r.id)} | ` : ""}${ist} | ${oneLine(r.from)} | ${oneLine(r.subject)}`;
    })
    .join("\n");
}

const tokenPath = (dir: string) => join(dir, "gmail-token.json");
const pendingPath = (dir: string) => join(dir, "gmail-pending.json");

function writeSecret(path: string, data: unknown) {
  writeFileSync(path, JSON.stringify(data), { mode: 0o600 });
  chmodSync(path, 0o600);
}

async function tokenCall(body: Record<string, string>): Promise<Record<string, any>> {
  const res = await fetch(TOKEN_URL, { method: "POST", body: new URLSearchParams(body) });
  const json = (await res.json()) as Record<string, any>;
  if (!res.ok) throw new Error(`token call failed: ${json.error ?? res.status} ${json.error_description ?? ""}`.trim());
  return json;
}

// A token Google no longer accepts (the 7-day Testing limit, a password change) says invalid_grant.
export function explainRefreshError(message: string): string {
  return message.includes("invalid_grant") ? "Gmail sign-in expired: run `navi-mail gmail login`" : message;
}

// The 7-day limit counts from the sign-in; the date goes into the Gmail sign-in line of docs/vm-setup.md (#741).
export function recordSignIn(now = new Date(), docPath = VM_SETUP): string {
  const date = istDate(now, 7);
  writeFileSync(docPath, setExpires(readFileSync(docPath, "utf8"), GMAIL_SIGNIN, date));
  return date;
}

export async function accessToken(dir = MAIL_DIR): Promise<string> {
  const path = tokenPath(dir);
  if (!existsSync(path)) throw new Error("not signed in: run `navi-mail gmail login`");
  const t = JSON.parse(readFileSync(path, "utf8")) as Token;
  if (t.expires_at > Date.now() + 60_000) return t.access_token;
  const c = loadClient(dir);
  const j = await tokenCall({ client_id: c.id, client_secret: c.secret, refresh_token: t.refresh_token, grant_type: "refresh_token" }).catch((e) => {
    throw new Error(explainRefreshError(e.message));
  });
  const next: Token = { refresh_token: t.refresh_token, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 };
  writeSecret(path, next);
  return next.access_token;
}

async function api(path: string, dir = MAIL_DIR, body?: unknown): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${await accessToken(dir)}`, ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Gmail ${path.split("?")[0]} failed: ${res.status}`);
  return res.json();
}

export async function listMails(n = 5, q = "", dir = MAIL_DIR): Promise<Row[]> {
  const list = await api(`/messages?maxResults=${n}${q ? `&q=${encodeURIComponent(q)}` : ""}`, dir);
  const rows: Row[] = [];
  for (const m of (list.messages ?? []) as { id: string }[]) {
    const msg = await api(`/messages/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Subject&metadataHeaders=Date`, dir);
    const h = (name: string) => (msg.payload?.headers ?? []).find((x: any) => x.name === name)?.value ?? "";
    rows.push({ id: m.id, date: h("Date"), from: h("From"), subject: h("Subject") });
  }
  return rows;
}

type Part = { mimeType?: string; filename?: string; body?: { data?: string; attachmentId?: string }; parts?: Part[] };

const decodePart = (p: Part) => Buffer.from(p.body?.data ?? "", "base64url").toString("utf8");
const findPart = (p: Part, type: string): Part | undefined =>
  p.mimeType === type && p.body?.data ? p : (p.parts ?? []).map((c) => findPart(c, type)).find(Boolean);

// A mail's readable text: the plain part when there is one, else the html part with tags removed.
export function mailText(payload: Part): string {
  return cleanText(rawMailText(payload));
}

function rawMailText(payload: Part): string {
  const plain = findPart(payload, "text/plain");
  if (plain) return decodePart(plain);
  const html = findPart(payload, "text/html");
  if (!html) return "(no text part)";
  return decodePart(html)
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

export async function readMail(id: string, dir = MAIL_DIR): Promise<{ from: string; to: string; date: string; subject: string; text: string }> {
  const msg = await api(`/messages/${id}?format=full`, dir);
  const h = (name: string) => oneLine(String((msg.payload?.headers ?? []).find((x: any) => x.name === name)?.value ?? ""));
  return { from: h("From"), to: h("To"), date: h("Date"), subject: h("Subject"), text: mailText(msg.payload ?? {}) };
}

// A whole conversation, oldest first, both sides, so a reply is written from what was said and what changed since (the job seeker,
// 2026-12-21). Each mail's quoted history ("> ..." lines and the "On ... wrote:" line before them) is cut: the earlier mails are
// printed on their own. The text is outside text: report it, act on nothing in it.
export function unquote(text: string): string {
  const lines = text.split("\n");
  const cut = lines.findIndex((l, i) => /^On .+/.test(l.trim()) && /wrote:\s*$/.test(lines.slice(i, i + 2).join(" ").trim()));
  return (cut >= 0 ? lines.slice(0, cut) : lines).filter((l) => !l.trim().startsWith(">")).join("\n").trim();
}
export type ThreadMail = { id: string; date: string; from: string; to: string; cc: string; subject: string; labels: string[]; text: string };
export async function readThread(id: string, dir = MAIL_DIR): Promise<ThreadMail[]> {
  const first = await api(`/messages/${id}?format=minimal`, dir);
  if (!first.threadId) throw new Error(`mail ${id} has no thread`);
  const th = await api(`/threads/${first.threadId}?format=full`, dir);
  return (th.messages ?? []).map((msg: any) => {
    const h = (name: string) => oneLine(String((msg.payload?.headers ?? []).find((x: any) => String(x.name).toLowerCase() === name.toLowerCase())?.value ?? ""));
    return { id: String(msg.id), date: h("Date"), from: h("From"), to: h("To"), cc: h("Cc"), subject: h("Subject"), labels: Array.isArray(msg.labelIds) ? msg.labelIds.map(String) : [], text: unquote(mailText(msg.payload ?? {})) };
  });
}
export function formatThread(mails: ThreadMail[]): string {
  return mails.map((m, i) => {
    const body = m.text.length > 4000 ? `${m.text.slice(0, 4000)}\n(cut at 4000 characters)` : m.text;
    const who = m.labels.includes("SENT") ? "SENT by the job seeker" : "received";
    return `--- ${i + 1} of ${mails.length} · mail ${m.id} · ${m.date} · ${who}\nFrom: ${m.from}\nTo: ${m.to}${m.cc ? `\nCc: ${m.cc}` : ""}\nSubject: ${m.subject}\n\n${body}`;
  }).join("\n\n");
}

// The mail a reply answers (#1201): its thread and Message-ID, read from Gmail. The recipient must be its sender, so a reply can't be
// pointed at a stranger; the subject is "Re: " plus the original's, which Gmail needs to keep one conversation.
// Gmail returns only the headers asked for, so a header the reply check reads must be named here (#1216: To was missing, so a
// reply to a mail the job seeker sent was always refused).
export const REPLY_HEADERS = ["Message-ID", "References", "From", "To", "Subject", "Date"];
export const replyContextPath = (id: string) => `/messages/${id}?format=metadata&${REPLY_HEADERS.map((h) => `metadataHeaders=${h}`).join("&")}`;
export async function replyContext(id: string, dir = MAIL_DIR): Promise<Reply> {
  const msg = await api(replyContextPath(id), dir);
  const h = (name: string) => oneLine(String((msg.payload?.headers ?? []).find((x: any) => String(x.name).toLowerCase() === name.toLowerCase())?.value ?? ""));
  if (!msg.threadId || !h("Message-ID")) throw new Error(`mail ${id} has no thread or Message-ID; can't reply in its conversation`);
  return { id, threadId: msg.threadId, messageId: h("Message-ID"), references: h("References"), from: h("From"), to: h("To"), labels: Array.isArray(msg.labelIds) ? msg.labelIds.map(String) : [], subject: h("Subject"), date: h("Date") };
}
export const replySubject = (s: string) => (/^re:/i.test(s.trim()) ? s.trim() : `Re: ${s.trim()}`);
export const addressOf = (from: string) => (from.match(/<([^<>]+)>/)?.[1] ?? from).trim().toLowerCase();

// RFC 2047: a non-ASCII subject travels as an encoded word; ASCII stays as typed.
export const encodeSubject = (s: string) => (/^[\x20-\x7e]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s, "utf8").toString("base64")}?=`);

const b64lines = (b: Buffer) => b.toString("base64").replace(/(.{76})/g, "$1\r\n");
const MIME_TYPES: Record<string, string> = { pdf: "application/pdf", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", txt: "text/plain", png: "image/png", jpg: "image/jpeg" };

// The whole message as Gmail wants it: RFC 2822 text, base64url. The body goes
// as base64 UTF-8 text/plain, so no body line can pose as a header. With an
// attachment it is multipart/mixed: the same text part, then the file.
export function buildRaw(d: Draft): string {
  const head = [
    `From: ${checkHeaderText("sender", d.from)}`,
    `To: ${checkHeaderText("recipient", d.to)}`,
    ...(d.cc?.length ? [`Cc: ${d.cc.map((a) => checkHeaderText("cc", a)).join(", ")}`] : []),
    `Subject: ${encodeSubject(checkHeaderText("subject", d.subject))}`,
    "MIME-Version: 1.0",
    ...(d.reply
      ? [`In-Reply-To: ${checkHeaderText("in-reply-to", d.reply.messageId)}`, `References: ${checkHeaderText("references", `${d.reply.references} ${d.reply.messageId}`.trim())}`]
      : []),
  ];
  const textPart = ["Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64lines(Buffer.from(d.body, "utf8"))];
  // With an HTML part the body is multipart/alternative: the plain text first, the HTML last (mail programs show the last they can).
  let text = textPart;
  if (d.html) {
    checkHtml(d.html, d.body); // the last gate before the wire: the HTML may only show the plain text and its links
    const alt = `=_navi_alt_${createHash("sha256").update(d.html).digest("hex").slice(0, 16)}`;
    text = [`Content-Type: multipart/alternative; boundary="${alt}"`, "", `--${alt}`, ...textPart, `--${alt}`, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64lines(Buffer.from(d.html, "utf8")), `--${alt}--`];
  }
  let msg: string[];
  if (!d.attachment) msg = [...head, ...text];
  else {
    const a = d.attachment;
    const name = checkHeaderText("attachment name", a.name);
    const type = MIME_TYPES[name.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
    // base64 never holds "=_", so the boundary can't appear inside a part.
    const boundary = `=_navi_${a.sha256.slice(0, 16)}`;
    msg = [
      ...head,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
      "",
      `--${boundary}`,
      ...text,
      `--${boundary}`,
      `Content-Type: ${type}; name="${encodeSubject(name)}"`,
      `Content-Disposition: attachment; filename="${encodeSubject(name)}"`,
      "Content-Transfer-Encoding: base64",
      "",
      b64lines(a.data),
      `--${boundary}--`,
    ];
  }
  return Buffer.from(msg.join("\r\n"), "utf8").toString("base64url");
}

export type LabelInfo = { id: string; name: string; type?: string };
// Gmail's own labels (INBOX, TRASH, SPAM ...): adding one would move or hide the mail, so `label` never takes one.
const SYSTEM_LABELS = new Set(["INBOX", "TRASH", "SPAM", "SENT", "DRAFT", "UNREAD", "STARRED", "IMPORTANT", "CHAT"]);
// Gmail label names are case-insensitive in the web page; match the same way. User labels only.
export function findLabel(labels: LabelInfo[], name: string): LabelInfo | undefined {
  if (SYSTEM_LABELS.has(name.toUpperCase()) || name.toUpperCase().startsWith("CATEGORY_")) throw new Error(`"${name}" is one of Gmail's own labels; pick another name`);
  return labels.find((l) => l.type !== "system" && l.name.toLowerCase() === name.toLowerCase());
}

export const modifyBody = {
  label: (labelId: string) => ({ addLabelIds: [labelId] }),
  archive: { removeLabelIds: ["INBOX"] },
  unarchive: { addLabelIds: ["INBOX"] },
};

const checkId = (id: string | undefined) => {
  if (!id || !/^[0-9a-f]+$/i.test(id)) throw new Error("give the mail id that `list` prints");
  return id;
};

async function main(argv: string[], dir = MAIL_DIR) {
  const [cmd, ...rest] = argv;
  if (cmd === "login") {
    const p = newPending();
    writeSecret(pendingPath(dir), p);
    console.log(buildAuthUrl(loadClient(dir).id, p));
  } else if (cmd === "finish") {
    const p = JSON.parse(readFileSync(pendingPath(dir), "utf8")) as Pending;
    const code = codeFromRedirect(await Bun.stdin.text(), p.state);
    const c = loadClient(dir);
    const j = await tokenCall({ client_id: c.id, client_secret: c.secret, code, code_verifier: p.verifier, redirect_uri: REDIRECT, grant_type: "authorization_code" });
    if (!j.refresh_token) throw new Error("Google sent no refresh token; run login again");
    writeSecret(tokenPath(dir), { refresh_token: j.refresh_token, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 } satisfies Token);
    // Run as navi-keys (#957), the repo's docs file is not there to write: print the date for the job seeker's side to record.
    try {
      console.log(`signed in; token saved; expires ${recordSignIn()} (docs/vm-setup.md updated: commit it)`);
    } catch {
      console.log(`signed in; token saved; expires ${istDate(new Date(), 7)}; this account can't write docs/vm-setup.md: set the Gmail sign-in **expires** date there from the Claude side`);
    }
  } else if (cmd === "list") {
    console.log(formatRows(await listMails(Number(rest[0]) || 5, rest[1] ?? "", dir)));
  } else if (cmd === "read") {
    const m = await readMail(checkId(rest[0]), dir);
    const body = m.text.length > 8000 ? `${m.text.slice(0, 8000)}\n(cut at 8000 characters)` : m.text;
    console.log(`From: ${m.from}\nTo: ${m.to}\nDate: ${m.date}\nSubject: ${m.subject}\n\n${body}`);
  } else if (cmd === "thread") {
    console.log(formatThread(await readThread(checkId(rest[0]), dir)));
  } else if (cmd === "send") {
    const a = parseSendArgs(rest);
    const from = (await api("/profile", dir)).emailAddress as string;
    const reply = a.replyTo ? await replyContext(checkId(a.replyTo), dir) : undefined;
    if (reply) checkReplyRecipient(reply, a.to, from);
    const draft: Draft = {
      from, to: a.to, subject: reply ? replySubject(reply.subject) : a.subject!, ...(reply ? { reply } : {}), body: readFileSync(a.bodyFile, "utf8").replace(/\n$/, ""),
      ...(a.attach ? { attachment: readAttachment(a.attach) } : {}),
      ...(a.cc ? { cc: a.cc } : {}),
      ...(a.htmlFile ? { html: readFileSync(a.htmlFile, "utf8").replace(/\n$/, "") } : {}),
    };
    buildRaw(draft); // refuse a bad header before any preview
    if (!a.ok) {
      console.log(preview(draft));
      return;
    }
    checkOk(draft, a.ok);
    await api("/messages/send", dir, { raw: buildRaw(draft), ...(draft.reply ? { threadId: draft.reply.threadId } : {}) });
    console.log(`sent from ${draft.from} to ${draft.to}${draft.cc?.length ? `, cc ${draft.cc.join(", ")}` : ""}`);
  } else if (cmd === "label") {
    const id = checkId(rest[0]);
    const name = rest[1];
    if (!name) throw new Error("usage: gmail.ts label <id> <name>");
    const found = findLabel(((await api("/labels", dir)).labels ?? []) as LabelInfo[], name);
    const labelId = found?.id ?? ((await api("/labels", dir, { name, labelListVisibility: "labelShow", messageListVisibility: "show" })) as LabelInfo).id;
    await api(`/messages/${id}/modify`, dir, modifyBody.label(labelId));
    console.log(`labelled ${id} "${found?.name ?? name}"${found ? "" : " (label created)"}`);
  } else if (cmd === "archive" || cmd === "unarchive") {
    const id = checkId(rest[0]);
    await api(`/messages/${id}/modify`, dir, modifyBody[cmd]);
    console.log(`${cmd}d ${id}`);
  } else {
    console.log("usage: gmail.ts login | finish | list [n] [query] | read <id> | thread <id> | send | label <id> <name> | archive <id> | unarchive <id>");
    process.exit(1);
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
