import { test, expect } from "bun:test";
import { ownText } from "./profile-own-text";

const snap = `
  - heading "0 notifications" [level=2] [ref=f1e3]
  - heading "Prasad Vite" [level=2] [ref=f1e193]
  - paragraph [ref=f1e197]: Marketing Automation | GTM Engineer | Clay | AI Agents and more words to pass the cut
  - heading "Activity" [level=2] [ref=f1e271]
  - button "Open control menu for post by Prasad Vite" [ref=f1e300] [cursor=pointer]
  - text: This is one of Prasad's own posts, long enough to be kept as a line of his own.
  - text: reposted this
  - button "Open control menu for post by Eli F." [ref=f1e400] [cursor=pointer]
  - text: A repost of Eli's post that Prasad did not write himself, long enough to count as a line.
  - heading "Tata Teleservices" [level=2] [ref=f2e27]
  - paragraph [ref=f2e29]: You've got the skills, Tata Teleservices has the opportunities for you today
  - heading "Explore Premium profiles" [level=2] [ref=f1e544]
  - paragraph [ref=f1e564]: Working at the intersection of product, ops, and teams with AI | Helping SaaS teams run better, not just faster
`;

test("the profile line and the person's own post are kept", () => {
  const r = ownText(snap);
  expect(r.name).toBe("Prasad Vite");
  expect(r.own.map((o) => o.kind)).toEqual(["profile", "post"]);
  expect(r.own[1].text).toContain("own posts");
});

test("a suggested-profile card's headline is never the person's own (the 2026-12-21 slip)", () => {
  const r = ownText(snap);
  expect(JSON.stringify(r.own)).not.toContain("run better, not just faster");
});

test("a repost and an ad frame are dropped with their reason", () => {
  const r = ownText(snap);
  expect(r.dropped.some((d) => d.why.includes("Eli F."))).toBe(true);
  expect(r.dropped.some((d) => d.why.includes("other frame"))).toBe(true);
  expect(JSON.stringify(r.own)).not.toContain("Eli's post");
});

test("a page that is not a profile stops loudly", () => {
  expect(() => ownText(`- heading "0 notifications" [level=2] [ref=f1e3]`)).toThrow("not a LinkedIn profile");
});
