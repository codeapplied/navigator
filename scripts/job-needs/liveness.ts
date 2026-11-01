// Still-open check on a Job posting, before its Fit check (#688).
// Feed first (Greenhouse, Lever, Ashby, Workday), else the page text read in the
// laptop Chrome, against a closed-phrase list. Idea and phrase list adapted from
// career-ops `check-liveness.mjs` (MIT, https://github.com/santifer/career-ops).
//
// Run:
//   bun scripts/job-needs/liveness.ts <url>                 feed check; "unknown" when the site has no feed
//   bun scripts/job-needs/liveness.ts <url> --page < t.txt  page text (read in the browser) on stdin
// Prints one JSON line: {"status": "open" | "closed" | "unknown", "via": "feed" | "page" | "none", "evidence": "..."}
// "unknown" means carry on to the Fit check with a "couldn't confirm open" line.

export type Liveness = { status: "open" | "closed" | "unknown"; via: "feed" | "page" | "none"; evidence: string };
export type Fetcher = (url: string) => Promise<{ status: number; json: () => Promise<unknown> }>;

export const CLOSED_PHRASES = [
  "no longer accepting applications",
  "no longer available",
  "no longer open",
  "this job is no longer",
  "this position has been filled",
  "position has been filled",
  "job has been filled",
  "this job has expired",
  "job posting has expired",
  "posting has expired",
  "this position is closed",
  "this job is closed",
  "applications are closed",
  "not currently accepting applications",
  "we are no longer hiring",
  "the job you are looking for is no longer",
  "sorry, this job",
  "job not found",
  "page not found",
];

const APPLY_CUES = ["apply now", "apply for this job", "apply for this position", "submit application", "easy apply", "apply on"];

/** The feed URL that answers "is this posting live?", or null when the site has none. */
export function feedFor(raw: string): { kind: string; url: string; id?: string } | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  const parts = u.pathname.split("/").filter(Boolean);
  const host = u.hostname;
  if (host.endsWith("greenhouse.io")) {
    const jobs = parts.indexOf("jobs");
    const id = u.searchParams.get("gh_jid") ?? (jobs >= 0 ? parts[jobs + 1] : undefined);
    const board = jobs > 0 ? parts[jobs - 1] : u.searchParams.get("for");
    if (board && id) return { kind: "greenhouse", url: `https://boards-api.greenhouse.io/v1/boards/${board}/jobs/${id}` };
  }
  if (host === "jobs.lever.co" && parts.length >= 2) {
    return { kind: "lever", url: `https://api.lever.co/v0/postings/${parts[0]}/${parts[1]}` };
  }
  if (host === "jobs.ashbyhq.com" && parts.length >= 2) {
    return { kind: "ashby", url: `https://api.ashbyhq.com/posting-api/job-board/${parts[0]}`, id: parts[1] };
  }
  if (host.endsWith(".myworkdayjobs.com")) {
    const tenant = host.split(".")[0];
    const rest = parts[0] && /^[a-z]{2}-[A-Z]{2}$/.test(parts[0]) ? parts.slice(1) : parts;
    const jobAt = rest.indexOf("job");
    if (jobAt >= 1) {
      return { kind: "workday", url: `https://${host}/wday/cxs/${tenant}/${rest[jobAt - 1]}/${rest.slice(jobAt).join("/")}` };
    }
  }
  return null;
}

/** Feed check. A 404 is closed, a 200 is open (Ashby: the id is in the board's list); anything else is unknown. */
export async function checkFeed(raw: string, fetcher: Fetcher): Promise<Liveness> {
  const feed = feedFor(raw);
  if (!feed) return { status: "unknown", via: "none", evidence: "no feed for this site" };
  let res: Awaited<ReturnType<Fetcher>>;
  try {
    res = await fetcher(feed.url);
  } catch (e) {
    return { status: "unknown", via: "feed", evidence: `${feed.kind} feed unreachable: ${(e as Error).message}` };
  }
  if (feed.kind === "ashby") {
    if (res.status !== 200) return { status: "unknown", via: "feed", evidence: `ashby feed answered ${res.status}` };
    const body = (await res.json()) as { jobs?: { id?: string }[] };
    const live = (body.jobs ?? []).some((j) => j.id === feed.id);
    return live
      ? { status: "open", via: "feed", evidence: `ashby board lists ${feed.id}` }
      : { status: "closed", via: "feed", evidence: `ashby board no longer lists ${feed.id}` };
  }
  if (res.status === 200) return { status: "open", via: "feed", evidence: `${feed.kind} feed answered 200` };
  if (res.status === 404) return { status: "closed", via: "feed", evidence: `${feed.kind} feed answered 404` };
  return { status: "unknown", via: "feed", evidence: `${feed.kind} feed answered ${res.status}` };
}

/** Page-text check: a closed phrase wins; an apply cue alone is open; neither is unknown. */
export function checkPageText(text: string): Liveness {
  const t = text.toLowerCase().replace(/\s+/g, " ");
  const phrase = CLOSED_PHRASES.find((p) => t.includes(p));
  if (phrase) return { status: "closed", via: "page", evidence: `page says "${phrase}"` };
  const cue = APPLY_CUES.find((c) => t.includes(c));
  if (cue) return { status: "open", via: "page", evidence: `page shows "${cue}"` };
  return { status: "unknown", via: "page", evidence: "no closed phrase and no apply button text" };
}

if (import.meta.main) {
  const [url, flag] = process.argv.slice(2);
  if (!url) {
    console.error("usage: liveness.ts <url> [--page < text]");
    process.exit(2);
  }
  const result =
    flag === "--page"
      ? checkPageText(await Bun.stdin.text())
      : await checkFeed(url, (u) => fetch(u, { signal: AbortSignal.timeout(10_000) }));
  console.log(JSON.stringify(result));
}
