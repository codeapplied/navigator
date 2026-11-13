// The decision log (#822): one line for every call Claude makes alone under
// docs/agents/decision-rights.md, so the job seeker can read what was decided
// without them and undo it, and #824's digest can read it. The file lives in
// the data folder; each add commits and pushes it with the data snapshot, since
// the end-of-turn hook only fires when a database changed.
//
// Each call may name its kind (scripts/relay/ask.ts's KINDS, the rows of decision-rights.md), so the digest
// can count by row and an override lands on the row it was made under (#898). A row the job seeker overrode
// OVERRIDES_TO_DEMOTE times in DEMOTE_DAYS moves to ask-me: the parent asks them instead of deciding, and a child
// refuses that kind sent down as the parent's own call (authority.ts).
//
// Run: bun scripts/decision-log.ts add [--kind <kind>] "<what was decided>" "<how to undo it>"
//      bun scripts/decision-log.ts override <kind> "<what the job seeker changed>"
//      bun scripts/decision-log.ts restore <kind>         the job seeker's "move <kind> back": its overrides so far stop counting
//      bun scripts/decision-log.ts list [--days N]
//      bun scripts/decision-log.ts digest [--days N]      the calls made alone, by row, with undos and overrides
//      bun scripts/decision-log.ts demoted                the kinds that moved to ask-me, one per line

import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "./data-dir";
import { snapshot } from "./data-snapshot";
import { KINDS } from "./relay/ask";

export const LOG = join(DATA_DIR, "decision-log.md");
const HEADER = "# Decision log\n\nEvery call Claude made alone, newest last (navigator #822, `docs/agents/decision-rights.md`). Undo one by its undo step; tell Claude when a call was wrong.\n\n";
const IST = 5.5 * 3_600_000;

export const OVERRIDES_TO_DEMOTE = 2;
export const DEMOTE_DAYS = 14;
export const OVERRIDE_UNDO = "the job seeker's own call";

export interface Entry { at: Date; chat: string; what: string; undo: string; kind?: string; override?: boolean; restore?: boolean }

const one = (s: string) => s.replace(/\s+/g, " ").replace(/·/g, "-").trim();

export function line(e: Entry): string {
  const ist = new Date(e.at.getTime() + IST).toISOString().slice(0, 16).replace("T", " ");
  return `- ${ist} IST · chat ${e.chat.slice(0, 8)} · ${e.kind ? `kind ${e.kind} · ` : ""}${e.override ? "override: " : e.restore ? "restore: " : ""}${one(e.what)} · undo: ${one(e.undo)}\n`;
}

export function add(e: Entry, file = LOG): string {
  if (!one(e.what) || !one(e.undo)) throw new Error("decision-log: both what was decided and how to undo it are needed");
  if (e.kind !== undefined && !KINDS[e.kind]) throw new Error(`decision-log: unknown kind "${e.kind}": one of ${Object.keys(KINDS).join(", ")}`);
  if (e.override && !e.kind) throw new Error("decision-log: an override names the kind of call it overrode");
  if (e.restore && !e.kind) throw new Error("decision-log: a restore names the row it moves back");
  if (!existsSync(file)) writeFileSync(file, HEADER);
  const l = line(e);
  appendFileSync(file, l);
  return l;
}

// Entries at or after `since`, parsed back from their lines.
export function entries(text: string, since = 0): string[] {
  return text.split("\n").filter((l) => {
    const m = /^- (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) IST · /.exec(l);
    return m !== null && Date.parse(`${m[1].replace(" ", "T")}:00+05:30`) >= since;
  });
}

export interface Parsed { at: number; chat: string; kind: string | null; override: boolean; restore: boolean; what: string; undo: string }
export function parse(l: string): Parsed | null {
  const m = /^- (\d{4}-\d{2}-\d{2} \d{2}:\d{2}) IST · chat (\S+) · (?:kind (\S+) · )?(override: |restore: )?(.*) · undo: (.*)$/.exec(l);
  if (!m) return null;
  return { at: Date.parse(`${m[1].replace(" ", "T")}:00+05:30`), chat: m[2], kind: m[3] ?? null, override: m[4] === "override: ", restore: m[4] === "restore: ", what: m[5], undo: m[6] };
}

