// Suggestions (#1010, D8, D12): where a Job's Fit check finds the Resume doesn't
// make the case for the role. Claude writes each one into the Fit check file
// (`suggestions`), with 2-3 versions of a better line, each labelled by where it
// comes from. The one review page shows it beside its line (D11), the job
// seeker's answer comes back as a prompt, and Claude records it here. Nothing
// on the Resume changes until a version is confirmed and the Draft approved
// (D3, D5); a version not from confirmed Facts waits for a Read-back first (D12).
//
//   bun scripts/documents/suggestions.ts answer <fit.json> <id> versions|fine|untrue
//   bun scripts/documents/suggestions.ts answer <fit.json> <id> did "<what the job seeker did>"
//   bun scripts/documents/suggestions.ts answer <fit.json> <id> pick <version number, from 1>
//   bun scripts/documents/suggestions.ts answer <fit.json> <id> confirm|undo
//   bun scripts/documents/suggestions.ts react <fit.json> <id> keep|drop <version> ["<reason>,<reason>"] ["<note>"]
//   bun scripts/documents/suggestions.ts react <fit.json> <id> edit <version> "<edited text>"
//   bun scripts/documents/suggestions.ts gap <fit.json> "<requirement>" "<what the job seeker did>"
//   bun scripts/documents/suggestions.ts counts <fit.json>     (answers and undos, for box 6's measure)
//
// The answers sit in the Job's Drafts folder (drafts/job-30/suggestions.outcomes.json),
// committed with the data, so a rebuild, reload or send keeps them. A note from
// the job seeker becomes a Fact only through a Read-back (D6): this file only holds it.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { DRAFTS_DIR, draftTarget, draftsFolder } from "../data-dir";
import type { FitCheckEntry } from "./log";

export const MOVES = ["Reframe", "Reorder", "Add proof", "Cut", "Leave"] as const;
export const SOURCES = { fact: "✅ from your Facts", told: "📝 from what you told me", inferred: "💭 my reading between the lines" } as const;

// One version of a better line (D12). `fact`: cites confirmed Facts only.
// `told`: rests on what the job seeker said (basis: their words and date).
// `inferred`: Claude's reading between the lines (basis: the reasoning).
// A told or inferred version becomes `fact` once a Read-back confirms its Facts.
export interface Variant {
  text: string;
  source: keyof typeof SOURCES;
  facts: number[];
  basis?: string;
  rests?: number[]; // the draft (unconfirmed) Facts it rests on, checked in the page (D15)
}

// A draft Fact checked inside the page (D15): `own` when it keeps the job
// seeker's own words, so it confirms with the others in one press (D18);
// otherwise it is reworded or inferred and asks for a check of its own.
export interface Check {
  id: number;
  own: boolean;
}

export interface Suggestion {
  id: string; // "s1", "s2", ... stable across rebuilds
  requirement: string; // the Job's line, word for word: one of the Fit check's requirements; "" for a note of the job seeker's own
  asked?: string; // the job seeker's own note on the line (D14), word for word, when it started this Suggestion
  line: string; // the printed Resume line it is about, word for word (either version's wording)
  why: string; // one plain sentence on why the line falls short (D9)
  means: string; // what the Job's line asks underneath its words (D8, D11)
  said?: string; // what the job seeker said that bears on it, with its date; left out when nothing does
  move: (typeof MOVES)[number]; // the move a professional would make
  pro: string; // that move in one sentence, for this line
  rec: "change" | "leave"; // Claude's recommendation
  needs: string[]; // job-needs tally codes the Job's line belongs to, for the posting counts
  variants?: Variant[]; // 2-3 versions of a better line (D12)
  best?: number; // Claude's pick among the versions, pre-picked on the page (D16); 0 when left out
}

