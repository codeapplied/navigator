// The decision log (#822): one line for every call Claude makes alone under
// docs/agents/decision-rights.md, so the job seeker can read what was decided
// without them and undo it, and #824's digest can read it. The file lives in
// the data folder; each add commits and pushes it with the data snapshot, since
// the end-of-turn hook only fires when a database changed.
//
// Run: bun scripts/decision-log.ts add "<what was decided>" "<how to undo it>"
//      bun scripts/decision-log.ts list [--days N]

import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DATA_DIR } from "./data-dir";
import { snapshot } from "./data-snapshot";

export const LOG = join(DATA_DIR, "decision-log.md");
const HEADER = "# Decision log\n\nEvery call Claude made alone, newest last (navigator #822, `docs/agents/decision-rights.md`). Undo one by its undo step; tell Claude when a call was wrong.\n\n";
const IST = 5.5 * 3_600_000;

export interface Entry { at: Date; chat: string; what: string; undo: string }

const one = (s: string) => s.replace(/\s+/g, " ").replace(/·/g, "-").trim();

export function line(e: Entry): string {
  const ist = new Date(e.at.getTime() + IST).toISOString().slice(0, 16).replace("T", " ");
  return `- ${ist} IST · chat ${e.chat.slice(0, 8)} · ${one(e.what)} · undo: ${one(e.undo)}\n`;
}

export function add(e: Entry, file = LOG): string {
  if (!one(e.what) || !one(e.undo)) throw new Error("decision-log: both what was decided and how to undo it are needed");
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

if (import.meta.main) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "add" && rest.length === 2) {
    const chat = process.env.CLAUDE_CODE_SESSION_ID ?? "unknown";
    process.stdout.write(add({ at: new Date(), chat, what: rest[0], undo: rest[1] }));
    const r = snapshot();
    console.log(r.commit ? `saved: data commit ${r.commit}${r.pushed ? ", pushed" : ""}` : "saved");
  } else if (cmd === "list") {
    const di = rest.indexOf("--days");
    const since = di >= 0 ? Date.now() - Number(rest[di + 1]) * 86_400_000 : 0;
    if (existsSync(LOG)) for (const l of entries(readFileSync(LOG, "utf8"), since)) console.log(l);
  } else {
    console.error('usage: bun scripts/decision-log.ts add "<what was decided>" "<how to undo it>"\n       bun scripts/decision-log.ts list [--days N]');
    process.exit(2);
  }
}
