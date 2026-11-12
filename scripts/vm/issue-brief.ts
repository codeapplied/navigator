// One read of everything a start check searches (#383, feeding #855's answer check): the issue's
// title, state and labels; its body, or an older issue's newest "Rewrite of the issue above" comment;
// every comment, newest last; the Decisions in force and the Handover pulled out on their own; open
// blockers; the claim (an open PR on it, claims.ts, #938); board status, Track, Size and Priority; milestone; the parent's number, its Decisions in
// force and this issue's place in the parent's sub-issue order (#914).
//
// Run: bun scripts/vm/issue-brief.ts <issue>
// Reads only: every GitHub read goes through gh-app (#483), the board through gh-project (Track, Size, Priority: #940).
// Tests: bun test scripts/vm/issue-brief.test.ts

import { claims, line, type Claim } from "./claims.ts";

export interface Comment { author: string; at: string; body: string }

// A bold label at the start of a line ends the section before it: **Why**, **Decisions**, **Handover**...
const LABEL = /^\*\*[^*\n]+\*\*/;

export function section(body: string, label: string): string {
  const lines = body.replace(/\r/g, "").split("\n");
  const start = lines.findIndex((l) => l.startsWith(`**${label}**`));
  if (start < 0) return "";
  const out: string[] = [];
  for (const l of lines.slice(start + 1)) {
    if (LABEL.test(l)) break;
    out.push(l);
  }
  return out.join("\n").trim();
}

