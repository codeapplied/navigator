import { test, expect } from "bun:test";
import { parseContact } from "./contacts";

const base = { id: 57, company: "Edgecom Energy", job_title: "Outreach: Gaurav Anand Rai, GTM career guidance", job_url: "https://www.linkedin.com/in/gauravanandrai/", company_url: null };

test("name, LinkedIn link, address and its grade come from the row; the job seeker's own addresses are skipped", () => {
  const c = parseContact({ ...base, notes: "Cc navaneeth.joypal.2024@alumni.iitm.ac.in. Email gaurav@gaurv.com (High: resume and gaurv.com) not sent yet." });
  expect(c).toMatchObject({ application_id: 57, name: "Gaurav Anand Rai", company: "Edgecom Energy", linkedin_url: base.job_url, email: "gaurav@gaurv.com", email_confidence: "High", title: null });
});

test("a stated Title is kept to its full stop; an address with no grade has a null grade", () => {
  const c = parseContact({ ...base, notes: "Title: Director of Growth Operations (resume, his site). Email a@b.com sent." });
  expect(c.title).toBe("Director of Growth Operations (resume, his site)");
  expect(c.email).toBe("a@b.com");
  expect(c.email_confidence).toBeNull();
});

test("a firm row is named by its company, takes its site, and has no LinkedIn", () => {
  const c = parseContact({ id: 36, company: "Quadrangle", job_title: "Outreach: candidate database", job_url: null, company_url: "https://www.quadrangle.in", notes: "reached by email to contactus@quadrangle.in" });
  expect(c).toMatchObject({ name: "Quadrangle", linkedin_url: null, site_url: "https://www.quadrangle.in", email: "contactus@quadrangle.in" });
});