export type Answer = "versions" | "fine" | "did" | "untrue" | "pick" | "confirm" | "undo";
// A reaction to one version (D19): kept or dropped with reasons, or edited by the
// job seeker. It leaves the note's state as it is; Claude writes the next versions from it.
export type Reaction = "keep" | "drop" | "edit";
export const REASONS = ["not true", "too vague", "too long", "sounds inflated", "wrong emphasis"] as const;
export type SuggestionState = "open" | "asked" | "fine" | "untrue" | "picked" | "confirmed" | "undone";
export interface Entry {
  state: SuggestionState;
  variant?: number; // the picked version, from 0
  history: { answer: Answer | Reaction | "yes" | "no"; at: string; variant?: number; note?: string; reasons?: string[]; text?: string }[];
}
export interface StateFile {
  suggestions: Record<string, Entry>;
  gaps: { requirement: string; note: string; at: string }[];
}

export const statePath = (applicationId: number, root = DRAFTS_DIR) => join(draftsFolder(draftTarget("job", applicationId), root), "suggestions.outcomes.json");
export const emptyState = (): StateFile => ({ suggestions: {}, gaps: [] });
// Answers given before D13 (yes, no) read as asked and fine.
const OLD: Record<string, SuggestionState> = { yes: "asked", no: "fine" };
export function loadState(path: string): StateFile {
  if (!existsSync(path)) return emptyState();
  const s = JSON.parse(readFileSync(path, "utf8")) as StateFile;
  for (const e of Object.values(s.suggestions)) e.state = OLD[e.state] ?? e.state;
  return s;
}
export const stateOf = (s: StateFile, id: string): SuggestionState => s.suggestions[id]?.state ?? "open";
export const pickedOf = (s: StateFile, id: string): number | undefined => s.suggestions[id]?.variant;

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
    if (s.asked ? s.requirement && !reqs.has(s.requirement) : !reqs.has(s.requirement)) out.push(`${s.id}: "${s.requirement}" is not a requirement of this Fit check`);
    if (!lines.has(s.line)) out.push(`${s.id}: the line "${s.line.slice(0, 60)}" is not printed on this Resume`);
    for (const k of ["why", "means", "pro"] as const) if (!s[k]?.trim()) out.push(`${s.id}: no ${k}`);
    if (!MOVES.includes(s.move)) out.push(`${s.id}: move must be one of ${MOVES.join(", ")}`);
    if (s.rec !== "change" && s.rec !== "leave") out.push(`${s.id}: rec must be change or leave`);
    (s.variants ?? []).forEach((v, i) => {
      const at = `${s.id} version ${i + 1}`;
      if (!(v.source in SOURCES)) out.push(`${at}: source must be fact, told or inferred`);
      if (!v.text?.trim()) out.push(`${at}: no text`);
      if (v.source === "fact" && !v.facts.length) out.push(`${at}: a version from your Facts must cite them (D8)`);
      if (v.source !== "fact" && !v.basis?.trim()) out.push(`${at}: a ${v.source} version says what it rests on (D12)`);
    });
  }
  return out;
}

// Versions said to come from Facts may cite only confirmed ones (D8, D12).
export function unconfirmedDraftFacts(suggestions: Suggestion[], confirmed: Set<number>): string[] {
  return suggestions.flatMap((s) => (s.variants ?? []).flatMap((v, i) => (v.source === "fact" ? v.facts.filter((id) => !confirmed.has(id)).map((id) => `${s.id} version ${i + 1}: Fact ${id} is not a confirmed Fact`) : [])));
}

