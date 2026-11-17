// Suggestions (#1010, D8): where a Job's Fit check finds the Resume doesn't
// make the case for the role. Claude writes each one into the Fit check file
// (`suggestions`); the one review page shows it beside its line (D11), and the
// job seeker's answer comes back as a prompt that Claude records here. Nothing
// on the Resume changes until a drafted line is confirmed and the Draft approved (D3, D5).
//
//   bun scripts/documents/suggestions.ts answer <fit.json> <id> yes|no|confirm|undo
//   bun scripts/documents/suggestions.ts gap <fit.json> "<requirement>" "<what the job seeker did>"
//   bun scripts/documents/suggestions.ts counts <fit.json>     (answers and undos, for box 6's measure)
//
// The answers sit in the Job's Drafts folder (drafts/job-30/suggestions.outcomes.json),
// committed with the data, so a rebuild or reload keeps them and the history
// keeps them after the Drafts are sent. A Gap note becomes a Fact only through a
// Read-back (D6): this file only holds it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DRAFTS_DIR, draftTarget, draftsFolder } from "../data-dir";
import type { FitCheckEntry } from "./log";

export const MOVES = ["Reframe", "Reorder", "Add proof", "Cut", "Leave"] as const;

export interface Suggestion {
  id: string; // "s1", "s2", ... stable across rebuilds
  requirement: string; // the Job's line, word for word: one of the Fit check's requirements
  line: string; // the printed Resume line it is about, word for word
  why: string; // one plain sentence on why the line falls short (D9)
  means: string; // what the Job's line asks underneath its words (D8, D11)
  said?: string; // what the job seeker said that bears on it, with its date; left out when nothing does
  move: (typeof MOVES)[number]; // the move a professional would make
  pro: string; // that move in one sentence, for this line
  rec: "change" | "leave"; // Claude's recommendation
  needs: string[]; // job-needs tally codes the Job's line belongs to, for the posting counts
  draft?: { text: string; facts: number[] }; // the drafted line, from confirmed Facts only, once answered yes
}

export type Answer = "yes" | "no" | "confirm" | "undo";
export type SuggestionState = "open" | "yes" | "no" | "confirmed" | "undone";
export interface StateFile {
  suggestions: Record<string, { state: SuggestionState; history: { answer: Answer; at: string }[] }>;
  gaps: { requirement: string; note: string; at: string }[];
}

export const statePath = (applicationId: number, root = DRAFTS_DIR) => join(draftsFolder(draftTarget("job", applicationId), root), "suggestions.outcomes.json");
export const emptyState = (): StateFile => ({ suggestions: {}, gaps: [] });
export function loadState(path: string): StateFile {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as StateFile) : emptyState();
}
export const stateOf = (s: StateFile, id: string): SuggestionState => s.suggestions[id]?.state ?? "open";

// Every way a Suggestion can be wrong, so a build refuses it rather than
// dropping a note silently. `printed` holds the lines on the page.
export function suggestionProblems(suggestions: Suggestion[], fitCheck: FitCheckEntry[], printed: string[]): string[] {
  const out: string[] = [];
  const reqs = new Set(fitCheck.map((e) => e.requirement));
  const lines = new Set(printed);
  const ids = new Set<string>();
  for (const s of suggestions) {
    if (!/^s\d+$/.test(s.id)) out.push(`${s.id}: an id is s1, s2, ...`);
    if (ids.has(s.id)) out.push(`${s.id}: id used twice`);
    ids.add(s.id);
    if (!reqs.has(s.requirement)) out.push(`${s.id}: "${s.requirement}" is not a requirement of this Fit check`);
    if (!lines.has(s.line)) out.push(`${s.id}: the line "${s.line.slice(0, 60)}" is not printed on this Resume`);
    for (const k of ["why", "means", "pro"] as const) if (!s[k]?.trim()) out.push(`${s.id}: no ${k}`);
    if (!MOVES.includes(s.move)) out.push(`${s.id}: move must be one of ${MOVES.join(", ")}`);
    if (s.rec !== "change" && s.rec !== "leave") out.push(`${s.id}: rec must be change or leave`);
    if (s.draft && !s.draft.facts.length) out.push(`${s.id}: a drafted line must cite its confirmed Facts (D8)`);
  }
  return out;
}

