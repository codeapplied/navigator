// The "This annoys me" button every Lavish page carries (~/.claude/lavish.md, #239).
// One file, read by every page builder: Capture, Resume review, Fit check, Read-back (#685).
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ANNOYS_BLOCK = readFileSync(join(import.meta.dir, "annoys.html"), "utf8");
