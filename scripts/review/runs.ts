// The review's tier, checked against the reviewer runs Claude Code saved (#1407). review-comment.ts build writes
// `tier=` only after this passes, so a chat that ran a lighter review but typed the right word is stopped: the chat
// types the tier, but Claude Code writes each run's files.
//
// Where the runs are: ~/.claude/projects/<start folder>/<session id>/subagents/, one pair per agent run:
//   agent-<id>.meta.json   agentType (which reviewer) and finished; its `model` is only the alias the chat asked for
//   agent-<id>.jsonl       one JSON line per turn, each with its timestamp; each "assistant" line's message.model is
//                          the model that answered
// A run is in the round only by its brief's first line, the review line (docs/agents/github.md, Review, step 2):
//   review: PR #<n> head <40-hex reviewed head> full
//   review: PR #<n> head <40-hex reviewed head> base <40-hex earlier reviewed head>      (a fix review)
// It must name build's PR and --head, and say full when build has no --base, or that same base (#1410: a sha found
// anywhere in the brief let a fix review's runs back a full review, or a later round's base count as its head).
//
// Claude's how-picks (#1407 D2): a heavier model passes, a lighter one stops; the model comes from the reply lines,
// not the alias; a redo after a slip counts, and the slipped run is named. Also Claude's: a model family this file
// can't rank (not haiku, sonnet or opus) is a slip; a reviewer run whose files can't be read stops the build, since
// it may be the round's, except an unfinished run still being written, which is named, never silently (#1407 box 2;
// fix review of PR #1408, findings 1 and 3): with no .jsonl, or no brief with a time yet (even half-written), it is
// skipped; with a brief and a half-written last line it is read without that line. A finished run with a cut-off last
// line is read without it too and counts as a slip, which matters only when it is in the round (a redo clears it), and
// its end is the file's last-changed time, since the cut line's own time is lost (a copied or restored runs folder moves that time and can refuse a good redo: run the review again). When the cut line was its brief (no
// "user" line before it, and it shows no other type), the run can name no round, so it is skipped and named, unless the
// cut text may still be this PR's review line, when it may be the round's and stops the build (#1411). Every other unreadable
// file stops the build. Docs point here for these limits (docs/agents/github.md, Review step 4); the
// newest run of each finder and of the checker must be good, and the checker must have started after every finder
// run of the round had ended (#1410, review of PR #1408 finding 2, fix review finding 2). A run starts at its brief, the first "user" line: the
// attachment lines before it carry the main chat's older time (review of PR #1408, finding 1).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import type { Tier } from "../review-comment";

export const CODE = "yaarjoy-navi-pr-review";
export const SPEC = "yaarjoy-navi-pr-spec-review";
export const CHECK = "yaarjoy-navi-pr-check";
// The light review's code half (#1428 D4, #1429): Claude Code's bundled /code-review, run at high, the level #1428
// measured. It saves as a built-in general-purpose run; beside it Claude Code writes agent-<id>.forked-skill.json,
// {"skillName":"code-review",...,"effort":"high"}, which the chat's own Agent call can't set, unlike a run's name and
// description (review of PR #1440, finding 5). Its brief opens with the target it was given. Any run Claude Code saves
// one level deeper (spawnDepth 2 or more) that starts while it runs counts as its helper: its replies' models join it.
export const CODE_REVIEW = "code-review";
const LABEL: Record<string, string> = { [CODE]: "the code finder", [SPEC]: "the spec finder", [CHECK]: "the checker", [CODE_REVIEW]: "/code-review" };
export const isCodeReview = (meta: any, forked: any) => meta?.agentType === "general-purpose" && meta?.isBuiltIn === true &&
  forked?.skillName === "code-review" && forked?.effort === "high";
const readJson = (path: string): any => {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; }
};

// The finders each tier runs, before its checker (docs/agents/issue-rules.md, Review tiers: spec runs the spec finder
// and the checker, on Sonnet; sonnet and opus run both finders and the checker on that model).
// light: /code-review and the spec finder; opus-light: both our finders on Opus. Neither runs a checker (#1428 D4,
// #1425 D8, Q-1429-1 "A": the main chat joins the finds and drops none).
const FINDERS: Record<Tier, string[]> = { spec: [SPEC], light: [CODE_REVIEW, SPEC], sonnet: [CODE, SPEC], "opus-light": [CODE, SPEC], opus: [CODE, SPEC] };
const TIER_FAMILY: Record<Tier, string> = { spec: "sonnet", light: "sonnet", sonnet: "sonnet", "opus-light": "opus", opus: "opus" };
export const CHECKED: Record<Tier, boolean> = { spec: true, light: false, sonnet: true, "opus-light": false, opus: true };
const FAMILIES = ["haiku", "sonnet", "opus"]; // lightest first

