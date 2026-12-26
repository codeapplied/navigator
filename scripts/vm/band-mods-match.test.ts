// The band mods share names across plugins that no import can tie (#1319, #1336): parking-band opens the
// other two mods' panes by id and reads their values by key, and Claude Code's test kit applies neither
// the "a pane is its opener's drawing" rule nor cross-plugin reads. This reads each mod's source and
// fails when one side is renamed and the other isn't.
import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

import { LOST_MS } from "../../plugins/whats-waiting/hooks/report";

const src = (p: string) => readFileSync(new URL(`../../plugins/${p}`, import.meta.url), "utf8");
const band = src("parking-band/hooks/register.tsx");
const tray = src("catch-tray/hooks/register.tsx");
const wait = src("whats-waiting/hooks/register.tsx");

const pane = (code: string, name: string) => {
  const m = code.match(new RegExp(`const ${name} = \\{ id: '([^']+)', title: ("[^"]+"|'[^']+')`));
  if (!m) throw new Error(`no ${name} pane in the source`);
  return { id: m[1], title: m[2]!.slice(1, -1) };
};

test("parking-band opens the Catches and What's waiting panes by the ids and titles their owners draw", () => {
  expect(pane(band, "TRAY_PANE")).toEqual(pane(tray, "TRAY_PANE"));
  expect(pane(band, "WAIT_PANE")).toEqual(pane(wait, "WAITING_PANE"));
});

test("the owners' pane hooks hear a pane parking-band opened (plugin '*', #1336: it drew blank)", () => {
  expect(tray).toContain("{ component: 'Pane', requestId: TRAY_PANE.id, plugin: '*' }");
  expect(wait).toContain("{ component: 'Pane', requestId: WAITING_PANE.id, plugin: '*' }");
});

test("every value parking-band reads from the other two is declared in its owner's contract", () => {
  const refs = [...band.matchAll(/\{ plugin: ['"](catch-tray|whats-waiting)['"], key: ['"]([A-Za-z0-9_]+)['"]/g)].map((m) => [m[1]!, m[2]!]);
  // Every mention of the two mods is one of these reads: a read in another spelling fails here, never slips by.
  expect(refs.length).toBe((band.match(/plugin: ['"](catch-tray|whats-waiting)['"]/g) ?? []).length);
  expect(refs.length).toBeGreaterThanOrEqual(5);
  for (const [plugin, key] of refs) {
    const contract = src(`${plugin}/types/index.d.ts`);
    expect(contract, `${plugin}.${key}`).toMatch(new RegExp(`^\\s+${key}: `, "m"));
  }
});

test("parking-band's 'checking…' timeout is whats-waiting's LOST_MS", () => {
  const m = band.match(/const HELPER_LOST_MS = ([\d_ *]+)\n/);
  expect(m).not.toBeNull();
  expect(eval(m![1]!.replaceAll("_", ""))).toBe(LOST_MS);
});
