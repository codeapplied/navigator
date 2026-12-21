import { test, expect } from "bun:test";
import { addressesIn, checkReplyRecipient, checkAlsoCc, checkOk, checkRecipient, draftCode, parseSendArgs, preview, type Draft } from "./send-gate";

const d: Draft = { from: "job@outlook.in", to: "me@example.com", subject: "Test", body: "Hello\nthere" };

test("the code is stable for the same draft and changes with any field", () => {
  expect(draftCode(d)).toBe(draftCode({ ...d }));
  for (const k of ["from", "to", "subject", "body"] as const) expect(draftCode({ ...d, [k]: d[k] + "x" })).not.toBe(draftCode(d));
});

test("checkOk refuses a missing code and a code for other text, and accepts the matching one", () => {
  expect(() => checkOk(d, undefined)).toThrow("no --ok");
  expect(() => checkOk({ ...d, body: "changed" }, draftCode(d))).toThrow("different text");
  expect(() => checkOk(d, draftCode(d))).not.toThrow();
});

test("the preview shows the exact text and the code, and says nothing is sent", () => {
  const p = preview(d);
  expect(p).toContain("From:    job@outlook.in");
  expect(p).toContain("Hello\nthere");
  expect(p).toContain(`--ok ${draftCode(d)}`);
  expect(p).toContain("Nothing is sent yet");
});

test("--to takes one or several plain addresses, comma-separated, no repeats", () => {
  expect(checkRecipient("a@b.co")).toBe("a@b.co");
  expect(checkRecipient("a@b.co,c@d.co")).toBe("a@b.co, c@d.co");
  for (const bad of ["a@b.co; c@d.co", "a b@c.co", "nope", "a@b.co,", "a@b.co,A@B.co", "a@b.co,nope", '"x@y.co, q"@w.co', "<x@y.co>", "x(c)@y.co", "x\\@y.co"]) expect(() => checkRecipient(bad)).toThrow();
});

