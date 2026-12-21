import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { accessToken, buildAuthUrl, challengeOf, explainRefreshError, recordSignIn, codeFromRedirect, formatRows, mailText, newPending, parseEnv, REDIRECT, SCOPE } from "./gmail";

test("parseEnv reads KEY=value lines and keeps '=' inside a value", () => {
  expect(parseEnv("A=1\nB=x=y\n\nnoequals\n")).toEqual({ A: "1", B: "x=y" });
});

test("the sign-in link asks for gmail.modify only, offline, with a PKCE challenge that matches the verifier", () => {
  const p = newPending();
  const u = new URL(buildAuthUrl("cid", p));
  expect(u.searchParams.get("scope")).toBe(SCOPE);
  expect(SCOPE.endsWith("gmail.modify")).toBe(true);
  expect(u.searchParams.get("redirect_uri")).toBe(REDIRECT);
  expect(u.searchParams.get("access_type")).toBe("offline");
  expect(u.searchParams.get("state")).toBe(p.state);
  expect(u.searchParams.get("code_challenge")).toBe(createHash("sha256").update(p.verifier).digest("base64url"));
  expect(challengeOf(p.verifier)).toBe(u.searchParams.get("code_challenge")!);
});

test("codeFromRedirect returns the code when the state matches", () => {
  expect(codeFromRedirect(`${REDIRECT}/?state=s1&code=abc&scope=x\n`, "s1")).toBe("abc");
});

test("codeFromRedirect refuses another sign-in's state, a refusal and a missing code", () => {
  expect(() => codeFromRedirect(`${REDIRECT}/?state=other&code=abc`, "s1")).toThrow("state differs");
  expect(() => codeFromRedirect(`${REDIRECT}/?error=access_denied&state=s1`, "s1")).toThrow("access_denied");
  expect(() => codeFromRedirect(`${REDIRECT}/?state=s1`, "s1")).toThrow("no code");
});

test("formatRows prints IST and keeps each mail on one line", () => {
  const out = formatRows([{ date: "Mon, 02 Nov 2026 12:00:00 +0000", from: "A <a@x.com>", subject: "Hi\nthere\tfriend" }]);
  expect(out).toBe("2 Nov 2026, 17:30 IST | A <a@x.com> | Hi there friend");
});

const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64url");

test("mailText takes the plain part of a multipart mail and decodes it", () => {
  const payload = { mimeType: "multipart/alternative", parts: [
    { mimeType: "text/plain", body: { data: b64("Hello\nsecond line") } },
    { mimeType: "text/html", body: { data: b64("<p>Hello</p>") } },
  ] };
  expect(mailText(payload)).toBe("Hello\nsecond line");
});

test("mailText falls back to the html part with tags and entities stripped", () => {
  const payload = { mimeType: "text/html", body: { data: b64("<style>x{}</style><p>Join us&nbsp;at 5 &amp; 6</p><br>Bye") } };
  expect(mailText(payload)).toBe("Join us at 5 & 6\nBye");
});

test("mailText turns the numeric space entity into a space", () => {
  expect(mailText({ mimeType: "text/html", body: { data: b64("<p>Thanks&#160;again</p>") } })).toBe("Thanks again");
});

test("mailText drops terminal escapes, C1 controls and bidi overrides but keeps line breaks", () => {
  const evil = "ok\u001b[2J\u001b]0;pwn\u0007 line\r\nnext\u009b31m \u202eevil\u2066 tab\there";
  expect(mailText({ mimeType: "text/plain", body: { data: b64(evil) } })).toBe("ok[2J]0;pwn line\nnext31m evil tab here");
  expect(mailText({ mimeType: "text/html", body: { data: b64(`<p>${evil}</p>`) } })).toBe("ok[2J]0;pwn line\nnext31m evil tab here");
});

test("a header and a body lose direction marks, zero-width characters and line separators", () => {
  const sneaky = "a\u200eb\u200fc\u2028d\u2029e\u061cf\u200b\u200c\u200dg\u2060h\ufeffi";
  expect(formatRows([{ date: "d", from: sneaky, subject: "s" }])).toBe("d | a b c d e f g h i | s");
  expect(mailText({ mimeType: "text/plain", body: { data: b64(sneaky) } })).toBe("abcdefghi");
});

