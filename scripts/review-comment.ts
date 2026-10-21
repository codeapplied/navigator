// The PR review comment (#535): built from the yaarjoy-navi-pr-review report, checked before posting,
// and the decision stamp once the job seeker has answered. Layout by the Formatting code
// (docs/agents/issue-tracker.md); each review with findings is a choice (way A, one fix/keep pair of
// boxes per finding), so a tick on GitHub answers it like any other choice. Why each part is there:
// docs/research/pr-review-reporting.md.
//
// Run: bun scripts/review-comment.ts build <pr> --what "<what the PR does>" --checked "<what was checked>" < report.md
//      bun scripts/review-comment.ts check < comment.md            (exit 1 and the missing parts)
//      bun scripts/review-comment.ts stamp <pr> "<n> fix <commit>" "<n> keep <reason>" ...
// Post with: /home/joy/.local/bin/gh-app review gh pr comment <pr> --body "$(bun scripts/review-comment.ts build ...)"

export interface Finding {
  n: number;
  mark: "🔴" | "🟡" | "🟣";
  title: string;
  blocks: boolean;
  plain: string;
  why: string;
  where: string;
  checkedBy: string;
  diff: string;
  options: string;
  newTo: string;
}

const MARKS = { "🔴": "fix before merge", "🟡": "minor, worth fixing", "🟣": "there before this PR" } as const;
const FIELDS = ["Mark", "Blocks merge", "Plain words", "Why it matters", "Where", "Checked by", "Options", "New to this?"];