// line: the brief's review line, read; null when the brief doesn't open with one. start: the brief's time; end: the
// last line's time, in ms.
// A /code-review run's line names no PR (pr null) and always a base: the start of the range it read.
export type Line = { pr: number | null; head: string; base?: string };
export type Run = { id: string; type: string; finished: boolean; models: string[]; line: Line | null; start: number; end: number; cutOff?: string };

const fail = (why: string): never => {
  throw new Error(why);
};

const REVIEW_LINE = /^review: PR #([1-9]\d*) head ([0-9a-f]{40}) (?:full|base ([0-9a-f]{40}))$/;
// /code-review's brief opens with its target; the light review gives it a range of two full commit ids (#1429): the
// merge base and the head on a full review, the reviewed head and the new head on a fix review. One commit id would
// review only that commit (#1428's slip).
const TARGET_LINE = /^Review target: `([0-9a-f]{40})\.\.([0-9a-f]{40})`$/;

// The brief: the first "user" line's text (a string, or text parts). Its first line is the review line.
export function lineOf(lines: any[]): Line | null {
  const c = lines.find((l) => l?.type === "user")?.message?.content;
  const text = typeof c === "string" ? c : Array.isArray(c) ? c.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n") : "";
  const first = text.split("\n")[0].trim();
  const t = first.match(TARGET_LINE);
  if (t) return { pr: null, head: t[2], base: t[1] };
  const m = first.match(REVIEW_LINE);
  return m ? { pr: Number(m[1]), head: m[2], ...(m[3] && { base: m[3] }) } : null;
}

// Every reviewer run in a folder. Other agents (Explore and the rest) are skipped. An unfinished reviewer run still
// being written is skipped or read without its broken last line, and named in `skipped`. A finished run's cut-off last
// line is dropped and the run marked `cutOff` (a slip in runsCheck). When that line may be its brief (no "user" line
// before it, and it shows no other type), the run is skipped and named, unless the cut text may still be the review
// line of PR `pr` (the PR build is checking), when it stops loudly. Any other broken line, a missing .jsonl, a brief
// with no time or a broken meta file stops loudly (limits: the file header).
export function readRuns(dir: string, skipped: string[] = [], pr?: number): Run[] {
  if (!existsSync(dir)) fail(`no saved reviewer runs: ${dir} is missing, so the review's agents can't be checked`);
  const runs: Run[] = [];
  const helpers: { start: number; models: string[] }[] = [];
  for (const f of readdirSync(dir).sort()) {
    const m = f.match(/^agent-([A-Za-z0-9]+)\.meta\.json$/);
    if (!m) continue;
    let meta: any;
    try {
      meta = JSON.parse(readFileSync(join(dir, f), "utf8"));
    } catch {
      fail(`can't read ${join(dir, f)}: it may be a reviewer run of this round`);
    }
    if (isCodeReview(meta, readJson(join(dir, `agent-${m[1]}.forked-skill.json`)))) meta.agentType = CODE_REVIEW;
    else if (Number(meta?.spawnDepth) >= 2) {
      // A helper some run started: its first time and its models, read loosely (an unreadable one gives none).
      const rows = existsSync(join(dir, `agent-${m[1]}.jsonl`)) ? readFileSync(join(dir, `agent-${m[1]}.jsonl`), "utf8").split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [];
      const t = rows.map((l) => Date.parse(l?.timestamp)).filter((x) => !Number.isNaN(x));
      helpers.push({ start: t.length ? Math.min(...t) : NaN, models: rows.filter((l) => l?.type === "assistant").map((l) => String(l?.message?.model ?? "")) });
      continue;
    } else if (![CODE, SPEC, CHECK].includes(meta?.agentType)) continue;
    const jsonl = join(dir, `agent-${m[1]}.jsonl`);
    const what = `${LABEL[meta.agentType]} run ${m[1]}`;
    const writing = meta.finished !== true;
    if (!existsSync(jsonl) && writing) {
      skipped.push(`${what} (unfinished, no run file yet)`);
      continue;
    }
    let raw: string[] = [];
    try {
      raw = readFileSync(jsonl, "utf8").split("\n").filter((l) => l.trim());
    } catch {
      fail(`can't read ${jsonl}, the run file of ${what}`);
    }
    // A cut-off last line is read without it. An unfinished run is named in `skipped`; a finished run is marked
    // `cutOff`, and runsCheck counts it a slip only when it is in the round (#1411 bug 1).
    let cut = false;
    let cutBrief = false; // the cut-off line may be the brief: no "user" line before it, and it shows no other type
    let userSeen = false;
    let cutText = "";
    const lines = raw.flatMap((l, i) => {
      try {
        const p = JSON.parse(l);
        if (p?.type === "user") userSeen = true;
        return [p];
      } catch {
        if (i === raw.length - 1) {
          cut = true;
          cutText = l;
          const ty = l.match(/"type"\s*:\s*"([^"]*)("?)/); // a type already written out in full and not "user": not the brief
          cutBrief = !userSeen && !(ty && ty[2] === "\"" && ty[1] !== "user");
          return [];
        }
        return fail(`can't read line ${i + 1} of ${jsonl}, the run file of ${what}`);
      }
    });
    const brief = Date.parse(lines.find((l) => l?.type === "user")?.timestamp);
    if (Number.isNaN(brief)) {
      if (!writing && !(cut && cutBrief)) fail(`${jsonl}, the run file of ${what}, has no brief with a time`);
      // a finished run whose cut brief may still be this PR's review line may be this round's: stop (#1411, review of PR #1419)
      if (!writing && mayBeLineOf(cutText, pr)) fail(`${jsonl}, the run file of ${what}, has its brief cut off where it may still be the review line of PR #${pr ?? "<n>"}, so it may be this round's`);
      // one name for the run, though its brief may be the half-written line (#1411 bug 3)
      const why = cut && cutBrief ? "its brief half-written" : "no brief yet";
      skipped.push(`${what} (${writing ? "unfinished" : "finished"}, ${why}${writing ? "" : ": its round can't be read"})`);
      continue;
    }
    if (cut && writing) skipped.push(`${what} (unfinished, its last line half-written)`);
    const times = lines.map((l) => Date.parse(l?.timestamp)).filter((t) => !Number.isNaN(t));
    const models = lines.filter((l) => l?.type === "assistant").map((l) => String(l?.message?.model ?? ""));
    runs.push({ id: m[1], type: meta.agentType, finished: meta.finished === true, models, line: lineOf(lines), start: brief, end: cut && !writing ? Math.max(...times, statSync(jsonl).mtimeMs) : Math.max(...times), ...(cut && !writing && { cutOff: jsonl }) });
  }
  // A /code-review run's helpers: any deeper run that started while it ran, or whose start can't be read, answers for it.
  for (const r of runs.filter((x) => x.type === CODE_REVIEW))
    for (const h of helpers) if (Number.isNaN(h.start) || (h.start >= r.start && h.start <= r.end)) r.models.push(...(h.models.length ? h.models : ["unreadable helper"]));
  return runs;
}

