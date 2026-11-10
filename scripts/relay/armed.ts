// The wait marker (#880, parent #860): wait.ts writes its pid to one file per Question while it runs, and ask.ts
// post reads it, so a chat that skipped the background wait (#871's Q-871-5 sat 35 min) is refused a second
// Question and the Stop check can flag it. A marker whose pid is gone counts as no wait.

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";

const dir = () => process.env.RELAY_ARMED_DIR ?? `${homedir()}/.cache/relay-wait`;
const file = (q: string) => `${dir()}/${q}.pid`;

export function arm(q: string, pid = process.pid): void {
  mkdirSync(dir(), { recursive: true });
  writeFileSync(file(q), String(pid));
}

export function disarm(q: string): void {
  rmSync(file(q), { force: true });
}

// True while a wait for q is running: its marker is there and its pid is alive.
export function isArmed(q: string): boolean {
  let pid: number;
  try { pid = Number(readFileSync(file(q), "utf8")); } catch { return false; }
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === "EPERM"; }
}

export const waitCommand = (issue: number, q: string) => `bun /home/joy/navigator/scripts/relay/wait.ts ${issue} ${q}`;
