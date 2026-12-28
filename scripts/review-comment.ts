// The PR review comment (#535): built from the checker's report (yaarjoy-navi-pr-check, #1382), checked before posting,
// and the decision stamp once settled. The job seeker reads one line or one question; code details sit
// in a fold for Claude. A bug is Claude's to fix; only a choice (what the job seeker gets, pays or
// risks) asks them, as a choice (way A, rule each:N, one box per answer). The first layout, with a
// diagram, a table and fix/keep boxes for every bug, failed the job seeker's 5-second test ("i opened
// and i didnt understand anything", 2026-10-21): docs/research/pr-review-reporting.md.
//
// Run: bun scripts/review-comment.ts build <pr> --what "<what the PR does>" < report.md
//      bun scripts/review-comment.ts check < comment.md            (exit 1 and the missing parts)
//      bun scripts/review-comment.ts stamp <pr> "<n> fixed <commit>" "<n> kept <reason>" "<n> chose <option>" ...
// Post with: /home/joy/.local/bin/gh-app review gh pr comment <pr> --body "$(bun scripts/review-comment.ts build ...)"

export interface Finding {
  n: number;
  mark: "🔴" | "🟡" | "🟣";
  title: string;
  kind: "bug" | "choice";
  blocks: boolean;
  plain: string;
  why: string;
  where: string;
  checkedBy: string;
  diff: string;
  options: string;
  question?: string;
  newTo: string;
}

const MARKS = { "🔴": "fix before merge", "🟡": "minor, worth fixing", "🟣": "there before this PR" } as const;
const FIELDS = ["Mark", "Kind", "Blocks merge", "Plain words", "Why it matters", "Where", "Checked by", "Options", "New to this?"];

