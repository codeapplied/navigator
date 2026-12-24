// One person from an outreach `applications` row (#1259): the fields the `contacts` table holds,
// read from the row's job_title, company, URLs and notes. A rule, not a guess: a field the
// notes don't state stays null, and the migration counts the nulls.
//
// name: job_title "Outreach: <name>, GTM career guidance"; a firm row ("Outreach: <what>") is named by its company.
// title: "Title: X." or "Title on LinkedIn: X." in the notes, up to the next full stop or semicolon.
// email: the first address in the notes that is not the job seeker's own (joypal, alumni.iitm, iimu),
//   with the grade from the "(High|Medium|Low" that follows it; no grade stated: null.
// linkedin_url: job_url when it is a linkedin.com link; site_url: company_url, else a non-LinkedIn job_url.

export interface ContactRow { id: number; company: string; job_title: string; job_url: string | null; company_url: string | null; notes: string | null }
export interface Contact {
  application_id: number;
  name: string;
  title: string | null;
  company: string;
  linkedin_url: string | null;
  site_url: string | null;
  email: string | null;
  email_confidence: "High" | "Medium" | "Low" | null;
}

const OWN = /joypal|alumni\.iitm|iimu\.ac\.in/i;

export function parseContact(r: ContactRow): Contact {
  const notes = r.notes ?? "";
  const named = r.job_title.match(/^Outreach:\s*(.+?),\s*GTM career guidance/);
  const name = named ? named[1].trim() : r.company; // a firm row ("Outreach: candidate database") is named by its company
  const t = notes.match(/\bTitle(?: on LinkedIn)?:\s*([^.;]+?)(?:\.\s|\.$|;|$)/);
  let email: string | null = null;
  let email_confidence: Contact["email_confidence"] = null;
  for (const m of notes.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)) {
    if (OWN.test(m[0])) continue;
    email = m[0].replace(/\.$/, "");
    const g = notes.slice(m.index! + m[0].length, m.index! + m[0].length + 12).match(/^\s*\((High|Medium|Low)/);
    email_confidence = g ? (g[1] as "High" | "Medium" | "Low") : null;
    break;
  }
  const linked = r.job_url && /linkedin\.com/i.test(r.job_url) ? r.job_url : null;
  const site = r.company_url ?? (r.job_url && !linked ? r.job_url : null);
  return { application_id: r.id, name, title: t ? t[1].trim() : null, company: r.company, linkedin_url: linked, site_url: site, email, email_confidence };
}
