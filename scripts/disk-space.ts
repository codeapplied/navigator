// Warns before the VM's disk fills (#214): free space under 10 GB, or the trash
// over 5 GB, with the biggest trash items. Prints nothing when both are fine,
// so the start-of-chat hook stays quiet. GB here is df -h's G (1024^3 bytes).
//
// Inside the sandbox a tool can't hard-link from its cache, so it copies: uv
// copied 6 GB per worktree until #195, and the copies filled the disk.
//
// When free space is low it also lists the 🧹 removable worktrees, read from the worktree
// refresh's saved rows (scripts/vm/worktrees.ts, #547); none saved yet, none listed.
//
// Run: bun scripts/disk-space.ts

import { readdirSync, statfsSync } from "node:fs";
import { savedRows, size } from "./vm/worktrees";

export interface TrashItem { name: string; bytes: number }
export interface Removable { name: string; bytes: number | null }

const GB = 1024 ** 3;
export const MIN_FREE = 10 * GB;
export const MAX_TRASH = 5 * GB;
const SHOW_ITEMS = 3;
export const TRASH = "/home/joy/.local/share/Trash/files";

const gb = (b: number) => `${(b / GB).toFixed(1)} GB`;

// removable: the 🧹 worktrees of the last worktree refresh (#547), listed when the disk is low.
export function diskWarnings(freeBytes: number, trash: TrashItem[], removable: Removable[] = []): string[] {
  const out: string[] = [];
  if (freeBytes < MIN_FREE) {
    out.push(`Disk: ${gb(freeBytes)} free, under ${gb(MIN_FREE)} → find what grew: docs/vm-setup.md, Disk space`);
    const wts = [...removable].sort((a, b) => (b.bytes ?? 0) - (a.bytes ?? 0));
    if (wts.length) out.push(`Worktrees 🧹 removable, biggest first: ${wts.map((w) => `${w.name} ${size(w.bytes)}`).join(", ")} → Claude removes them on the job seeker's yes`);
  }
  const total = trash.reduce((s, t) => s + t.bytes, 0);
  if (total > MAX_TRASH) {
    const top = [...trash].sort((a, b) => b.bytes - a.bytes).slice(0, SHOW_ITEMS);
    out.push(`Trash: ${gb(total)}, over ${gb(MAX_TRASH)}; biggest: ${top.map((t) => `${t.name} ${gb(t.bytes)}`).join(", ")} → Claude empties them on the job seeker's yes`);
  }
  return out;
}

// One item per entry in the trash's files/ folder, hidden ones included.
export function trashItems(dir: string): TrashItem[] {
  let names: string[];
  try { names = readdirSync(dir); } catch { return []; }
  if (names.length === 0) return [];
  const du = Bun.spawnSync(["du", "-s", "-B1", "--", ...names], { cwd: dir });
  return du.stdout.toString().trim().split("\n").filter(Boolean).map((line) => {
    const [bytes, ...name] = line.split("\t");
    return { name: name.join("\t"), bytes: Number(bytes) };
  });
}

if (import.meta.main) {
  const fs = statfsSync("/");
  for (const line of diskWarnings(fs.bavail * fs.bsize, trashItems(TRASH), savedRows().filter((r) => r.removable))) console.log(line);
}