// The rows of a body's Decisions table whose Status is "in force": `| D1 | text | in force | who |`.
// An older table (before #855) has no Status column, such as #830's `| # | Decision | Who, when |`: its rows all count.
export function decisionsInForce(body: string): string[] {
  const rows = section(body, "Decisions").split("\n").filter((l) => l.startsWith("|"))
    .map((l) => l.replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
  const status = rows[0]?.findIndex((c) => c.toLowerCase() === "status") ?? -1;
  return rows
    .filter((cells) => /^D?\d+$/.test(cells[0]))
    .filter((cells) => status < 0 || cells[status]?.toLowerCase() === "in force")
    .map((cells) => cells.join(" | "));
}

// An older issue's meaning is its newest "Rewrite of the issue above" comment, until a later
// "body updated (start check agreed ...)" comment says the body itself was rewritten.
export function meaning(body: string, comments: Comment[]): { text: string; from: string } {
  const rewrite = comments.map((c, i) => ({ c, i })).filter((x) => x.c.body.includes("Rewrite of the issue above")).pop();
  if (rewrite && !comments.slice(rewrite.i + 1).some((c) => c.body.startsWith("body updated (start check agreed"))) {
    return { text: rewrite.c.body, from: "newest 'Rewrite of the issue above' comment" };
  }
  return { text: body, from: "body" };
}

export interface Brief {
  number: number;
  title: string;
  state: string;
  labels: string[];
  milestone: string | null;
  meaning: { text: string; from: string };
  decisions: string[];
  handover: string;
  comments: Comment[];
  blockers: { number: number; open: boolean }[];
  claims: Claim[];
  board: { status: string; track: string; size: string; priority: string };
  parent: null | { number: number; title: string; decisions: string[]; order: { number: number; state: string }[] };
}

export function render(b: Brief): string {
  const L: string[] = [];
  L.push(`# #${b.number} ${b.title}`);
  L.push(`state: ${b.state} · labels: ${b.labels.join(", ") || "none"} · milestone: ${b.milestone ?? "none"}`);
  const open = b.blockers.filter((x) => x.open).map((x) => `#${x.number}`);
  L.push(`blockers: ${b.blockers.length ? `${b.blockers.length} (open: ${open.join(" ") || "none"})` : "none"}`);
  L.push(`claim: ${b.claims.length ? b.claims.map(line).join("; ") : "none"}`);
  L.push(`board: status ${b.board.status || "not on board"} · Track ${b.board.track || "-"} · Size ${b.board.size || "-"} · Priority ${b.board.priority || "-"}`);
  if (b.parent) {
    const i = b.parent.order.findIndex((x) => x.number === b.number);
    const place = i < 0 ? "not in its sub-issue list" : `place ${i + 1} of ${b.parent.order.length} in its sub-issue order: ${b.parent.order.map((x) => `#${x.number}${x.state === "open" ? "" : "✓"}`).join(" ")}`;
    L.push(`parent: #${b.parent.number} ${b.parent.title} · ${place}`);
  } else L.push("parent: none");
  L.push("", `## Decisions in force (own, by ID)`, ...(b.decisions.length ? b.decisions : ["none"]));
  if (b.parent) L.push("", `## Decisions in force (parent #${b.parent.number})`, ...(b.parent.decisions.length ? b.parent.decisions : ["none"]));
  L.push("", "## Handover", b.handover || "none");
  L.push("", `## Meaning (${b.meaning.from})`, b.meaning.text.trim());
  L.push("", `## Comments (${b.comments.length}, newest last)`);
  for (const c of b.comments) L.push(`--- ${c.author} ${c.at}`, c.body.trim());
  return L.join("\n");
}

function gh(...args: string[]): string {
  const p = Bun.spawnSync(["gh-app", "gh", ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-app gh ${args.join(" ")}: ${p.stderr.toString().trim()}`);
  return p.stdout.toString();
}

function proj(...args: string[]): string {
  const p = Bun.spawnSync(["gh-project", ...args], { stdout: "pipe", stderr: "pipe" });
  if (p.exitCode !== 0) throw new Error(`gh-project ${args.join(" ")}: ${p.stderr.toString().trim()}`);
  return p.stdout.toString();
}

const API = "repos/codeapplied/navigator/issues";

// One page of up to 100 (--paginate on a list glues arrays together); a full page is said out loud.
function list(path: string): any[] {
  const rows = JSON.parse(gh("api", `${path}?per_page=100`));
  if (!Array.isArray(rows)) throw new Error(`${path}: expected a list`);
  if (rows.length === 100) console.error(`note: ${path} returned 100 rows; later ones are not shown`);
  return rows;
}

export function fetchBrief(n: number): Brief {
  const issue = JSON.parse(gh("api", `${API}/${n}`));
  const comments: Comment[] = list(`${API}/${n}/comments`).map((c) => ({ author: c.user?.login ?? "?", at: c.created_at, body: c.body ?? "" }));
  const blockers = list(`${API}/${n}/dependencies/blocked_by`).map((b) => ({ number: b.number, open: b.state === "open" }));
  const body: string = issue.body ?? "";

  const status = proj("items").split("\n").map((l) => l.split("\t")).find((f) => f[0] === `#${n}`)?.[1] ?? "";
  const [, track = "", size = "", priority = ""] = proj("fields", String(n)).trim().split("\t");

  let parent: Brief["parent"] = null;
  const pr = Bun.spawnSync(["gh-app", "gh", "api", `${API}/${n}/parent`], { stdout: "pipe", stderr: "pipe" });
  if (pr.exitCode === 0) {
    const p = JSON.parse(pr.stdout.toString());
    parent = {
      number: p.number,
      title: p.title,
      decisions: decisionsInForce(p.body ?? ""),
      order: list(`${API}/${p.number}/sub_issues`).map((s) => ({ number: s.number, state: s.state })),
    };
  } else if (!/404|Not Found/.test(pr.stderr.toString())) {
    throw new Error(`gh-app gh api ${API}/${n}/parent: ${pr.stderr.toString().trim()}`);
  }

  return {
    number: n,
    title: issue.title,
    state: String(issue.state).toUpperCase(),
    labels: (issue.labels ?? []).map((l: any) => l.name),
    milestone: issue.milestone?.title ?? null,
    meaning: meaning(body, comments),
    decisions: decisionsInForce(body),
    handover: section(body, "Handover"),
    comments,
    blockers,
    claims: claims().filter((c) => c.issue === n),
    board: { status, track, size, priority },
    parent,
  };
}

if (import.meta.main) {
  const n = Number(process.argv[2]);
  if (!Number.isInteger(n) || n < 1) {
    console.error("usage: bun scripts/vm/issue-brief.ts <issue>");
    process.exit(2);
  }
  try {
    console.log(render(fetchBrief(n)));
  } catch (e) {
    console.error(`issue-brief: ${(e as Error).message.split("\n")[0]}`);
    process.exit(1);
  }
}