// Which answers each state takes (D13). A version can be picked whenever the
// note has versions; confirm needs a picked version from confirmed Facts.
const NEXT: Record<SuggestionState, Partial<Record<Answer, SuggestionState>>> = {
  open: { versions: "asked", did: "asked", fine: "fine", untrue: "untrue", pick: "picked", confirm: "confirmed" },
  asked: { versions: "asked", did: "asked", fine: "fine", untrue: "untrue", pick: "picked", confirm: "confirmed" },
  fine: { versions: "asked", did: "asked", pick: "picked", confirm: "confirmed" },
  untrue: { versions: "asked", did: "asked" },
  picked: { pick: "picked", confirm: "confirmed", undo: "undone", fine: "fine", did: "asked" },
  confirmed: { undo: "undone", pick: "picked", confirm: "confirmed" }, // switching to another version keeps nothing extra: the original stays until Approve
  undone: { pick: "picked", versions: "asked", did: "asked", fine: "fine", confirm: "confirmed" },
};
export function answer(state: StateFile, s: Suggestion, a: Answer, at: string, extra: { variant?: number; note?: string } = {}): StateFile {
  const from = stateOf(state, s.id);
  const to = NEXT[from][a];
  if (!to) throw new Error(`${s.id} is ${from}: it takes ${Object.keys(NEXT[from]).join(", ")}, not ${a}`);
  const prev = state.suggestions[s.id];
  let variant = prev?.variant;
  if (a === "pick" || (a === "confirm" && from !== "picked" && extra.variant != null) || (a === "confirm" && from === "open")) {
    if (extra.variant == null || !s.variants?.[extra.variant]) throw new Error(`${s.id} has no version ${(extra.variant ?? -1) + 1}`);
    variant = extra.variant;
  }
  if (a === "confirm") {
    const v = variant != null ? s.variants?.[variant] : undefined;
    if (!v) throw new Error(`${s.id} has no picked version to confirm`);
    if (v.source !== "fact") throw new Error(`${s.id}: version ${variant! + 1} rests on ${v.source === "told" ? "what you told me" : "my reading"}; it needs your Read-back before it can be confirmed (D12)`);
  }
  if (a === "did" && !extra.note?.trim()) throw new Error("a note needs what the job seeker did");
  const h = { answer: a, at, ...(a === "pick" ? { variant } : {}), ...(extra.note ? { note: extra.note.trim() } : {}) };
  return { ...state, suggestions: { ...state.suggestions, [s.id]: { state: to, ...(variant != null ? { variant } : {}), history: [...(prev?.history ?? []), h] } } };
}

export function react(state: StateFile, s: Suggestion, r: Reaction, at: string, extra: { variant: number; reasons?: string[]; note?: string; text?: string }): StateFile {
  if (!s.variants?.[extra.variant]) throw new Error(`${s.id} has no version ${extra.variant + 1}`);
  if (r === "edit" && !extra.text?.trim()) throw new Error("an edit needs the edited text");
  const bad = (extra.reasons ?? []).filter((x) => !(REASONS as readonly string[]).includes(x));
  if (bad.length) throw new Error(`unknown reason: ${bad.join(", ")}`);
  const prev = state.suggestions[s.id] ?? { state: "open" as SuggestionState, history: [] };
  const h = { answer: r, at, variant: extra.variant, ...(extra.reasons?.length ? { reasons: extra.reasons } : {}), ...(extra.note?.trim() ? { note: extra.note.trim() } : {}), ...(extra.text?.trim() ? { text: extra.text.trim() } : {}) };
  return { ...state, suggestions: { ...state.suggestions, [s.id]: { ...prev, history: [...prev.history, h] } } };
}

// The job seeker's latest reaction to each version of a note.
export function reactionsOf(state: StateFile, id: string): Record<number, { answer: Reaction; reasons?: string[]; note?: string; text?: string }> {
  const out: Record<number, { answer: Reaction; reasons?: string[]; note?: string; text?: string }> = {};
  for (const h of state.suggestions[id]?.history ?? []) if ((h.answer === "keep" || h.answer === "drop" || h.answer === "edit") && h.variant != null) out[h.variant] = { answer: h.answer, reasons: h.reasons, note: h.note, text: h.text };
  return out;
}

export function addGapNote(state: StateFile, fitCheck: FitCheckEntry[], requirement: string, note: string, at: string): StateFile {
  if (!fitCheck.some((e) => e.requirement === requirement && e.verdict === "gap")) throw new Error(`"${requirement}" is not a Gap of this Fit check`);
  if (!note.trim()) throw new Error("a Gap note needs what the job seeker did");
  return { ...state, gaps: [...state.gaps, { requirement, note: note.trim(), at }] };
}

