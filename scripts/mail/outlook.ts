// Outlook access for the job account (#739): Microsoft's own sign-in and Graph
// endpoints through fetch, no packages. The app is a public client (no secret):
// outlook.env holds its ID and the job alias, the token sits in
// outlook-token.json, both outside the repo (mode 600).
//
//   bun scripts/mail/outlook.ts login          print the sign-in link
//   bun scripts/mail/outlook.ts finish         read the redirected address on stdin, save the token
//   bun scripts/mail/outlook.ts list [n]       the last n mails sent to the job alias, each with its id; reads only
//   bun scripts/mail/outlook.ts label <id> <name>   add a category to a job alias mail (existing ones stay) (#740)
//   bun scripts/mail/outlook.ts archive <id>        move a job alias mail to Archive
//   bun scripts/mail/outlook.ts unarchive <id>      move it back to the Inbox
//   bun scripts/mail/outlook.ts aliases        the addresses Graph knows for the account
//
// All of the account's addresses deliver into one inbox, so `list` keeps only
// mail addressed to the job alias (#739: "Outlook: only mail to the job alias"),
// and label, archive and unarchive refuse any other mail. No command deletes.
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildPkceUrl, codeFromRedirect, formatRows, MAIL_DIR, newPending, parseEnv, type Pending, type Row } from "./gmail";
import { checkOk, type Draft, parseSendArgs, preview } from "./send-gate";

export const SCOPE = "offline_access User.Read Mail.ReadWrite Mail.Send";
// The app registers http://localhost; Microsoft ignores the port for loopback.
export const REDIRECT = "http://localhost:8765";
const AUTH_URL = "https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize";
const TOKEN_URL = "https://login.microsoftonline.com/consumers/oauth2/v2.0/token";
const GRAPH = "https://graph.microsoft.com/v1.0/me";

export type Config = { clientId: string; alias: string };
export type Token = { refresh_token: string; access_token: string; expires_at: number };
export type GraphMail = {
  id?: string;
  categories?: string[];
  receivedDateTime?: string;
  subject?: string;
  from?: { emailAddress?: { name?: string; address?: string } };
  toRecipients?: { emailAddress?: { address?: string } }[];
  ccRecipients?: { emailAddress?: { address?: string } }[];
};

export function loadConfig(dir = MAIL_DIR): Config {
  const env = parseEnv(readFileSync(join(dir, "outlook.env"), "utf8"));
  if (!env.OUTLOOK_CLIENT_ID || !env.OUTLOOK_ALIAS) throw new Error(`fill OUTLOOK_CLIENT_ID and OUTLOOK_ALIAS in ${join(dir, "outlook.env")}`);
  return { clientId: env.OUTLOOK_CLIENT_ID, alias: env.OUTLOOK_ALIAS };
}

export function buildAuthUrl(clientId: string, p: Pending): string {
  return buildPkceUrl(AUTH_URL, clientId, REDIRECT, SCOPE, p, { response_mode: "query", prompt: "consent" });
}

// Mail addressed to the alias in To or Cc, newest first, at most n. A Bcc is
// invisible to the reader, so mail that reached the alias only by Bcc is missed.
export function isToAlias(m: GraphMail, alias: string): boolean {
  const want = alias.toLowerCase();
  const hit = (list?: { emailAddress?: { address?: string } }[]) => (list ?? []).some((r) => r.emailAddress?.address?.toLowerCase() === want);
  return hit(m.toRecipients) || hit(m.ccRecipients);
}

export function toAlias(mails: GraphMail[], alias: string, n: number): Row[] {
  return mails
    .filter((m) => isToAlias(m, alias))
    .slice(0, n)
    .map((m) => ({
      id: m.id,
      date: m.receivedDateTime ?? "",
      from: m.from?.emailAddress ? `${m.from.emailAddress.name ?? ""} <${m.from.emailAddress.address ?? ""}>`.trim() : "",
      subject: m.subject ?? "",
    }));
}

const tokenPath = (dir: string) => join(dir, "outlook-token.json");
const pendingPath = (dir: string) => join(dir, "outlook-pending.json");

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