// Whether a cut-off brief's text may be the start of the review line of PR `pr` (any PR when none is given): the line
// is there in full or in part, or the text ends inside its first words.
export function mayBeLineOf(cut: string, pr?: number): boolean {
  const want = pr === undefined ? "review: PR #" : `review: PR #${pr} head `;
  const at = cut.indexOf("review: PR #");
  if (at >= 0) {
    const rest = cut.slice(at);
    return want.startsWith(rest) || rest.startsWith(want);
  }
  for (let k = Math.min(cut.length, want.length); k >= 4; k--) if (want.startsWith(cut.slice(-k))) return true;
  return false;
}

// The runs whose review line names this PR, this head, and full (no base) or this base. A /code-review run names no
// PR: it counts by its range, from the base on a fix review, or from `start` (the PR's merge base) on a full one.
export function roundOf(runs: Run[], pr: number, head: string, base?: string, start?: string): Run[] {
  return runs.filter((r) => r.line && r.line.head === head && (r.type === CODE_REVIEW
    ? r.line.pr === null && r.line.base === (base ?? start)
    : r.line.pr === pr && r.line.base === base));
}

const familyOf = (model: string) => model.match(/^claude-(haiku|sonnet|opus)-/)?.[1];

export type RunsCheck = { ok: true; note: string } | { ok: false; why: string };