// The kinds the job seeker overrode often enough to move to ask-me. Their "move <row> back" (a restore line)
// clears the row's count: only overrides after it count again.
export function demoted(text: string, now = Date.now()): string[] {
  const n = new Map<string, number>();
  for (const l of entries(text, now - DEMOTE_DAYS * 86_400_000)) {
    const p = parse(l);
    if (p?.restore && p.kind) n.delete(p.kind);
    if (p?.override && p.kind) n.set(p.kind, (n.get(p.kind) ?? 0) + 1);
  }
  return [...n].filter(([, c]) => c >= OVERRIDES_TO_DEMOTE).map(([k]) => k).sort();
}
export const demotedNow = (file = LOG) => { try { return demoted(readFileSync(file, "utf8")); } catch { return []; } };

// The digest the parent shows the job seeker: every call made without them since `since`, by row, each with its
// undo, then the overrides, then the rows that moved to ask-me.
export function digest(text: string, since: number, now = Date.now()): string[] {
  const ps = entries(text, since).map(parse).filter((p): p is Parsed => p !== null);
  const calls = ps.filter((p) => !p.override && !p.restore), overrides = ps.filter((p) => p.override);
  if (!ps.length) return ["No calls made without you in this window."];
  const ist = (ms: number) => new Date(ms + IST).toISOString().slice(5, 16).replace("T", " ");
  const rowOf = (k: string | null) => (k ? `${k} (${KINDS[k]?.right ?? "?"})` : "no kind named");
  const out = ["| Row | Calls | Overridden |", "|---|---|---|"];
  const keys = [...new Set(ps.map((p) => p.kind))];
  for (const k of keys) out.push(`| ${rowOf(k)} | ${calls.filter((p) => p.kind === k).length} | ${overrides.filter((p) => p.kind === k).length} |`);
  out.push("", "| When (IST) | Row | Decided | Undo |", "|---|---|---|---|");
  for (const p of calls) out.push(`| ${ist(p.at)} | ${p.kind ?? "-"} | ${p.what.replace(/\|/g, "/")} | ${p.undo.replace(/\|/g, "/")} |`);
  if (overrides.length) {
    out.push("", "| When (IST) | Row | You changed |", "|---|---|---|");
    for (const p of overrides) out.push(`| ${ist(p.at)} | ${p.kind} | ${p.what.replace(/\|/g, "/")} |`);
  }
  const d = demoted(text, now);
  out.push("", d.length ? `Moved to ask-me (${OVERRIDES_TO_DEMOTE}+ overrides in ${DEMOTE_DAYS} days): ${d.join(", ")}. The parent asks you these now; say "move <row> back" to undo (\`decision-log.ts restore <row>\`).` : "No row moved to ask-me.");
  return out;
}

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  const chat = process.env.CLAUDE_CODE_SESSION_ID ?? "unknown";
  const save = (e: Entry) => {
    process.stdout.write(add(e));
    const r = snapshot();
    console.log(r.commit ? `saved: data commit ${r.commit}${r.pushed ? ", pushed" : ""}` : "saved");
  };
  const ki = rest.indexOf("--kind");
  const kind = ki >= 0 ? rest[ki + 1] : undefined;
  const args = ki >= 0 ? rest.filter((_, i) => i !== ki && i !== ki + 1) : rest;
  if (cmd === "add" && args.length === 2) {
    save({ at: new Date(), chat, what: args[0], undo: args[1], kind });
  } else if (cmd === "override" && rest.length === 2) {
    save({ at: new Date(), chat, kind: rest[0], what: rest[1], undo: OVERRIDE_UNDO, override: true });
  } else if (cmd === "restore" && rest.length === 1) {
    save({ at: new Date(), chat, kind: rest[0], what: `the job seeker moved ${rest[0]} back from ask-me`, undo: OVERRIDE_UNDO, restore: true });
  } else if (cmd === "digest") {
    const di = rest.indexOf("--days");
    const since = Date.now() - Number(di >= 0 ? rest[di + 1] : 1) * 86_400_000;
    for (const l of digest(existsSync(LOG) ? readFileSync(LOG, "utf8") : "", since)) console.log(l);
  } else if (cmd === "demoted") {
    for (const k of demotedNow()) console.log(k);
  } else if (cmd === "list") {
    const di = rest.indexOf("--days");
    const since = di >= 0 ? Date.now() - Number(rest[di + 1]) * 86_400_000 : 0;
    if (existsSync(LOG)) for (const l of entries(readFileSync(LOG, "utf8"), since)) console.log(l);
  } else {
    console.error('usage: bun scripts/decision-log.ts add [--kind <kind>] "<what was decided>" "<how to undo it>"\n       bun scripts/decision-log.ts override <kind> "<what the job seeker changed>"\n       bun scripts/decision-log.ts restore <kind>\n       bun scripts/decision-log.ts list|digest [--days N] | demoted');
    process.exit(2);
  }
}