export async function accessToken(dir = MAIL_DIR): Promise<string> {
  const path = tokenPath(dir);
  if (!existsSync(path)) throw new Error("not signed in: run `navi-mail outlook login`");
  const t = JSON.parse(readFileSync(path, "utf8")) as Token;
  if (t.expires_at > Date.now() + 60_000) return t.access_token;
  const j = await tokenCall({ client_id: loadConfig(dir).clientId, refresh_token: t.refresh_token, grant_type: "refresh_token", scope: SCOPE });
  // Microsoft hands out a new refresh token on each use: keep it.
  const next: Token = { refresh_token: j.refresh_token ?? t.refresh_token, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 };
  writeSecret(path, next);
  return next.access_token;
}

// A path under /me, or the absolute @odata.nextLink Graph hands back for the next page.
// Immutable ids stay the same when a mail moves between folders, so an id from `list` still works after archive.
async function graph(pathOrUrl: string, dir = MAIL_DIR, write?: { method: "PATCH" | "POST"; body: unknown }): Promise<any> {
  const url = pathOrUrl.startsWith("http") ? pathOrUrl : `${GRAPH}${pathOrUrl}`;
  const res = await fetch(url, {
    method: write?.method ?? "GET",
    headers: { Authorization: `Bearer ${await accessToken(dir)}`, Prefer: 'IdType="ImmutableId"', ...(write ? { "Content-Type": "application/json" } : {}) },
    body: write ? JSON.stringify(write.body) : undefined,
  });
  if (!res.ok) throw new Error(`Graph ${url.split("?")[0].replace(GRAPH, "")} failed: ${res.status}`);
  return res.json();
}

export const PAGE_SIZE = 100;
export const MAX_PAGES = 5;
export type Page = { value?: GraphMail[]; next?: string };

// Page through the Inbox, newest first, until n mails to the alias are found or
// MAX_PAGES pages are read. The note says so when the limit, not the mailbox,
// ended the search: a silent short list would read as "no replies came".
export async function collectAlias(fetchPage: (next?: string) => Promise<Page>, alias: string, n: number, maxPages = MAX_PAGES): Promise<{ rows: Row[]; note?: string }> {
  const seen: GraphMail[] = [];
  let next: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const page = await fetchPage(next);
    seen.push(...(page.value ?? []));
    next = page.next;
    if (toAlias(seen, alias, n).length >= n || !next) break;
  }
  const rows = toAlias(seen, alias, n);
  const cut = rows.length < n && next;
  return { rows, note: cut ? `searched only the newest ${seen.length} Inbox mails; older mail to the alias is not checked` : undefined };
}

export async function listMails(n = 5, dir = MAIL_DIR): Promise<{ rows: Row[]; note?: string }> {
  const q = `$top=${PAGE_SIZE}&$orderby=receivedDateTime desc&$select=id,receivedDateTime,subject,from,toRecipients,ccRecipients`;
  return collectAlias(
    async (next) => {
      const j = await graph(next ?? `/mailFolders/inbox/messages?${encodeURI(q)}`, dir);
      return { value: j.value, next: j["@odata.nextLink"] };
    },
    loadConfig(dir).alias,
    n,
  );
}

export type Io = { get: (path: string) => Promise<any>; write: (path: string, method: "PATCH" | "POST", body: unknown) => Promise<any>; alias: string };

// label, archive and unarchive in one place: the mail is read first and nothing
// is written unless it was sent to the job alias. Returns the line to print.
export async function writeCommand(cmd: "label" | "archive" | "unarchive", id: string | undefined, name: string | undefined, io: Io): Promise<string> {
  if (!id || !/^[A-Za-z0-9_=%+-]+$/.test(id)) throw new Error("give the mail id that `list` prints");
  if (cmd === "label" && !name) throw new Error("usage: outlook.ts label <id> <name>");
  const path = `/messages/${encodeURIComponent(id)}`;
  const m = (await io.get(`${path}?$select=id,categories,toRecipients,ccRecipients`)) as GraphMail;
  if (!isToAlias(m, io.alias)) throw new Error("that mail was not sent to the job alias; refused");
  if (cmd === "label") {
    await io.write(path, "PATCH", { categories: addCategory(m.categories, name!) });
    return `labelled ${id} "${name}"`;
  }
  const moved = await io.write(`${path}/move`, "POST", { destinationId: FOLDER[cmd] });
  return `${cmd}d ${id}${moved?.id && moved.id !== id ? ` (new id ${moved.id})` : ""}`;
}

