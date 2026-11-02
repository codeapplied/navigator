import { test, expect } from "bun:test";
import { createHash } from "node:crypto";
import { newPending } from "./gmail";
import { buildAuthUrl, collectAlias, REDIRECT, SCOPE, toAlias, type GraphMail } from "./outlook";

const mail = (over: Partial<GraphMail>): GraphMail => ({ receivedDateTime: "2026-11-02T12:00:00Z", subject: "s", from: { emailAddress: { name: "A", address: "a@x.com" } }, ...over });

test("the sign-in link asks for mail read-write and send, consumers only, PKCE, no secret", () => {
  const p = newPending();
  const u = new URL(buildAuthUrl("app-id", p));
  expect(u.origin + u.pathname).toBe("https://login.microsoftonline.com/consumers/oauth2/v2.0/authorize");
  expect(u.searchParams.get("scope")).toBe(SCOPE);
  expect(SCOPE).toContain("Mail.ReadWrite");
  expect(SCOPE).toContain("offline_access");
  expect(u.searchParams.get("redirect_uri")).toBe(REDIRECT);
  expect(u.searchParams.get("state")).toBe(p.state);
  expect(u.searchParams.get("code_challenge")).toBe(createHash("sha256").update(p.verifier).digest("base64url"));
  expect(u.searchParams.has("client_secret")).toBe(false);
});

test("toAlias keeps only mail to or cc'd to the alias, any letter case, newest first, at most n", () => {
  const mails = [
    mail({ subject: "one", toRecipients: [{ emailAddress: { address: "Joypal.Careers@outlook.in" } }] }),
    mail({ subject: "other alias", toRecipients: [{ emailAddress: { address: "studio.j@outlook.in" } }] }),
    mail({ subject: "two", ccRecipients: [{ emailAddress: { address: "joypal.careers@outlook.in" } }] }),
    mail({ subject: "three", toRecipients: [{ emailAddress: { address: "joypal.careers@outlook.in" } }] }),
    mail({ subject: "none" }),
  ];
  expect(toAlias(mails, "joypal.careers@outlook.in", 5).map((r) => r.subject)).toEqual(["one", "two", "three"]);
  expect(toAlias(mails, "joypal.careers@outlook.in", 2).map((r) => r.subject)).toEqual(["one", "two"]);
});

test("toAlias builds the sender as 'Name <address>' and survives missing fields", () => {
  const rows = toAlias([mail({ toRecipients: [{ emailAddress: { address: "joypal.careers@outlook.in" } }] }), { toRecipients: [{ emailAddress: { address: "joypal.careers@outlook.in" } }] }], "joypal.careers@outlook.in", 5);
  expect(rows[0].from).toBe("A <a@x.com>");
  expect(rows[1]).toEqual({ date: "", from: "", subject: "" });
});

const toJob = (subject: string): GraphMail => mail({ subject, toRecipients: [{ emailAddress: { address: "joypal.careers@outlook.in" } }] });
const other = (subject: string): GraphMail => mail({ subject, toRecipients: [{ emailAddress: { address: "studio.j@outlook.in" } }] });
const pagesOf = (pages: GraphMail[][]) => async (next?: string) => {
  const i = next ? Number(next) : 0;
  return { value: pages[i], next: i + 1 < pages.length ? String(i + 1) : undefined };
};

test("collectAlias reads further pages until it has n alias mails", async () => {
  const r = await collectAlias(pagesOf([[other("a"), toJob("one")], [other("b"), toJob("two")], [toJob("three")]]), "joypal.careers@outlook.in", 2);
  expect(r.rows.map((x) => x.subject)).toEqual(["one", "two"]);
  expect(r.note).toBeUndefined();
});

test("collectAlias says so when the page limit, not the mailbox, ended the search short", async () => {
  const r = await collectAlias(pagesOf([[other("a")], [other("b")], [toJob("late")]]), "joypal.careers@outlook.in", 3, 2);
  expect(r.rows).toEqual([]);
  expect(r.note).toContain("searched only the newest 2");
});

test("collectAlias stays silent when the whole mailbox holds fewer than n", async () => {
  const r = await collectAlias(pagesOf([[toJob("only")]]), "joypal.careers@outlook.in", 5);
  expect(r.rows.length).toBe(1);
  expect(r.note).toBeUndefined();
});

// --- #740: label, archive, unarchive ---
import { addCategory, FOLDER, isToAlias } from "./outlook";

test("isToAlias checks To and Cc in any letter case", () => {
  expect(isToAlias(toJob("x"), "Joypal.Careers@outlook.in")).toBe(true);
  expect(isToAlias(other("x"), "joypal.careers@outlook.in")).toBe(false);
  expect(isToAlias(mail({}), "joypal.careers@outlook.in")).toBe(false);
});

test("addCategory adds to the mail's categories and never replaces them", () => {
  expect(addCategory(["Red"], "Recruiters")).toEqual(["Red", "Recruiters"]);
  expect(addCategory(undefined, "Recruiters")).toEqual(["Recruiters"]);
  expect(addCategory(["recruiters"], "Recruiters")).toEqual(["recruiters"]);
});

test("archive and unarchive move between the Archive and Inbox well-known folders", () => {
  expect(FOLDER).toEqual({ archive: "archive", unarchive: "inbox" });
});

test("toAlias carries each mail's id so list can print it", () => {
  const rows = toAlias([{ ...toJob("one"), id: "AAMk1" }], "joypal.careers@outlook.in", 5);
  expect(rows[0].id).toBe("AAMk1");
});

import { writeCommand, type Io } from "./outlook";

const fake = (m: GraphMail) => {
  const calls: [string, string, unknown][] = [];
  const io: Io = { alias: "joypal.careers@outlook.in", get: async () => m, write: async (p, method, body) => (calls.push([p, method, body]), { id: "same" }) };
  return { io, calls };
};

test("label, archive and unarchive refuse a mail not sent to the job alias and write nothing", async () => {
  for (const cmd of ["label", "archive", "unarchive"] as const) {
    const { io, calls } = fake(other("x"));
    await expect(writeCommand(cmd, "abc", "Tag", io)).rejects.toThrow("not sent to the job alias");
    expect(calls).toEqual([]);
  }
});

test("label on a job mail patches the categories, keeping the old ones", async () => {
  const { io, calls } = fake({ ...toJob("x"), categories: ["Red"] });
  await writeCommand("label", "abc", "Tag", io);
  expect(calls).toEqual([["/messages/abc", "PATCH", { categories: ["Red", "Tag"] }]]);
});

test("archive and unarchive move a job mail to Archive and to Inbox, and report a changed id", async () => {
  const a = fake(toJob("x"));
  expect(await writeCommand("archive", "abc", undefined, a.io)).toContain("(new id same)");
  expect(a.calls).toEqual([["/messages/abc/move", "POST", { destinationId: "archive" }]]);
  const u = fake(toJob("x"));
  await writeCommand("unarchive", "abc", undefined, u.io);
  expect(u.calls[0][2]).toEqual({ destinationId: "inbox" });
});

test("a bad id or a missing label name is refused before any call", async () => {
  const { io, calls } = fake(toJob("x"));
  await expect(writeCommand("archive", "a/b", undefined, io)).rejects.toThrow("mail id");
  await expect(writeCommand("label", "abc", undefined, io)).rejects.toThrow("usage");
  expect(calls).toEqual([]);
});