// Each finder the tier runs needs a finished run of this round with every reply on the tier's model family or a
// heavier one, and so does the checker. The checker must also have started after every run of each finder in the
// round had ended, and the newest run of each finder, and of the checker, must be a good one: the checker judged
// the newest finder reports, and its own newest report is the one posted. Every run that falls short is named.
// The light tiers run no checker (CHECKED): there the newest run of each finder must be good, and that is all.
// `start`: the PR's merge base, which a full light review's /code-review range must start from (build passes it).
export function runsCheck(runs: Run[], pr: number, head: string, tier: Tier, base?: string, start?: string): RunsCheck {
  if (FINDERS[tier].includes(CODE_REVIEW) && !base && !start)
    return { ok: false, why: `the ${tier} review of PR #${pr} at ${head.slice(0, 7)} needs the merge base its /code-review range starts from, and none was given` };
  const round = roundOf(runs, pr, head, base, start);
  const at = `PR #${pr} at ${head.slice(0, 7)}${base ? ` (a fix review from ${base.slice(0, 7)})` : " (a full review)"}`;
  const line = `review: PR #${pr} head ${head} ${base ? `base ${base}` : "full"}`;
  const target = FINDERS[tier].includes(CODE_REVIEW) ? ` (\`/code-review high ${base ?? start}..${head}\` for /code-review)` : "";
  if (!round.length)
    return { ok: false, why: `no saved reviewer run of ${at}: each brief must open with the line '${line}'${target} (docs/agents/github.md, Review), then run the ${tier} review` };
  const need = FAMILIES.indexOf(TIER_FAMILY[tier]);
  const slips: string[] = [];
  const good: Run[] = [];
  for (const r of round) {
    const unknown = r.models.find((m) => !familyOf(m));
    const light = r.models.find((m) => familyOf(m) && FAMILIES.indexOf(familyOf(m)!) < need);
    const why = !r.finished
      ? "did not finish"
      : r.cutOff
        ? `has a cut-off last line (${r.cutOff}), which may hide a lighter model`
      : !r.models.length
        ? "has no reply"
        : unknown !== undefined
          ? `answered on '${unknown}', a model this check can't rank`
          : light
            ? `ran on ${light}`
            : "";
    if (why) slips.push(`${LABEL[r.type]} run ${r.id} ${why}`);
    else good.push(r);
  }
  const named = (rs: Run[]) => rs.map((r) => `${LABEL[r.type]} ${r.id} on ${r.models[0]}`).join(", ");
  const ran = slips.length ? ` (${slips.join("; ")})` : "";
  const finders = FINDERS[tier];
  const missing = [...finders, ...(CHECKED[tier] ? [CHECK] : [])].filter((t) => !good.some((r) => r.type === t));
  if (missing.length)
    return { ok: false, why: `the ${tier} review of ${at} needs ${missing.map((t) => LABEL[t]).join(" and ")} on ${TIER_FAMILY[tier]} or heavier, finished, and the saved runs show none${ran}: run it again on the ${tier} tier's model` };
  // The checker judges the finders' newest reports, so it must start after every finder run has ended.
  const newest = finders.map((t) => round.filter((r) => r.type === t).sort((a, b) => b.end - a.end)[0]);
  const stale = newest.filter((r) => !good.includes(r));
  if (stale.length)
    return { ok: false, why: `the newest run of ${stale.map((r) => `${LABEL[r.type]} (${r.id})`).join(" and ")} in the ${tier} review of ${at} is not a good one${ran}, and ${CHECKED[tier] ? "the checker judged that report: run that finder again on the " + tier + " tier's model, then the checker" : "its report is the one joined: run that finder again on the " + tier + " tier's model"}` };
  if (!CHECKED[tier]) return { ok: true, note: `runs checked for the ${tier} review of ${at}: ${named(newest)}${slips.length ? `; redone after a slip: ${slips.join("; ")}` : ""}` };
  const ended = Math.max(...newest.map((r) => r.end));
  const c = round.filter((r) => r.type === CHECK).sort((a, b) => b.start - a.start)[0];
  if (!good.includes(c))
    return { ok: false, why: `the newest checker run (${c.id}) in the ${tier} review of ${at} is not a good one${ran}, and its report is the one posted: run the checker again on the ${tier} tier's model` };
  if (c.start >= ended) return { ok: true, note: `runs checked for the ${tier} review of ${at}: ${named([...newest, c])}${slips.length ? `; redone after a slip: ${slips.join("; ")}` : ""}` };
  return { ok: false, why: `the ${tier} review of ${at} has no checker run that started after every run of ${finders.map((t) => LABEL[t]).join(" and ")} had ended, so no checker judged their newest finds${ran}: run the checker again (a finder asked a follow-up after the checker started counts as ending then: never resume a finder once the checker is dispatched)` };
}

// This chat's saved runs folders: ~/.claude/projects/*/<session id>/subagents/ (the start folder's name is Claude
// Code's, so it is found, never rebuilt). No session id, or no folder, stops loudly.
export function runsDirs(env: Record<string, string | undefined> = process.env): string[] {
  const sid = env.CLAUDE_CODE_SESSION_ID;
  if (!sid || !/^[0-9A-Za-z-]+$/.test(sid)) fail("CLAUDE_CODE_SESSION_ID is not set, so this chat's reviewer runs can't be found: run build from the chat that ran the review");
  const projects = join(env.HOME ?? fail("HOME is not set"), ".claude", "projects");
  const dirs = existsSync(projects) ? readdirSync(projects).map((p) => join(projects, p, sid!, "subagents")).filter(existsSync) : [];
  if (!dirs.length) fail(`no saved reviewer runs for this chat: no ${join(projects, "*", sid!, "subagents")} folder`);
  return dirs;
}