// Reads the reviewer's report: "### <n>. <mark> <title>" then "- <Field>: <value>" lines and a diff block.
export function parseReport(report: string): Finding[] {
  if (/^\s*review: no findings\s*$/m.test(report) && !/^###\s/m.test(report)) return [];
  const parts = report.split(/^###\s+/m).slice(1);
  return parts.map((part) => {
    const head = part.split("\n")[0].match(/^(\d+)\.\s*(🔴|🟡|🟣)\s*(.+)$/u);
    if (!head) throw new Error(`a finding's heading must read '### <n>. <🔴|🟡|🟣> <title>': ${part.split("\n")[0]}`);
    const field = (name: string, needed = true) => {
      const m = part.match(new RegExp(`^- ${name.replace(/[?]/g, "\\?")}:[ \\t]*(.*)$`, "m"));
      if (needed && (!m || !m[1].trim())) throw new Error(`finding ${head[1]} has no '${name}'`);
      return m?.[1].trim() ?? "";
    };
    for (const f of FIELDS) field(f);
    const kind = field("Kind").toLowerCase();
    if (kind !== "bug" && kind !== "choice") throw new Error(`finding ${head[1]}'s Kind is 'bug' or 'choice', not '${kind}'`);
    const question = field("Question", kind === "choice");
    const diff = part.match(/```diff\n([\s\S]*?)\n\s*```/);
    if (!diff) throw new Error(`finding ${head[1]} has no before → after diff block`);
    return {
      n: Number(head[1]),
      mark: head[2] as Finding["mark"],
      title: head[3].trim(),
      kind,
      blocks: /^yes/i.test(field("Blocks merge")),
      plain: field("Plain words"),
      why: field("Why it matters"),
      where: field("Where"),
      checkedBy: field("Checked by"),
      diff: diff[1].split("\n").map((l) => l.replace(/^\s{2}/, "")).join("\n"),
      options: field("Options"),
      question: question || undefined,
      newTo: field("New to this?"),
    };
  });
}

// A choice's options: "A. <text> (recommended) · B. <text>" → [{ text, pick }].
export function optionsOf(f: Finding): { text: string; pick: boolean }[] {
  const opts = f.options.split(/\s+·\s+(?=[A-Z]\.\s)/).map((o) => o.replace(/^[A-Z]\.\s*/, "").trim());
  return opts.map((o) => ({ text: o.replace(/\s*\(recommended\)/i, "").trim(), pick: /\(recommended\)/i.test(o) }));
}

// A line-drawn box at most 40 characters wide, so a phone shows it unwrapped; long lines wrap.
export function box(lines: string[], kind: "solid" | "double"): string {
  const W = 36;
  const wrapped = lines.flatMap((l) => {
    const out: string[] = [];
    let rest = l;
    while (rest.length > W) {
      const cut = rest.lastIndexOf(" ", W) > 0 ? rest.lastIndexOf(" ", W) : W;
      out.push(rest.slice(0, cut));
      rest = "  " + rest.slice(cut).trimStart();
    }
    return [...out, rest];
  });
  const w = Math.max(...wrapped.map((l) => l.length));
  const [tl, tr, bl, br, h, v] = kind === "solid" ? ["┌", "┐", "└", "┘", "─", "│"] : ["╔", "╗", "╚", "╝", "═", "║"];
  return ["```", tl + h.repeat(w + 2) + tr, ...wrapped.map((l) => `${v} ${l.padEnd(w)} ${v}`), bl + h.repeat(w + 2) + br, "```"].join("\n");
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function details(what: string, findings: Finding[]): string {
  const out = ["<details><summary>Details (for Claude)</summary>", "", `**What this PR does:** ${what}`, ""];
  for (const f of findings) {
    out.push(
      `### ${f.n}. ${f.mark} ${f.title}`,
      `${f.mark} ${MARKS[f.mark]} · ${f.kind} · ${f.blocks ? "blocks the merge" : "does not block the merge"}`,
      "",
      `**Plain words:** ${f.plain}`,
      "",
      `**Why it matters:** ${f.why}`,
      "",
      `**Where:** \`${f.where}\` · **Checked by:** ${f.checkedBy}`,
      "",
      "```diff",
      f.diff,
      "```",
      "",
      `**Options:** ${f.options}`,
      "",
      `**New to this?** ${f.newTo}`,
      "",
    );
  }
  out.push("</details>");
  return out.join("\n");
}

export function build(pr: number, what: string, findings: Finding[], date: string): string {
  const sub = `<sub>PR #${pr} · checked by codeapplied-reviewer · ${date} IST</sub>`;
  const bugs = findings.filter((f) => f.kind === "bug");
  const choices = findings.filter((f) => f.kind === "choice");
  const fixing = bugs.length ? `found ${plural(bugs.length, "mistake", "mistakes")} in the code; Claude is fixing ${bugs.length === 1 ? "it" : "them"}.` : "";
  if (!findings.length) return [`✅ **Review: all clear.** Nothing for you to decide.`, "", sub].join("\n");
  if (!choices.length) {
    return [`✅ **Review: ${fixing}** Nothing for you to decide.`, "", sub, "", details(what, findings)].join("\n");
  }
  const out = [
    `<!-- choice id=review-${pr} way=A rule=each:${choices.length} -->`,
    "> [!IMPORTANT]",
    `> @codeapplied **${plural(choices.length, "question", "questions")} for you** about PR #${pr}. Tick one box per question, or answer in chat.`,
  ];
  choices.forEach((f, i) => {
    out.push(">", `> **${i + 1}. ${f.question}**`);
    for (const o of optionsOf(f)) out.push(`> - [ ] ${i + 1} · ${o.text}${o.pick ? " 🟩" : ""}`);
  });
  if (bugs.length) out.push("", `Also: ${fixing}`);
  out.push("", sub, "", details(what, findings));
  return out.join("\n");
}

// The parts every review comment must hold; returns what is missing.
export function check(comment: string): string[] {
  const missing: string[] = [];
  if (!/<sub>PR #\d+ · checked by codeapplied-reviewer · .+ IST<\/sub>/.test(comment)) missing.push("the 'PR #<n> · checked by' line");
  const marker = comment.match(/<!-- choice id=review-\d+ way=A rule=each:(\d+) -->/);
  const ticks = comment.split("\n").filter((l) => /^> - \[ \] \d+ · /.test(l));
  const findings = [...comment.matchAll(/^### (\d+)\. (🔴|🟡|🟣) /gmu)].length;
  if (/^✅ \*\*Review: all clear\.\*\*/.test(comment)) {
    if (marker || ticks.length || findings) missing.push("nothing but the all-clear line on a review with no findings");
    return missing;
  }
  if (!findings) missing.push("at least one '### <n>. <mark>' finding");
  if (!comment.includes("<details><summary>Details (for Claude)</summary>")) missing.push("the 'Details (for Claude)' fold");
  for (const part of ["**Plain words:**", "**Where:**", "```diff", "**New to this?**"]) {
    const n = comment.split(part).length - 1;
    if (n !== findings) missing.push(`'${part}' once per finding (${n} of ${findings})`);
  }
  if (!marker) {
    if (!/^✅ \*\*Review: found \d+ mistakes? in the code; Claude is fixing (it|them)\.\*\* Nothing for you to decide\./.test(comment))
      missing.push("the '✅ Review: found <n> mistakes … Nothing for you to decide' line");
    if (ticks.length) missing.push("no tick boxes without a choice marker");
    return missing;
  }
  if (comment.split("\n")[0] !== marker[0]) missing.push("the choice marker on the first line");
  if (!/> \[!IMPORTANT\]\n> @codeapplied \*\*\d+ questions? for you\*\*/.test(comment)) missing.push("the 🟪 IMPORTANT box tagging @codeapplied");
  const n = Number(marker[1]);
  for (let q = 1; q <= n; q++) {
    const mine = ticks.filter((l) => l.startsWith(`> - [ ] ${q} · `));
    if (mine.length < 2) missing.push(`at least 2 options for question ${q}`);
    if (mine.filter((l) => l.endsWith(" 🟩")).length !== 1) missing.push(`one 🟩 pick for question ${q}`);
  }
  if (ticks.some((l) => Number(l.match(/^> - \[ \] (\d+)/)![1]) > n)) missing.push(`no boxes beyond question ${n}`);
  return missing;
}

// The decision stamp: a double box (settled decisions), one line per finding, long reasons wrapped.
export function stamp(pr: number, decisions: string[], date: string): string {
  const lines = decisions.map((d) => {
    const m = d.match(/^(\d+) (fixed|kept|chose) (.+)$/);
    if (!m) throw new Error(`a decision reads '<n> fixed <commit>', '<n> kept <reason>' or '<n> chose <option>': ${d}`);
    return m[2] === "fixed" ? `${m[1]} fixed in ${m[3]}` : m[2] === "kept" ? `${m[1]} kept: ${m[3]}` : `${m[1]} chose: ${m[3]}`;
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
      if (!pr || !what) throw new Error("build <pr> --what \"...\" < report.md");
      const comment = build(pr, what, parseReport(await Bun.stdin.text()), istDate());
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