// Reads the reviewer's report: "### <n>. <mark> <title>" then "- <Field>: <value>" lines and a diff block.
export function parseReport(report: string): Finding[] {
  if (/^\s*review: no findings\s*$/m.test(report) && !/^###\s/m.test(report)) return [];
  const parts = report.split(/^###\s+/m).slice(1);
  return parts.map((part) => {
    const head = part.split("\n")[0].match(/^(\d+)\.\s*(🔴|🟡|🟣)\s*(.+)$/u);
    if (!head) throw new Error(`a finding's heading must read '### <n>. <🔴|🟡|🟣> <title>': ${part.split("\n")[0]}`);
    const field = (name: string) => {
      const m = part.match(new RegExp(`^- ${name.replace(/[?]/g, "\\?")}:[ \\t]*(.*)$`, "m"));
      if (!m || !m[1].trim() && name !== "Before → after") throw new Error(`finding ${head[1]} has no '${name}'`);
      return m[1].trim();
    };
    for (const f of FIELDS) field(f);
    const diff = part.match(/```diff\n([\s\S]*?)\n\s*```/);
    if (!diff) throw new Error(`finding ${head[1]} has no before → after diff block`);
    return {
      n: Number(head[1]),
      mark: head[2] as Finding["mark"],
      title: head[3].trim(),
      blocks: /^yes/i.test(field("Blocks merge")),
      plain: field("Plain words"),
      why: field("Why it matters"),
      where: field("Where"),
      checkedBy: field("Checked by"),
      diff: diff[1].split("\n").map((l) => l.replace(/^\s{2}/, "")).join("\n"),
      options: field("Options"),
      newTo: field("New to this?"),
    };
  });
}

// A solid line-drawn box (results), at most 40 characters wide so a phone shows it unwrapped.
export function box(lines: string[], kind: "solid" | "double"): string {
  const w = Math.min(36, Math.max(...lines.map((l) => l.length)));
  const [tl, tr, bl, br, h, v] = kind === "solid" ? ["┌", "┐", "└", "┘", "─", "│"] : ["╔", "╗", "╚", "╝", "═", "║"];
  const fit = (l: string) => (l.length > w ? l.slice(0, w - 1) + "…" : l.padEnd(w));
  return ["```", tl + h.repeat(w + 2) + tr, ...lines.map((l) => `${v} ${fit(l)} ${v}`), bl + h.repeat(w + 2) + br, "```"].join("\n");
}

const count = (fs: Finding[], m: Finding["mark"]) => fs.filter((f) => f.mark === m).length;

export function build(pr: number, what: string, checked: string, findings: Finding[], date: string): string {
  const head = `**Review of PR #${pr}** by codeapplied-reviewer · ${date} IST\n**What this PR does:** ${what}\n**Checked:** ${checked}`;
  if (!findings.length) {
    return [
      "> [!NOTE]",
      "> 🟦 **review: no findings**: nothing to decide; it merges once the tests pass.",
      "",
      head,
      "",
      box([`PR #${pr} review`, "Findings: 0", "Needs you: no"], "solid"),
    ].join("\n");
  }
  const blocking = findings.filter((f) => f.blocks).length;
  const out = [
    `<!-- choice id=review-${pr} way=A rule=count:${findings.length} -->`,
    `## 🟪 Your decision needed: ${findings.length} finding${findings.length > 1 ? "s" : ""}`,
    "",
    head,
    "",
    box([
      `PR #${pr} review`,
      `Findings: ${findings.length}`,
      `  fix before merge: ${count(findings, "🔴")}`,
      `  minor: ${count(findings, "🟡")}`,
      `  there before: ${count(findings, "🟣")}`,
      `Blocks merge: ${blocking ? "yes" : "no"}`,
    ], "solid"),
    "",
    "```mermaid",
    "flowchart LR",
    `  A["📝 PR #${pr}"] --> B["🔍 Reviewed"] --> C["⚠️ ${findings.length} finding${findings.length > 1 ? "s" : ""}"] --> D["🧑 Your decision"] --> E["🔧 Fix or keep"] --> F["✅ Merge"]`,
    "  classDef done fill:#d1fae5,stroke:#059669,color:#064e3b",
    "  classDef now fill:#ede9fe,stroke:#7c3aed,color:#4c1d95,stroke-width:3px",
    "  classDef later fill:#f3f4f6,stroke:#9ca3af,color:#6b7280",
    "  class A,B,C done",
    "  class D now",
    "  class E,F later",
    "```",
    "",
    "| # | | Problem in plain words | Blocks merge? | Needs you? |",
    "|---|---|---|---|---|",
    ...findings.map((f) => `| ${f.n} | ${f.mark} | ${f.title} | ${f.blocks ? "**Yes**" : "No"} | **Yes** |`),
    "",
  ];
  for (const f of findings) {
    out.push(
      `### ${f.n}. ${f.mark} ${f.title}`,
      `${f.mark} ${MARKS[f.mark]} · ${f.blocks ? "blocks the merge" : "does not block the merge"}`,
      "",
      `**Plain words:** ${f.plain}`,
      "",
      `**Why it matters:** ${f.why}`,
      "",
      `**Where:** \`${f.where}\` · **Checked by:** ${f.checkedBy}`,
      "",
      "**The fix would change:**",
      "```diff",
      f.diff,
      "```",
      "",
      `**Options:** ${f.options}`,
      "",
      `<details><summary>New to this?</summary>\n\n${f.newTo}\n</details>`,
      "",
    );
  }
  out.push(
    "> [!IMPORTANT]",
    "> @codeapplied tick one box per finding here, or answer in chat: `fix 1` · `keep 1 because …`. A keep needs your reason in a reply.",
    ">",
    ...findings.flatMap((f) => [`> - [ ] ${f.n} · fix 🟩`, `> - [ ] ${f.n} · keep (reply with your reason)`]),
  );
  return out.join("\n");
}

// The parts every review comment must hold; returns what is missing.
export function check(comment: string): string[] {
  const missing: string[] = [];
  if (!comment.includes("**Review of PR #")) missing.push("the 'Review of PR #<n>' line");
  if (!comment.includes("**What this PR does:**")) missing.push("'What this PR does'");
  if (!comment.includes("**Checked:**")) missing.push("'Checked'");
  if (!/```\n┌/.test(comment)) missing.push("the solid results box");
  if (comment.includes("review: no findings")) {
    if (/- \[[ xX]\]/.test(comment)) missing.push("no tick boxes on a review with no findings");
    return missing;
  }
  const marker = comment.match(/<!-- choice id=review-\d+ way=A rule=count:(\d+) -->/);
  if (!marker) missing.push("the choice marker on the first line");
  const findings = [...comment.matchAll(/^### (\d+)\. (🔴|🟡|🟣) /gmu)].length;
  if (!findings) missing.push("at least one '### <n>. <mark>' finding");
  if (marker && Number(marker[1]) !== findings) missing.push(`the marker's count:${marker[1]} to match ${findings} findings`);
  if (!/^## 🟪 Your decision needed/m.test(comment)) missing.push("the 🟪 'Your decision needed' banner");
  if (!comment.includes("```mermaid")) missing.push("the Mermaid path");
  const rows = comment.split("\n").filter((l) => /^\| \d+ \| (🔴|🟡|🟣) \|/u.test(l)).length;
  if (rows !== findings) missing.push(`a table row per finding (${rows} rows, ${findings} findings)`);
  for (const part of ["**Plain words:**", "**Why it matters:**", "**Where:**", "```diff", "<summary>New to this?</summary>"]) {
    const n = comment.split(part).length - 1;
    if (n !== findings) missing.push(`'${part}' once per finding (${n} of ${findings})`);
  }
  if (!/> \[!IMPORTANT\]\n> @codeapplied/.test(comment)) missing.push("the 🟪 IMPORTANT box tagging @codeapplied");
  const ticks = comment.split("\n").filter((l) => /^> - \[ \] \d+ · (fix|keep)/.test(l)).length;
  if (ticks !== findings * 2) missing.push(`a fix and a keep box per finding (${ticks} boxes, ${findings} findings)`);
  return missing;
}

// The decision stamp: a double box (settled decisions) with each finding's answer.
export function stamp(pr: number, decisions: string[], date: string): string {
  const lines = decisions.map((d) => {
    const m = d.match(/^(\d+) (fix|keep) (.+)$/);
    if (!m) throw new Error(`a decision reads '<n> fix <commit>' or '<n> keep <reason>': ${d}`);
    return m[2] === "fix" ? `${m[1]} fixed in ${m[3]}` : `${m[1]} kept: ${m[3]}`;
  });
  return [`**Decision on PR #${pr}** · ${date} IST`, "", box([`PR #${pr} decided`, ...lines], "double")].join("\n");
}

const istDate = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
const opt = (args: string[], name: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

if (import.meta.main) {
  const [cmd, ...args] = Bun.argv.slice(2);
  try {
    if (cmd === "build") {
      const pr = Number(args[0]);
      const what = opt(args, "--what");
      const checked = opt(args, "--checked");
      if (!pr || !what || !checked) throw new Error("build <pr> --what \"...\" --checked \"...\" < report.md");
      const comment = build(pr, what, checked, parseReport(await Bun.stdin.text()), istDate());
      const missing = check(comment);
      if (missing.length) throw new Error(`the built comment misses: ${missing.join("; ")}`);
      console.log(comment);
    } else if (cmd === "check") {
      const missing = check(await Bun.stdin.text());
      if (missing.length) {
        console.error(`review comment misses:\n- ${missing.join("\n- ")}`);
        process.exit(1);
      }
      console.log("review comment: every part present");
    } else if (cmd === "stamp") {
      console.log(stamp(Number(args[0]), args.slice(1), istDate()));
    } else {
      throw new Error("allowed: build, check, stamp");
    }
  } catch (e) {
    console.error(`review-comment: ${(e as Error).message}`);
    process.exit(2);
  }
}