// Box 6's measure: how many notes were answered, how, and how many undone.
export function counts(state: StateFile): Record<SuggestionState | "answered" | "undoes" | "gapNotes", number> {
  const all = Object.values(state.suggestions);
  const n = (st: SuggestionState) => all.filter((x) => x.state === st).length;
  return {
    answered: all.length, open: 0, asked: n("asked"), fine: n("fine"), untrue: n("untrue"), picked: n("picked"), confirmed: n("confirmed"), undone: n("undone"),
    undoes: all.filter((x) => x.history.some((h) => h.answer === "undo")).length, gapNotes: state.gaps.length,
  };
}

// "ownership 19 of 27 postings": how many saved postings ask each need.
export function postingCounts(needs: string[], tally: { postings: number; onList: { need: string; count: number }[]; rare: { need: string; count: number }[]; dropped?: { need: string; count: number }[] }): string {
  const by = new Map([...tally.onList, ...tally.rare, ...(tally.dropped ?? [])].map((c) => [c.need, c.count]));
  return needs.map((n) => `${n} ${by.get(n) ?? 0} of ${tally.postings}`).join(" · ");
}

if (import.meta.main) {
  const [cmd, fitPath, ...rest] = process.argv.slice(2);
  const usage = () => {
    console.error('Usage: bun scripts/documents/suggestions.ts answer <fit.json> <id> versions|fine|untrue|confirm|undo | answer <fit.json> <id> did "<note>" | answer <fit.json> <id> pick <n> | gap <fit.json> "<requirement>" "<note>" | counts <fit.json>');
    process.exit(1);
  };
  if (!fitPath) usage();
  const fit = JSON.parse(readFileSync(fitPath, "utf8")) as { applicationId: number; fitCheck: FitCheckEntry[]; suggestions?: Suggestion[] };
  const path = statePath(fit.applicationId);
  mkdirSync(dirname(path), { recursive: true });
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  if (cmd === "answer" && rest.length >= 2) {
    const s = (fit.suggestions ?? []).find((x) => x.id === rest[0]);
    if (!s) throw new Error(`no Suggestion ${rest[0]} in ${fitPath}`);
    const a = rest[1] as Answer;
    const extra = a === "pick" || (a === "confirm" && rest[2]) ? { variant: Number(rest[2]) - 1 } : a === "did" ? { note: rest[2] } : {};
    const next = answer(loadState(path), s, a, now, extra);
    writeFileSync(path, JSON.stringify(next, null, 2) + "\n");
    console.log(`${s.id}: ${stateOf(next, s.id)}${pickedOf(next, s.id) != null ? `, version ${pickedOf(next, s.id)! + 1}` : ""}`);
  } else if (cmd === "react" && rest.length >= 3) {
    const s = (fit.suggestions ?? []).find((x) => x.id === rest[0]);
    if (!s) throw new Error(`no Suggestion ${rest[0]} in ${fitPath}`);
    const r = rest[1] as Reaction, variant = Number(rest[2]) - 1;
    const extra = r === "edit" ? { variant, text: rest[3] } : { variant, reasons: rest[3] ? rest[3].split(",").map((x) => x.trim()).filter(Boolean) : [], note: rest[4] };
    writeFileSync(path, JSON.stringify(react(loadState(path), s, r, now, extra), null, 2) + "\n");
    console.log(`${s.id} version ${variant + 1}: ${r}`);
  } else if (cmd === "gap" && rest.length === 2) {
    writeFileSync(path, JSON.stringify(addGapNote(loadState(path), fit.fitCheck, rest[0], rest[1], now), null, 2) + "\n");
    console.log(`Gap note kept for a Read-back: ${rest[0]}`);
  } else if (cmd === "counts") {
    console.log(JSON.stringify(counts(loadState(path))));
  } else usage();
}
