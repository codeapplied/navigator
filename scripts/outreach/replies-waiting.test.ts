import { expect, test } from "bun:test";
import { addressOf, classify, isBounce, line, parseRows, peopleFrom, type Person } from "./replies-waiting";

const rows = [
  { id: 1, job_title: "Outreach: Saqib Jabbar, GTM career guidance", notes: "Email 132saqib@gmail.com (High). Cc joypal@alumni.iitm.ac.in" },
  { id: 2, job_title: "Outreach: Jakob René, GTM career guidance", notes: "Two addresses: jakob@jakobrene.com (site) and Jakobrene@Outlook.com (resume)" },
  { id: 3, job_title: "Outreach: candidate database", notes: "x@y.co" },
  { id: 4, job_title: "Applied: Someone", notes: "a@b.co" },
  { id: 5, job_title: "Outreach: No Address, GTM career guidance", notes: "no email here" },
];

test("peopleFrom keeps Outreach rows with a name and an address, lower-cases addresses, drops the own ones", () => {
  const people = peopleFrom(rows);
  expect(people.map((p) => p.name)).toEqual(["Saqib Jabbar", "Jakob René"]);
  expect(people[0].addresses).toEqual(["132saqib@gmail.com"]);
  expect(people[1].addresses).toEqual(["jakob@jakobrene.com", "jakobrene@outlook.com"]);
});

test("parseRows reads id | date | from | subject and skips other lines", () => {
  const text = "1a29737d35814c28 | 21 Dec 2026, 11:38 IST | Saqib Jabbar <132saqib@gmail.com> | Re: Hi | there\nnot a row\nzz | a | b | c";
  expect(parseRows(text)).toEqual([{ id: "1a29737d35814c28", date: "21 Dec 2026, 11:38 IST", from: "Saqib Jabbar <132saqib@gmail.com>", subject: "Re: Hi | there" }]);
});

test("addressOf takes the bracketed address, lower-cased; a display name never counts", () => {
  expect(addressOf('"x@evil.co" <Real@Y.co>')).toBe("real@y.co");
  expect(addressOf("plain@y.co")).toBe("plain@y.co");
  expect(isBounce({ id: "a", date: "", from: "Mail Delivery Subsystem <mailer-daemon@googlemail.com>", subject: "" })).toBe(true);
  expect(isBounce({ id: "a", date: "", from: "Ann <ann@x.co>", subject: "" })).toBe(false);
});

const people: Person[] = peopleFrom(rows);
const mail = (id: string, from: string, subject = "Re: x") => ({ id, date: "d", from, subject });

test("a mail from a person's address is a Reply; others are ignored", () => {
  const f = classify([mail("aaaaaaaaaa", "Saqib <132saqib@gmail.com>"), mail("bbbbbbbbbb", "Glassdoor <noreply@glassdoor.com>"), mail("cccccccccc", '"132saqib@gmail.com" <spoof@evil.co>')], people, new Set(), () => "");
  expect(f.map((x) => [x.kind, x.person.name, x.row.id])).toEqual([["Reply", "Saqib Jabbar", "aaaaaaaaaa"]]);
});

test("a bounce counts only when its body names a person's address", () => {
  const bounce = mail("dddddddddd", "Mail Delivery Subsystem <mailer-daemon@googlemail.com>", "Delivery Status Notification (Failure)");
  expect(classify([bounce], people, new Set(), () => "Your message wasn't delivered to JAKOB@jakobrene.com because").map((x) => [x.kind, x.person.name])).toEqual([["Bounce", "Jakob René"]]);
  expect(classify([bounce], people, new Set(), () => "wasn't delivered to someone@else.co")).toEqual([]);
});

test("a handled mail is not listed again", () => {
  expect(classify([mail("aaaaaaaaaa", "132saqib@gmail.com")], people, new Set(["aaaaaaaaaa"]), () => "")).toEqual([]);
});

test("line names the person, the mail and what to say", () => {
  const f = classify([mail("aaaaaaaaaa", "132saqib@gmail.com", "Re: Hi")], people, new Set(), () => "")[0];
  expect(line(f)).toBe(`Reply: Saqib Jabbar (#1) · d · mail aaaaaaaaaa · Re: Hi → ask "check Saqib Jabbar's reply"`);
});