test("parseSendArgs needs --to, --subject and --body-file; --ok is optional", () => {
  expect(parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt"])).toEqual({ to: "a@b.co", subject: "S", bodyFile: "f.txt", ok: undefined });
  expect(parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt", "--ok", "abc"]).ok).toBe("abc");
  expect(() => parseSendArgs(["--to", "a@b.co"])).toThrow("usage");
});

// Cc and an HTML part (#1187): only the job seeker's own two Cc addresses may be Cc'd, and the HTML may only show the plain text.
import { ALLOWED_CC, checkCc, checkHtml } from "./send-gate";

const plain = "Hi there\nLinkedIn (https://www.linkedin.com/in/x)\nWhatsApp +91 1 (https://wa.me/911)";
const html = '<p>Hi there</p><p><a href="https://www.linkedin.com/in/x">LinkedIn</a><br><a href="https://wa.me/911">WhatsApp +91 1</a></p>';
const dh: Draft = { ...d, body: plain };

test("checkCc takes any plain addresses, lower-cased, no repeats, no display names", () => {
  expect(checkCc(ALLOWED_CC.join(", "))).toEqual(ALLOWED_CC);
  expect(checkCc(ALLOWED_CC[0].toUpperCase())).toEqual([ALLOWED_CC[0]]);
  expect(checkCc(`${ALLOWED_CC[0]},Boss@Example.com`)).toEqual([ALLOWED_CC[0], "boss@example.com"]);
  for (const bad of [`${ALLOWED_CC[0]},${ALLOWED_CC[0]}`, "", " , ", "<x@y.co>", "x y@z.co", "x@y.co;z@y.co", "Name <x@y.co>"]) expect(() => checkCc(bad)).toThrow();
});

test("the code changes with the Cc and with the HTML, and stays the old code without them", () => {
  const base = draftCode(dh);
  expect(draftCode({ ...dh, cc: [ALLOWED_CC[0]] })).not.toBe(base);
  expect(draftCode({ ...dh, cc: [ALLOWED_CC[0]] })).not.toBe(draftCode({ ...dh, cc: ALLOWED_CC }));
  expect(draftCode({ ...dh, html })).not.toBe(base);
  expect(draftCode({ ...dh, html })).not.toBe(draftCode({ ...dh, html: html.replace("WhatsApp", "WhatsApp ") }));
  expect(draftCode({ ...dh, cc: [] })).toBe(base);
});

test("a field can't move into another: an attachment named like a Cc marker gives another code", () => {
  const att = { name: "cc", data: Buffer.from("x"), sha256: ALLOWED_CC[0] };
  expect(draftCode({ ...dh, attachment: att })).not.toBe(draftCode({ ...dh, cc: [ALLOWED_CC[0]] }));
  expect(draftCode({ ...dh, subject: "a", body: plain })).not.toBe(draftCode({ ...dh, subject: "a" + plain.slice(0, 0), body: plain + " " }));
});

test("checkHtml accepts the same text with its links and returns each link's text and target", () => {
  const r = checkHtml(html, plain);
  expect(r.links).toEqual([{ text: "LinkedIn", href: "https://www.linkedin.com/in/x" }, { text: "WhatsApp +91 1", href: "https://wa.me/911" }]);
});

test("checkHtml refuses scripts, forms, images, styles, comments, other attributes and unquoted or odd links", () => {
  const bad = [
    '<script>x</script>Hi there', '<form action="x">Hi there</form>', '<img src="https://a.co/p.png">', '<style>p{}</style>Hi there', '<!-- c -->Hi there',
    '<p style="display:none">Hi there</p>', '<a href=https://a.co>x</a>', '<a href="javascript:alert(1)">x</a>', '<a href="https://a.co" target="_blank">x</a>',
    '<meta http-equiv="refresh">', '<base href="https://a.co">', '<iframe src="https://a.co"></iframe>',
  ];
  for (const b of bad) expect(() => checkHtml(b, "Hi there")).toThrow();
});

test("checkHtml refuses text that differs from the plain part, a link missing from it, and unknown entities", () => {
  expect(() => checkHtml("<p>Hi there, and also this</p>", "Hi there")).toThrow("different text");
  expect(() => checkHtml('<p>Hi <a href="https://evil.example/x">there</a></p>', "Hi there")).toThrow("not written in the plain part");
  expect(() => checkHtml("<p>Hi &copy; there</p>", "Hi there")).toThrow("entity");
  expect(() => checkHtml("<p>Hi there</p>", "Hi there")).not.toThrow();
});

test("the preview lists the Cc and every link with its text", () => {
  const p = preview({ ...dh, cc: ALLOWED_CC, html });
  expect(p).toContain(`Cc:      ${ALLOWED_CC.join(", ")}`);
  expect(p).toContain("LinkedIn -> https://www.linkedin.com/in/x | WhatsApp +91 1 -> https://wa.me/911");
});

test("parseSendArgs reads --cc and --html-file", () => {
  const a = parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt", "--cc", ALLOWED_CC.join(","), "--html-file", "f.html"]);
  expect(a.cc).toEqual(ALLOWED_CC);
  expect(a.htmlFile).toBe("f.html");
  expect(parseSendArgs(["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt", "--cc", "x@y.co"]).cc).toEqual(["x@y.co"]);
  expect(ALLOWED_CC).toEqual(["joypal@alumni.iitm.ac.in", "navaneeth.joypal.2024@iimu.ac.in"]);
});

test("an escaped & in a link is accepted and matched to the plain part's raw address", () => {
  const r = checkHtml('<p><a href="https://a.co/x?a=1&amp;b=2">go</a></p>', "go (https://a.co/x?a=1&b=2)");
  expect(r.links).toEqual([{ text: "go", href: "https://a.co/x?a=1&b=2" }]);
});

test("a flag with no value is refused, not skipped", () => {
  const base = ["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt"];
  for (const flag of ["--cc", "--html-file", "--attach", "--ok"]) expect(() => parseSendArgs([...base, flag])).toThrow("needs a value");
  expect(() => parseSendArgs([...base, "--cc", "--ok", "abc"])).toThrow("needs a value");
});

// A threaded reply (#1201)
const reply = { id: "1a2906bbabd04870", threadId: "t1", messageId: "<m1@mail.gmail.com>", references: "<m0@mail.gmail.com>", from: "Donta Wade <dontabernard@gmail.com>", subject: "Re: Hello", date: "Sat, 19 Dec 2026 14:28:14 -0800" };
const base = { from: "me@gmail.com", to: "dontabernard@gmail.com", subject: "Re: Hello", body: "Hi" };

test("a reply changes the code, with its id, thread and Message-ID; a draft without one keeps its code", () => {
  const plain = draftCode(base);
  expect(draftCode({ ...base, reply })).not.toBe(plain);
  expect(draftCode({ ...base, reply })).not.toBe(draftCode({ ...base, reply: { ...reply, id: "other" } }));
  expect(draftCode({ ...base, reply })).not.toBe(draftCode({ ...base, reply: { ...reply, threadId: "t2" } }));
  expect(draftCode({ ...base, reply })).not.toBe(draftCode({ ...base, reply: { ...reply, messageId: "<m2@x>" } }));
  expect(draftCode(base)).toBe(plain);
});

test("the preview names the mail a reply answers", () => {
  const p = preview({ ...base, reply });
  expect(p).toContain("Reply to: mail 1a2906bbabd04870");
  expect(p).toContain("goes in that conversation");
  expect(preview(base)).not.toContain("Reply to:");
});

test("parseSendArgs takes --reply-to in place of --subject, and refuses both", () => {
  const a = parseSendArgs(["--to", "a@b.co", "--reply-to", "abc123", "--body-file", "f.txt"]);
  expect(a.replyTo).toBe("abc123");
  expect(a.subject).toBeUndefined();
  expect(() => parseSendArgs(["--to", "a@b.co", "--reply-to", "abc123", "--subject", "x", "--body-file", "f.txt"])).toThrow("drop --subject");
  expect(() => parseSendArgs(["--to", "a@b.co", "--body-file", "f.txt"])).toThrow("usage");
});

test("--also-cc adds one second address for the same person to the Cc, after the own two", () => {
  const base = ["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt"];
  const a = parseSendArgs([...base, "--cc", ALLOWED_CC.join(","), "--also-cc", "Second@B.co"]);
  expect(a.cc).toEqual([...ALLOWED_CC, "second@b.co"]);
  expect(parseSendArgs([...base, "--also-cc", "second@b.co"]).cc).toEqual(["second@b.co"]);
  const dd = { ...d, cc: a.cc };
  expect(preview(dd)).toContain("second@b.co");
  expect(draftCode(dd)).not.toBe(draftCode({ ...d, cc: ALLOWED_CC }));
});

test("--also-cc is one plain address: no list, no repeat, not the To, not an own address", () => {
  const base = ["--to", "a@b.co", "--subject", "S", "--body-file", "f.txt"];
  expect(() => parseSendArgs([...base, "--also-cc", "x@y.co,z@y.co"])).toThrow("one plain address");
  expect(() => parseSendArgs([...base, "--also-cc", "x@y.co", "--also-cc", "z@y.co"])).toThrow("one --also-cc per send");
  expect(() => parseSendArgs([...base, "--also-cc", "A@b.co"])).toThrow("same address as --to");
  expect(() => parseSendArgs([...base, "--also-cc", ALLOWED_CC[0]])).toThrow("the own two go in --cc");
  expect(() => parseSendArgs([...base, "--also-cc"])).toThrow("needs a value");
  expect(parseSendArgs([...base, "--cc", "x@y.co", "--also-cc", "z@y.co"]).cc).toEqual(["x@y.co", "z@y.co"]);
  for (const bad of ["<x@y.co>", "a:x@y.co", "x@y.co>", "x@y.co(c)", "\"x\"@y.co", `<${ALLOWED_CC[0]}>`, "<a@b.co>"]) expect(() => parseSendArgs([...base, "--also-cc", bad])).toThrow();
  expect(() => checkAlsoCc("a line\nbreak@y.co", "a@b.co")).toThrow();
});

test("a reply goes to the mail's sender; a mail the job seeker sent can be answered to one of its recipients, never anyone else (#1216)", () => {
  const own = "me@gmail.com";
  const received = { id: "r1", from: "Donta Wade <donta@x.com>", to: "me@gmail.com" };
  const sent = { id: "s1", from: "Navaneeth <me@gmail.com>", to: "Prasad Vite <prasad@x.com>, other@y.com", labels: ["SENT"] };
  expect(() => checkReplyRecipient(received, "Donta@X.com", own)).not.toThrow();
  expect(() => checkReplyRecipient(received, "other@y.com", own)).toThrow("must be the sender");
  expect(() => checkReplyRecipient(received, "me@gmail.com", own)).toThrow("must be the sender"); // my own address is a recipient, but the mail was not mine
  expect(() => checkReplyRecipient(sent, "prasad@x.com", own)).not.toThrow();
  expect(() => checkReplyRecipient(sent, "me@gmail.com", own)).not.toThrow(); // the sender is me
  expect(() => checkReplyRecipient(sent, "stranger@z.com", own)).toThrow("one of its recipients");
  expect(() => checkReplyRecipient({ id: "s2", from: "me@gmail.com", labels: ["SENT"] }, "prasad@x.com", own)).toThrow(); // no To header recorded
  expect(() => checkReplyRecipient({ id: "s3", from: "Evil <evil@z.com>", to: "me@gmail.com", labels: ["SENT"] }, "me@gmail.com", own)).toThrow();
});

test("a display name never counts as an address: only the bracketed address or the bare value does (review of #1217)", () => {
  expect(addressesIn('"evil@x.com" <real@y.com>')).toEqual(["real@y.com"]);
  expect(addressesIn('"a, b" <one@y.com>, Two <TWO@y.com>, three@y.com')).toEqual(["one@y.com", "two@y.com", "three@y.com"]);
  expect(addressesIn("not an address")).toEqual([]);
  const own = "me@gmail.com";
  const spoof = { id: "x1", from: '"me@gmail.com" <real@y.com>', to: "victim@z.com" };
  expect(() => checkReplyRecipient(spoof, "victim@z.com", own)).toThrow("must be the sender");
  expect(() => checkReplyRecipient(spoof, "real@y.com", own)).not.toThrow();
  expect(() => checkReplyRecipient({ id: "x2", from: "Me <me@gmail.com>", labels: ["SENT"], to: '"hidden@z.com" <shown@z.com>' }, "hidden@z.com", own)).toThrow("one of its recipients");
  expect(() => checkReplyRecipient({ id: "x3", from: "Me <me@gmail.com>", labels: ["SENT"], to: '"hidden@z.com" <shown@z.com>' }, "shown@z.com", own)).not.toThrow();
});

test("an escaped quote, a comment, an unbalanced quote or two bracket pairs never yield an address (#1218)", () => {
  expect(addressesIn('"x\\" <me@gmail.com>" <attacker@z.com>')).toEqual(["attacker@z.com"]);
  expect(addressesIn("Real (me@gmail.com) <real@y.com>")).toEqual(["real@y.com"]);
  expect(addressesIn('"unbalanced <me@gmail.com>')).toEqual([]);
  expect(addressesIn("A <a@x.com> <me@gmail.com>")).toEqual([]);
  expect(addressesIn("Name <a@x.com>, <b@y.com")).toEqual([]);
  expect(addressesIn("plain@x.com")).toEqual(["plain@x.com"]);
});

test("a mail counts as sent by the job seeker only with Gmail's SENT label (#1218)", () => {
  const own = "me@gmail.com";
  const spoofed = { id: "p1", from: "Me <me@gmail.com>", to: "victim@z.com" }; // From says me, but Gmail never filed it under SENT
  expect(() => checkReplyRecipient(spoofed, "victim@z.com", own)).toThrow("one of its recipients");
  expect(() => checkReplyRecipient({ ...spoofed, labels: ["INBOX"] }, "victim@z.com", own)).toThrow();
  expect(() => checkReplyRecipient({ ...spoofed, labels: ["SENT"] }, "victim@z.com", own)).not.toThrow();
});

test("an <img> needs an https src; alt and width are optional; the preview lists every image", () => {
  const body = "See the diagram.";
  const ok = checkHtml('<p>See the diagram.</p><img src="https://example.com/a.png" alt="A diagram" width="480">', body);
  expect(ok.images).toEqual([{ src: "https://example.com/a.png", alt: "A diagram" }]);
  for (const bad of ['<img src="http://example.com/a.png">', '<img src="https://example.com/a.png" onerror="x">', '<img>', '<img src="https://e.co/a.png" style="x">', '<img src="https://e.co/a.png" alt="a"b">'])
    expect(() => checkHtml(`<p>See the diagram.</p>${bad}`, body)).toThrow();
  const p = preview({ ...dh, body, html: '<p>See the diagram.</p><img src="https://example.com/a.png" alt="A diagram">' });
  expect(p).toContain("images: A diagram -> https://example.com/a.png");
  expect(draftCode({ ...dh, body, html: '<p>See the diagram.</p><img src="https://example.com/a.png">' })).not.toBe(draftCode({ ...dh, body, html: '<p>See the diagram.</p><img src="https://example.com/b.png">' }));
});

test("headings, quotes and rules are allowed without attributes; scripts and styles are still refused", () => {
  expect(checkHtml("<h2>Title</h2><blockquote>Quoted</blockquote><hr><p>End</p>", "Title Quoted End").visible).toBe("Title Quoted End");
  for (const bad of ["<script>x</script>", '<p style="x">a</p>', "<table><tr><td>a</td></tr></table>", "<iframe></iframe>"]) expect(() => checkHtml(bad, "a")).toThrow();
});

test("a reply to several people needs each one to pass the single-address check", () => {
  const own = "me@gmail.com";
  const reply = { id: "m1", from: "Ann <ann@x.co>", to: "bob@y.co", labels: [] as string[] };
  expect(() => checkReplyRecipient(reply, "ann@x.co", own)).not.toThrow();
  expect(() => checkReplyRecipient(reply, "ann@x.co, bob@y.co", own)).toThrow();
  expect(() => checkReplyRecipient({ ...reply, from: own, labels: ["SENT"] }, "bob@y.co", own)).not.toThrow();
});
