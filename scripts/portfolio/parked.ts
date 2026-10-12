// Items the job seeker has put on hold until an issue closes, listed in
// inbox/.parked, one per line: what, then the issue it waits on.
//
//   inbox/elocity/workFiles/pipedrive.db #88    an inbox file, or a folder and everything in it
//   open_question 94 #88                        an open question in portfolio.db
//
// Lines starting with # are comments. inbox-status and pending report a parked
// item as "parked #<issue>" instead of as waiting; whoever reads their output
// checks the issue, and once it is closed the line comes out of the file.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const PARKED_FILE = ".parked";

export interface Parked {
  item: string;
  issue: number;
}

export function readParked(inboxDir: string): Parked[] {
  const path = join(inboxDir, PARKED_FILE);
  if (!existsSync(path)) return [];
  const out: Parked[] = [];
  for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = line.match(/^(.+?)\s+#(\d+)$/);
    if (!m) throw new Error(`${PARKED_FILE}: "${line}" is not "<item> #<issue>"`);
    out.push({ item: m[1].replace(/\/+$/, ""), issue: Number(m[2]) });
  }
  return out;
}

// The issue an inbox path (inbox/...) waits on: an exact match, or a parked folder holding it.
export function parkedPath(parked: Parked[], path: string): number | undefined {
  return parked.find((p) => path === p.item || path.startsWith(p.item + "/"))?.issue;
}

export function parkedOpenQuestion(parked: Parked[], id: number): number | undefined {
  return parked.find((p) => p.item === `open_question ${id}`)?.issue;
}