test("formatRows strips C1 controls and bidi overrides from headers too", () => {
  expect(formatRows([{ date: "d", from: "a\u009bb\u202ec", subject: "s\u007fx" }])).toBe("d | a b c | s x");
});

test("mailText finds a plain part nested inside another multipart", () => {
  const payload = { mimeType: "multipart/mixed", parts: [
    { mimeType: "multipart/alternative", parts: [{ mimeType: "text/plain", body: { data: b64("nested") } }] },
    { mimeType: "application/pdf", filename: "a.pdf", body: { attachmentId: "x" } },
  ] };
  expect(mailText(payload)).toBe("nested");
});

test("mailText says so when a mail has no text part", () => {
  expect(mailText({ mimeType: "multipart/mixed", parts: [] })).toBe("(no text part)");
});

test("formatRows keeps an unreadable date as text", () => {
  expect(formatRows([{ date: "not a date", from: "f", subject: "s" }])).toBe("not a date | f | s");
});

test("codeFromRedirect accepts the quoted string the browser tool saves", () => {
  expect(codeFromRedirect(`"${REDIRECT}/?state=s1&code=abc"\n`, "s1")).toBe("abc");
});

// --- #740: send, label, archive ---
import { buildRaw, encodeSubject, findLabel, modifyBody } from "./gmail";
import { checkHeaderText } from "./send-gate";

const d = { from: "me@gmail.com", to: "you@outlook.in", subject: "Hello", body: "Line one\nLine two" };
const decode = (raw: string) => Buffer.from(raw, "base64url").toString("utf8");

test("buildRaw makes plain headers and a base64 UTF-8 body", () => {
  const msg = decode(buildRaw(d));
  const [head, body] = msg.split("\r\n\r\n");
  expect(head.split("\r\n")).toEqual(["From: me@gmail.com", "To: you@outlook.in", "Subject: Hello", "MIME-Version: 1.0", "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64"]);
  expect(Buffer.from(body.replace(/\r\n/g, ""), "base64").toString("utf8")).toBe("Line one\nLine two");
});

test("a non-ASCII subject is an RFC 2047 encoded word and decodes back", () => {
  const s = "Résumé – नमस्ते";
  const enc = encodeSubject(s);
  expect(enc.startsWith("=?UTF-8?B?") && enc.endsWith("?=")).toBe(true);
  expect(Buffer.from(enc.slice(10, -2), "base64").toString("utf8")).toBe(s);
  expect(encodeSubject("Plain subject")).toBe("Plain subject");
  expect(decode(buildRaw({ ...d, subject: s }))).toContain(`Subject: ${enc}`);
});

