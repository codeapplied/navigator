// Open-box scan (#838): issues closed in a window whose body still has a `- [ ]` box that is neither
// ticked nor struck through, with no comment within 7 days of the close. Those closes left no record of
// what happened to the box (#830 change 4 found #245 this way). Lists only; refuses nothing.
//
// Run: bun scripts/open-boxes.ts [--since YYYY-MM-DD] [--until YYYY-MM-DD]   (default: the last 14 days)
// GitHub goes through gh-app (OPEN_BOXES_GH overrides it).

export interface ClosedIssue {
  number: number;
  title: string;
  body: string;
  closedAt: string;
  comments: { createdAt: string; body?: string }[];
}

const DAY = 86_400_000;
// A comment this close to the close (either side) is taken as the reason for any open box. The issue said 24 h,
// but the replay on 24 Oct-7 Nov showed reasons posted 1.4-4 days before the close (#236, #418, #434): 7 days.
const WINDOW = 7 * DAY;

// The change map is posted at every close (docs/agents/issue-rules.md, Closing an issue), so it says nothing about an open box (#847 review).
export const isChangeMap = (c: { body?: string }) => /^\s*## Change map/.test(c.body ?? "");

// Remove fenced blocks and inline code, so a `- [ ]` shown as an example is not counted.
export function stripCode(body: string): string {
  return body.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[^\n]*$/gm, "").replace(/`[^`\n]*`/g, "");
}

// Boxes left empty and not struck through: `- [ ] text`, but not `- [ ] ~~text~~` and not `- [x]`.
export function openBoxes(body: string): string[] {
  const out: string[] = [];
  // GitHub keeps the CRLF a web edit writes, and renders `+` and `1.` lists as task lists too: a box the parser
  // misses is a box the gate lets through (security review of #1326).
  for (const line of stripCode(body.replace(/\r\n?/g, "\n")).split("\n")) {
    const m = line.match(/^\s*(?:>\s*)*(?:[-*+]|\d+[.)])\s+\[ \]\s+(.*)$/);
    if (m && !/^~~.*~~/.test(m[1]!.trim())) out.push(m[1]!.trim());
  }
  return out;
}

export interface Hit { number: number; title: string; closedAt: string; boxes: string[] }

export function scan(issues: ClosedIssue[]): Hit[] {
  const hits: Hit[] = [];
  for (const i of issues) {
    const boxes = openBoxes(i.body ?? "");
    if (!boxes.length) continue;
    const closed = Date.parse(i.closedAt);
    const recorded = i.comments.some((c) => !isChangeMap(c) && Math.abs(Date.parse(c.createdAt) - closed) <= WINDOW);
    if (!recorded) hits.push({ number: i.number, title: i.title, closedAt: i.closedAt, boxes });
  }
  return hits.sort((a, b) => a.number - b.number);
}

export function line(h: Hit): string {
  return `Open boxes: #${h.number} ${h.title}: ${h.boxes.length} unticked, no comment within 7 days of the close → read it; reopen, or comment where each box went`;
}

const arg = (name: string) => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};

// `--issue <n>` (#1326 D32): the gate `ship land` runs. Prints each unticked box of one issue's body and exits 1;
// exit 0 and no output when every box is ticked or struck through. A read error exits 2, never 0.
if (import.meta.main && arg("--issue")) {
  const gh = (process.env.OPEN_BOXES_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const r = Bun.spawnSync([...gh, "issue", "view", String(arg("--issue")), "--json", "body", "--jq", ".body"], { stdout: "pipe", stderr: "pipe" });
  if (r.exitCode !== 0) {
    console.error(`open-boxes: gh failed: ${r.stderr.toString().trim()}`);
    process.exit(2);
  }
  const boxes = openBoxes(r.stdout.toString());
  for (const b of boxes) console.log(`- [ ] ${b}`);
  process.exit(boxes.length ? 1 : 0);
}

if (import.meta.main) {
  const until = arg("--until") ?? new Date().toISOString().slice(0, 10);
  const since = arg("--since") ?? new Date(Date.parse(until) - 14 * DAY).toISOString().slice(0, 10);
  const gh = (process.env.OPEN_BOXES_GH ?? "/home/joy/.local/bin/gh-app gh").split(" ");
  const r = Bun.spawnSync(
    [...gh, "issue", "list", "--state", "closed", "--search", `closed:${since}..${until}`, "--limit", "500",
      "--json", "number,title,body,closedAt,comments"],
    { stdout: "pipe", stderr: "pipe" },
  );
  if (r.exitCode !== 0) {
    console.error(`open-boxes: gh failed: ${r.stderr.toString().trim()}`);
    process.exit(1);
  }
  for (const h of scan(JSON.parse(r.stdout.toString()))) console.log(line(h));
}