// Adding never replaces: the mail's categories keep what they had.
export const addCategory = (have: string[] | undefined, name: string) => {
  const list = have ?? [];
  return list.some((c) => c.toLowerCase() === name.toLowerCase()) ? list : [...list, name];
};

export const FOLDER = { archive: "archive", unarchive: "inbox" } as const;

// Only reached through the send gate: the caller has checked the --ok code.
export async function sendMail(d: Draft, dir = MAIL_DIR): Promise<void> {
  const res = await fetch(`${GRAPH}/sendMail`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await accessToken(dir)}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        subject: d.subject,
        body: { contentType: "Text", content: d.body },
        toRecipients: d.to.split(",").map((a) => ({ emailAddress: { address: a.trim() } })),
        from: { emailAddress: { address: d.from } },
      },
      saveToSentItems: true,
    }),
  });
  if (res.status !== 202) throw new Error(`Graph sendMail failed: ${res.status} ${(await res.text()).slice(0, 300)}`);
}

async function main(argv: string[], dir = MAIL_DIR) {
  const [cmd, ...rest] = argv;
  if (cmd === "login") {
    const p = newPending();
    writeSecret(pendingPath(dir), p);
    console.log(buildAuthUrl(loadConfig(dir).clientId, p));
  } else if (cmd === "finish") {
    const p = JSON.parse(readFileSync(pendingPath(dir), "utf8")) as Pending;
    const code = codeFromRedirect(await Bun.stdin.text(), p.state);
    const j = await tokenCall({ client_id: loadConfig(dir).clientId, code, code_verifier: p.verifier, redirect_uri: REDIRECT, grant_type: "authorization_code", scope: SCOPE });
    if (!j.refresh_token) throw new Error("Microsoft sent no refresh token; run login again");
    writeSecret(tokenPath(dir), { refresh_token: j.refresh_token, access_token: j.access_token, expires_at: Date.now() + j.expires_in * 1000 } satisfies Token);
    console.log("signed in; token saved");
  } else if (cmd === "list") {
    const { rows, note } = await listMails(Number(rest[0]) || 5, dir);
    console.log(formatRows(rows));
    if (note) console.error(`note: ${note}`);
  } else if (cmd === "send") {
    const a = parseSendArgs(rest);
    if (a.attach) throw new Error("--attach is Gmail only for now; send it with gmail.ts");
    if (a.cc || a.htmlFile) throw new Error("--cc and --html-file are Gmail only for now; send it with gmail.ts");
    if (a.replyTo || !a.subject) throw new Error("--reply-to is Gmail only for now (#1201); Outlook needs --subject");
    const draft: Draft = { from: loadConfig(dir).alias, to: a.to, subject: a.subject, body: readFileSync(a.bodyFile, "utf8").replace(/\n$/, "") };
    if (!a.ok) {
      console.log(preview(draft));
      return;
    }
    checkOk(draft, a.ok);
    await sendMail(draft, dir);
    console.log(`sent from ${draft.from} to ${draft.to}`);
  } else if (cmd === "label" || cmd === "archive" || cmd === "unarchive") {
    console.log(await writeCommand(cmd, rest[0], rest[1], { get: (p) => graph(p, dir), write: (p, method, body) => graph(p, dir, { method, body }), alias: loadConfig(dir).alias }));
  } else if (cmd === "aliases") {
    const me = await graph("?$select=mail,userPrincipalName,otherMails,proxyAddresses", dir);
    console.log(JSON.stringify({ mail: me.mail, userPrincipalName: me.userPrincipalName, otherMails: me.otherMails, proxyAddresses: me.proxyAddresses }, null, 2));
  } else {
    console.log("usage: outlook.ts login | finish | list [n] | send | label <id> <name> | archive <id> | unarchive <id> | aliases");
    process.exit(1);
  }
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}