test("a non-ASCII body survives the round trip", () => {
  const msg = decode(buildRaw({ ...d, body: "नमस्ते — café" }));
  expect(Buffer.from(msg.split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString("utf8")).toBe("नमस्ते — café");
});

test("a subject or sender with a line break or control character is refused (no hidden Bcc)", () => {
  expect(() => buildRaw({ ...d, subject: "Hi\r\nBcc: x@evil.com" })).toThrow("subject");
  expect(() => buildRaw({ ...d, subject: "Hi\nBcc: x@evil.com" })).toThrow("refused");
  expect(() => buildRaw({ ...d, from: "me@gmail.com\r\nBcc: x@evil.com" })).toThrow("sender");
  expect(() => buildRaw({ ...d, to: "a@b.co\nBcc: x@evil.com" })).toThrow("recipient");
  expect(() => buildRaw({ ...d, subject: "tab\there" })).toThrow("refused");
  expect(() => checkHeaderText("subject", "a b")).toThrow("refused");
  expect(checkHeaderText("subject", "fine – ünï")).toBe("fine – ünï");
});

test("a body line that looks like a header stays in the body", () => {
  const msg = decode(buildRaw({ ...d, body: "Bcc: x@evil.com\r\n\r\nhi" }));
  expect(msg.split("\r\n\r\n")[0]).not.toContain("Bcc");
});

test("findLabel matches a name in any letter case", () => {
  const labels = [{ id: "L1", name: "Recruiters" }, { id: "L2", name: "Other" }];
  expect(findLabel(labels, "recruiters")?.id).toBe("L1");
  expect(findLabel(labels, "missing")).toBeUndefined();
});

test("label, archive and unarchive only touch the labels they name; none deletes", () => {
  expect(modifyBody.label("L1")).toEqual({ addLabelIds: ["L1"] });
  expect(modifyBody.archive).toEqual({ removeLabelIds: ["INBOX"] });
  expect(modifyBody.unarchive).toEqual({ addLabelIds: ["INBOX"] });
});

test("formatRows puts the id first when the row has one", () => {
  expect(formatRows([{ id: "19abc", date: "not a date", from: "f", subject: "s" }])).toBe("19abc | not a date | f | s");
});

test("label never takes one of Gmail's own labels, so it can't trash, spam or hide a mail", () => {
  const labels = [{ id: "TRASH", name: "TRASH", type: "system" }, { id: "L1", name: "Recruiters", type: "user" }];
  for (const n of ["TRASH", "trash", "SPAM", "Inbox", "CATEGORY_PROMOTIONS"]) expect(() => findLabel(labels, n)).toThrow("Gmail's own labels");
  expect(findLabel(labels, "Recruiters")?.id).toBe("L1");
});

test("findLabel ignores a system label even when a name matches it exactly", () => {
  expect(findLabel([{ id: "X", name: "Offers", type: "system" }], "Offers")).toBeUndefined();
});

test("a refresh token Google rejects prints the sign-in line; other errors stay as they are (#741)", () => {
  expect(explainRefreshError("token call failed: invalid_grant Token has been expired or revoked.")).toBe("Gmail sign-in expired: run `navi-mail gmail login`");
  expect(explainRefreshError("token call failed: 500")).toBe("token call failed: 500");
});

test("accessToken turns Google's invalid_grant into the sign-in line", async () => {
  const dir = mkdtempSync(join(tmpdir(), "gmail-"));
  const realFetch = globalThis.fetch;
  try {
    writeFileSync(join(dir, "gmail.env"), "GMAIL_CLIENT_ID=a\nGMAIL_CLIENT_SECRET=b\n");
    writeFileSync(join(dir, "gmail-token.json"), JSON.stringify({ refresh_token: "r", access_token: "x", expires_at: 0 }));
    globalThis.fetch = (async () => new Response(JSON.stringify({ error: "invalid_grant" }), { status: 400 })) as unknown as typeof fetch;
    await expect(accessToken(dir)).rejects.toThrow("Gmail sign-in expired: run `navi-mail gmail login`");
  } finally {
    globalThis.fetch = realFetch;
    rmSync(dir, { recursive: true });
  }
});

// --- --attach: one file, covered by the --ok code ---
import { draftCode, parseSendArgs, preview, readAttachment } from "./send-gate";

test("an attachment makes multipart/mixed: the text part, then the file, both decoding back", () => {
  const dir = mkdtempSync(join(tmpdir(), "attach-"));
  try {
    const file = join(dir, "CV.pdf");
    const bytes = Buffer.from("%PDF-1.4 fake ✓");
    writeFileSync(file, bytes);
    const msg = decode(buildRaw({ ...d, attachment: readAttachment(file) }));
    const boundary = msg.match(/boundary="([^"]+)"/)![1];
    const parts = msg.split(`--${boundary}`);
    expect(parts.length).toBe(4); // head, text, file, closing "--"
    expect(parts[3].trim()).toBe("--");
    const [textHead, textBody] = parts[1].trim().split("\r\n\r\n");
    expect(textHead).toContain("text/plain; charset=UTF-8");
    expect(Buffer.from(textBody.replace(/\r\n/g, ""), "base64").toString("utf8")).toBe("Line one\nLine two");
    const [fileHead, fileBody] = parts[2].trim().split("\r\n\r\n");
    expect(fileHead).toContain('Content-Type: application/pdf; name="CV.pdf"');
    expect(fileHead).toContain('Content-Disposition: attachment; filename="CV.pdf"');
    expect(Buffer.from(fileBody.replace(/\r\n/g, ""), "base64").equals(bytes)).toBe(true);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("the --ok code covers the attached file: another file or changed bytes need a new yes", () => {
  const dir = mkdtempSync(join(tmpdir(), "attach-"));
  try {
    const file = join(dir, "CV.pdf");
    writeFileSync(file, "one");
    const one = draftCode({ ...d, attachment: readAttachment(file) });
    writeFileSync(file, "two");
    expect(draftCode({ ...d, attachment: readAttachment(file) })).not.toBe(one);
    expect(one).not.toBe(draftCode(d));
    expect(draftCode(d)).toBe(draftCode({ ...d })); // no attachment: the code it always was
    expect(preview({ ...d, attachment: readAttachment(file) })).toContain("Attached: CV.pdf (1 KB, sha256 ");
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("--attach takes one file; a name with a line break or quote, or a file over 5 MB, is refused", () => {
  const base = ["--to", "a@b.co", "--subject", "s", "--body-file", "f"];
  expect(parseSendArgs([...base, "--attach", "x.pdf"]).attach).toBe("x.pdf");
  expect(parseSendArgs(base).attach).toBeUndefined();
  expect(() => parseSendArgs([...base, "--attach", "x.pdf", "--attach", "y.pdf"])).toThrow("one --attach");
  const dir = mkdtempSync(join(tmpdir(), "attach-"));
  try {
    writeFileSync(join(dir, 'a"b.pdf'), "x");
    expect(() => readAttachment(join(dir, 'a"b.pdf'))).toThrow("quote");
    writeFileSync(join(dir, "a\nb.pdf"), "x");
    expect(() => readAttachment(join(dir, "a\nb.pdf"))).toThrow("refused");
    writeFileSync(join(dir, "big.pdf"), Buffer.alloc(5 * 1024 * 1024 + 1));
    expect(() => readAttachment(join(dir, "big.pdf"))).toThrow("over 5 MB");
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("recordSignIn writes the date 7 days on into the Gmail sign-in line", () => {
  const dir = mkdtempSync(join(tmpdir(), "gmail-"));
  try {
    const doc = join(dir, "vm-setup.md");
    writeFileSync(doc, "- **Gmail sign-in**: **expires 2026-11-09**.\n");
    expect(recordSignIn(new Date("2026-11-09T06:00:00Z"), doc)).toBe("2026-11-16");
    expect(readFileSync(doc, "utf8")).toBe("- **Gmail sign-in**: **expires 2026-11-16**.\n");
  } finally {
    rmSync(dir, { recursive: true });
  }
});

const plainBody = "Hi\nLinkedIn (https://example.com)";
const htmlBody = '<p>Hi</p><p><a href="https://example.com">LinkedIn</a></p>';

test("buildRaw writes a Cc header and a multipart/alternative with the plain text first and the HTML last", () => {
  const msg = decode(buildRaw({ ...d, body: plainBody, cc: ["joypal@alumni.iitm.ac.in"], html: htmlBody }));
  expect(msg).toContain("Cc: joypal@alumni.iitm.ac.in");
  expect(msg).toContain("multipart/alternative");
  expect(msg.indexOf("text/plain")).toBeLessThan(msg.indexOf("text/html"));
  const html = msg.slice(msg.indexOf("text/html"));
  expect(Buffer.from(html.split("\r\n\r\n")[1].split("\r\n--")[0].replace(/\r\n/g, ""), "base64").toString("utf8")).toContain("https://example.com");
});

test("a line break in a Cc address is refused", () => {
  expect(() => buildRaw({ ...d, cc: ["a@b.co\r\nBcc: x@y.co"] })).toThrow("line break");
});

test("buildRaw refuses HTML that shows other text than the plain part", () => {
  expect(() => buildRaw({ ...d, body: plainBody, html: "<p>Something else entirely</p>" })).toThrow("different text");
});

test("with an HTML part and an attachment the mail is mixed, holding the alternative and then the file", () => {
  const att = { name: "a.txt", data: Buffer.from("x"), sha256: "ab".repeat(32) };
  const msg = decode(buildRaw({ ...d, body: plainBody, html: htmlBody, attachment: att }));
  expect(msg.indexOf("multipart/mixed")).toBeLessThan(msg.indexOf("multipart/alternative"));
  expect(msg.indexOf("multipart/alternative")).toBeLessThan(msg.indexOf('filename="a.txt"'));
});

// A threaded reply (#1201)
import { addressOf, buildRaw, replySubject } from "./gmail";
const rep = { id: "i1", threadId: "t1", messageId: "<m1@mail.gmail.com>", references: "<m0@mail.gmail.com>", from: "Donta Wade <dontabernard@gmail.com>", subject: "Hello", date: "d" };

test("a reply carries In-Reply-To and References, the chain ending in the mail it answers", () => {
  const raw = Buffer.from(buildRaw({ from: "me@gmail.com", to: "dontabernard@gmail.com", subject: "Re: Hello", body: "Hi", reply: rep }), "base64url").toString("utf8");
  expect(raw).toContain("In-Reply-To: <m1@mail.gmail.com>\r\n");
  expect(raw).toContain("References: <m0@mail.gmail.com> <m1@mail.gmail.com>\r\n");
  const none = Buffer.from(buildRaw({ from: "me@gmail.com", to: "a@b.co", subject: "Hello", body: "Hi" }), "base64url").toString("utf8");
  expect(none).not.toContain("In-Reply-To");
});

test("a reply with no earlier References gets only the Message-ID, and a line break in a header is refused", () => {
  const raw = Buffer.from(buildRaw({ from: "me@gmail.com", to: "a@b.co", subject: "Re: x", body: "Hi", reply: { ...rep, references: "" } }), "base64url").toString("utf8");
  expect(raw).toContain("References: <m1@mail.gmail.com>\r\n");
  expect(() => buildRaw({ from: "me@gmail.com", to: "a@b.co", subject: "Re: x", body: "Hi", reply: { ...rep, messageId: "<m1>\r\nBcc: x@y.co" } })).toThrow("control character");
});

test("replySubject adds Re: once, and addressOf reads the address inside angle brackets", () => {
  expect(replySubject("Hello")).toBe("Re: Hello");
  expect(replySubject("Re: Hello")).toBe("Re: Hello");
  expect(replySubject("RE: Hello")).toBe("RE: Hello");
  expect(addressOf("Donta Wade <DontaBernard@gmail.com>")).toBe("dontabernard@gmail.com");
  expect(addressOf("a@b.co")).toBe("a@b.co");
});

import { replyContextPath, REPLY_HEADERS } from "./gmail";
test("replyContext asks Gmail for every header the reply check reads, To included (#1216 shipped without it)", () => {
  const url = replyContextPath("abc123");
  expect(url.startsWith("/messages/abc123?format=metadata&")).toBe(true);
  for (const h of ["Message-ID", "References", "From", "To", "Subject", "Date"]) expect(url).toContain(`metadataHeaders=${h}`);
  expect(REPLY_HEADERS).toContain("To");
});

import { formatThread, unquote } from "./gmail";
test("unquote drops the quoted history and its 'On ... wrote:' line", () => {
  const text = "Thanks, January works.\n\nOn Mon, Dec 21, 2026 at 9:54 AM <me@gmail.com> wrote:\n\n> Hi Saqib,\n> older text";
  expect(unquote(text)).toBe("Thanks, January works.");
  expect(unquote("No quote here")).toBe("No quote here");
  expect(unquote("Line one\n> a quoted line\nLine two")).toBe("Line one\nLine two");
});
test("formatThread prints the mails in order, saying which side sent each", () => {
  const out = formatThread([
    { id: "a", date: "Mon, 21 Dec 2026 09:54 +0400", from: "me@gmail.com", to: "s@x.co", cc: "", subject: "Hi", labels: ["SENT"], text: "First" },
    { id: "b", date: "Mon, 21 Dec 2026 10:08 +0400", from: "s@x.co", to: "me@gmail.com", cc: "c@x.co", subject: "Re: Hi", labels: ["INBOX"], text: "Second" },
  ]);
  expect(out.indexOf("1 of 2")).toBeLessThan(out.indexOf("2 of 2"));
  expect(out).toContain("SENT by the job seeker");
  expect(out).toContain("received");
  expect(out).toContain("Cc: c@x.co");
  expect(out.indexOf("First")).toBeLessThan(out.indexOf("Second"));
});
