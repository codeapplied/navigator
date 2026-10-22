import { test, expect } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { diskWarnings, trashItems, MIN_FREE, MAX_TRASH } from "./disk-space";

const GB = 1024 ** 3;

test("plenty of free space and a small trash print nothing", () => {
  expect(diskWarnings(42 * GB, [{ name: "tex", bytes: 5 * 1024 ** 2 }])).toEqual([]);
});

test("free space just under 10 GB warns, exactly 10 GB doesn't", () => {
  expect(diskWarnings(MIN_FREE - 1, [])).toHaveLength(1);
  expect(diskWarnings(MIN_FREE - 1, [])[0]).toStartWith("Disk: 10.0 GB free");
  expect(diskWarnings(MIN_FREE, [])).toEqual([]);
});

test("a trash over 5 GB warns with its three biggest items, biggest first", () => {
  const trash = [
    { name: "small", bytes: 1 * GB },
    { name: ".venv", bytes: 5.9 * GB },
    { name: "issue-97", bytes: 6 * GB },
    { name: ".venv_2", bytes: 5.8 * GB },
  ];
  const [line] = diskWarnings(42 * GB, trash);
  expect(line).toStartWith("Trash: 18.7 GB, over 5.0 GB; biggest: issue-97 6.0 GB, .venv 5.9 GB, .venv_2 5.8 GB →");
  expect(diskWarnings(42 * GB, [{ name: "x", bytes: MAX_TRASH }])).toEqual([]);
});

test("both limits crossed give two lines, disk first", () => {
  const lines = diskWarnings(1 * GB, [{ name: "big", bytes: 6 * GB }]);
  expect(lines.map((l) => l.split(":")[0])).toEqual(["Disk", "Trash"]);
});

test("trash items are read per entry, hidden ones included", () => {
  const dir = mkdtempSync(join(tmpdir(), "trash-"));
  mkdirSync(join(dir, ".venv"));
  writeFileSync(join(dir, ".venv", "a"), Buffer.alloc(64 * 1024));
  writeFileSync(join(dir, "note.txt"), "x");
  const items = trashItems(dir);
  expect(items.map((i) => i.name).sort()).toEqual([".venv", "note.txt"]);
  expect(items.find((i) => i.name === ".venv")!.bytes).toBeGreaterThanOrEqual(64 * 1024);
});

test("a missing or empty trash reads as no items", () => {
  expect(trashItems(join(tmpdir(), "no-such-trash-214"))).toEqual([]);
  expect(trashItems(mkdtempSync(join(tmpdir(), "trash-")))).toEqual([]);
});

test("low disk lists the 🧹 removable worktrees, biggest first; plenty of space or none saved lists nothing", () => {
  const wts = [{ name: "claude-wt/issue-320", bytes: 1024 ** 2 }, { name: "issue-429", bytes: 242 * 1024 ** 2 }];
  const lines = diskWarnings(1 * GB, [], wts);
  expect(lines[1]).toStartWith("Worktrees 🧹 removable, biggest first: issue-429 242 MB, claude-wt/issue-320 1 MB →");
  expect(diskWarnings(42 * GB, [], wts)).toEqual([]);
  expect(diskWarnings(1 * GB, [])).toHaveLength(1);
});
