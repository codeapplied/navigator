// The review's tier, checked against the reviewer runs Claude Code saved (#1407). review-comment.ts build writes
// `tier=` only after this passes, so a chat that ran a lighter review but typed the right word is stopped: the chat
// types the tier, but Claude Code writes each run's files.
//
// Where the runs are: ~/.claude/projects/<start folder>/<session id>/subagents/, one pair per agent run:
//   agent-<id>.meta.json   agentType (which reviewer) and finished; its `model` is only the alias the chat asked for
//   agent-<id>.jsonl       one JSON line per turn; each "assistant" line's message.model is the model that answered
// A run is in the round when its first "user" line (the brief) names `#<pr>` and the full 40-character reviewed head
// (docs/agents/github.md, Review, steps 2 and 3).
//
// Claude's how-picks (#1407 D2): a heavier model passes, a lighter one stops; the model comes from the reply lines,
// not the alias; a redo after a slip counts, and the slipped run is named. Also Claude's: a model family this file
// can't rank (not haiku, sonnet or opus) stops the build, and a reviewer run whose files can't be read stops it too,
// since it may be the round's.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Tier } from "../review-comment";

export const CODE = "yaarjoy-navi-pr-review";
export const SPEC = "yaarjoy-navi-pr-spec-review";
export const CHECK = "yaarjoy-navi-pr-check";
const LABEL: Record<string, string> = { [CODE]: "the code finder", [SPEC]: "the spec finder", [CHECK]: "the checker" };

// The agents each tier runs (docs/agents/issue-rules.md, Review tiers): spec runs the spec finder and the checker.
export const NEED: Record<Tier, string[]> = { spec: [SPEC, CHECK], sonnet: [CODE, SPEC, CHECK], opus: [CODE, SPEC, CHECK] };
// The model family each tier runs on (spec runs on Sonnet), and the families lightest first.
const TIER_FAMILY: Record<Tier, string> = { spec: "sonnet", sonnet: "sonnet", opus: "opus" };
const FAMILIES = ["haiku", "sonnet", "opus"];

export type Run = { id: string; type: string; finished: boolean; models: string[]; brief: string };

const fail = (why: string): never => {
  throw new Error(why);
};

// The brief: the first "user" line's text (a string, or text parts).
function briefOf(lines: any[]): string {
  const u = lines.find((l) => l?.type === "user");
  const c = u?.message?.content;
  if (typeof c === "string") return c;
  if (Array.isArray(c)) return c.map((p) => (typeof p?.text === "string" ? p.text : "")).join("\n");
  return "";
}

// Every reviewer run in a folder. Other agents (Explore and the rest) are skipped; a reviewer run with a missing or
// unreadable half stops loudly.
export function readRuns(dir: string): Run[] {
  if (!existsSync(dir)) fail(`no saved reviewer runs: ${dir} is missing, so the review's agents can't be checked`);
  const runs: Run[] = [];
  for (const f of readdirSync(dir).sort()) {
    const m = f.match(/^agent-([A-Za-z0-9]+)\.meta\.json$/);
    if (!m) continue;
    let meta: any;
    try {
      meta = JSON.parse(readFileSync(join(dir, f), "utf8"));
    } catch {
      fail(`can't read ${join(dir, f)}: it may be a reviewer run of this round`);
    }
    if (![CODE, SPEC, CHECK].includes(meta?.agentType)) continue;
    const jsonl = join(dir, `agent-${m[1]}.jsonl`);
    let lines: any[];
    try {
      lines = readFileSync(jsonl, "utf8").split("\n").filter((l) => l.trim()).map((l) => JSON.parse(l));
    } catch {
      fail(`can't read ${jsonl}, the run file of ${LABEL[meta.agentType]} run ${m[1]}`);
    }
    const models = lines!.filter((l) => l?.type === "assistant").map((l) => String(l?.message?.model ?? ""));
    runs.push({ id: m[1], type: meta.agentType, finished: meta.finished === true, models, brief: briefOf(lines!) });
  }
  return runs;
}

// The runs whose brief names this PR and this full head (a later fix review names it as its base too, and passes the
// same way; a fix review's own head is in no earlier round's brief).
export function roundOf(runs: Run[], pr: number, head: string): Run[] {
  const prRe = new RegExp(`#${pr}(?!\\d)`);
  const headRe = new RegExp(`(?<![0-9a-f])${head}(?![0-9a-f])`);
  return runs.filter((r) => prRe.test(r.brief) && headRe.test(r.brief));
}

const familyOf = (model: string) => model.match(/^claude-(haiku|sonnet|opus)-/)?.[1];

export type RunsCheck = { ok: true; note: string } | { ok: false; why: string };

// Each agent the tier runs needs one finished run of this round with every reply on the tier's model family or a
// heavier one. A run that falls short is named; a family this file can't rank stops the build.
export function runsCheck(runs: Run[], pr: number, head: string, tier: Tier): RunsCheck {
  const round = roundOf(runs, pr, head);
  const at = `PR #${pr} at ${head.slice(0, 7)}`;
  if (!round.length)
    return { ok: false, why: `no saved reviewer run names ${at} in its brief: give every reviewer the PR and the full reviewed head (docs/agents/github.md, Review), then run the ${tier} review` };
  const need = FAMILIES.indexOf(TIER_FAMILY[tier]);
  const slips: string[] = [];
  const good = new Map<string, Run>();
  for (const r of round) {
    const unknown = r.models.find((m) => !familyOf(m));
    if (unknown !== undefined)
      return { ok: false, why: `${LABEL[r.type]} run ${r.id} answered on '${unknown}', a model this check can't rank against ${TIER_FAMILY[tier]}: scripts/review/runs.ts needs it added` };
    const light = r.models.find((m) => FAMILIES.indexOf(familyOf(m)!) < need);
    const why = !r.finished ? "did not finish" : !r.models.length ? "has no reply" : light ? `ran on ${light}` : "";
    if (why) slips.push(`${LABEL[r.type]} run ${r.id} ${why}`);
    else if (!good.has(r.type)) good.set(r.type, r);
  }
  const missing = NEED[tier].filter((t) => !good.has(t));
  if (missing.length) {
    const ran = slips.length ? ` (${slips.join("; ")})` : "";
    return { ok: false, why: `the ${tier} review of ${at} needs ${missing.map((t) => LABEL[t]).join(" and ")} on ${TIER_FAMILY[tier]} or heavier, finished, and the saved runs show none${ran}: run it again on the ${tier} tier's model` };
  }
  const used = NEED[tier].map((t) => `${LABEL[t]} ${good.get(t)!.id} on ${good.get(t)!.models[0]}`).join(", ");
  return { ok: true, note: `runs checked for the ${tier} review of ${at}: ${used}${slips.length ? `; redone after a slip: ${slips.join("; ")}` : ""}` };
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