// Drafted lines may cite only confirmed Facts (D8): each one citing another is named.
export function unconfirmedDraftFacts(suggestions: Suggestion[], confirmed: Set<number>): string[] {
  return suggestions.flatMap((s) => (s.draft?.facts ?? []).filter((id) => !confirmed.has(id)).map((id) => `${s.id}: Fact ${id} is not a confirmed Fact`));
}

// Which answers each state takes: yes or no on an open one; confirm or undo once
// a line is drafted; a no or an undo can be reopened with yes.
const NEXT: Record<SuggestionState, Partial<Record<Answer, SuggestionState>>> = {
  open: { yes: "yes", no: "no" },
  yes: { confirm: "confirmed", undo: "undone", no: "no" },
  no: { yes: "yes" },
  confirmed: { undo: "undone" },
  undone: { yes: "yes", confirm: "confirmed" },
};
export function answer(state: StateFile, s: Suggestion, a: Answer, at: string): StateFile {
  const from = stateOf(state, s.id);
  const to = NEXT[from][a];
  if (!to) throw new Error(`${s.id} is ${from}: it takes ${Object.keys(NEXT[from]).join(" or ")}, not ${a}`);
  if (a === "confirm" && !s.draft) throw new Error(`${s.id} has no drafted line to confirm yet`);
  const prev = state.suggestions[s.id]?.history ?? [];
  return { ...state, suggestions: { ...state.suggestions, [s.id]: { state: to, history: [...prev, { answer: a, at }] } } };
}

export function addGapNote(state: StateFile, fitCheck: FitCheckEntry[], requirement: string, note: string, at: string): StateFile {
  if (!fitCheck.some((e) => e.requirement === requirement && e.verdict === "gap")) throw new Error(`"${requirement}" is not a Gap of this Fit check`);
  if (!note.trim()) throw new Error("a Gap note needs what the job seeker did");
  return { ...state, gaps: [...state.gaps, { requirement, note: note.trim(), at }] };
}

// Box 6's measure: how many answers, and how many were undone.
export function counts(state: StateFile): { answered: number; yes: number; no: number; confirmed: number; undone: number; gapNotes: number } {
  const all = Object.values(state.suggestions);
  const n = (st: SuggestionState) => all.filter((x) => x.state === st).length;
  return { answered: all.length, yes: n("yes"), no: n("no"), confirmed: n("confirmed"), undone: all.filter((x) => x.history.some((h) => h.answer === "undo")).length, gapNotes: state.gaps.length };
}

// "ownership 19 of 27 postings": how many saved postings ask each need.
export function postingCounts(needs: string[], tally: { postings: number; onList: { need: string; count: number }[]; rare: { need: string; count: number }[] }): string {
  const by = new Map([...tally.onList, ...tally.rare].map((c) => [c.need, c.count]));
  return needs.map((n) => `${n} ${by.get(n) ?? 0} of ${tally.postings}`).join(" · ");
}

if (import.meta.main) {
  const [cmd, fitPath, ...rest] = process.argv.slice(2);
  const usage = () => {
    console.error('Usage: bun scripts/documents/suggestions.ts answer <fit.json> <id> yes|no|confirm|undo | gap <fit.json> "<requirement>" "<note>" | counts <fit.json>');
    process.exit(1);
  };
  if (!fitPath) usage();
  const fit = JSON.parse(readFileSync(fitPath, "utf8")) as { applicationId: number; fitCheck: FitCheckEntry[]; suggestions?: Suggestion[] };
  const path = statePath(fit.applicationId);
  mkdirSync(dirname(path), { recursive: true });
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  if (cmd === "answer" && rest.length === 2) {
    const s = (fit.suggestions ?? []).find((x) => x.id === rest[0]);
    if (!s) throw new Error(`no Suggestion ${rest[0]} in ${fitPath}`);
    const next = answer(loadState(path), s, rest[1] as Answer, now);
    writeFileSync(path, JSON.stringify(next, null, 2) + "\n");
    console.log(`${s.id}: ${stateOf(next, s.id)}`);
  } else if (cmd === "gap" && rest.length === 2) {
    writeFileSync(path, JSON.stringify(addGapNote(loadState(path), fit.fitCheck, rest[0], rest[1], now), null, 2) + "\n");
    console.log(`Gap note kept for a Read-back: ${rest[0]}`);
  } else if (cmd === "counts") {
    console.log(JSON.stringify(counts(loadState(path))));
  } else usage();
}
