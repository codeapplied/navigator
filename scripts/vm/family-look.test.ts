import { test, expect, describe } from "bun:test";
import { assign, contrast, looks, OVERFLOW, PALETTE, rgb, simulate, to256, type PaneIn } from "./family-look.ts";

// Launch records as tmux holds them: a build pane's start command (issue-window.sh open, #873) and a
// chat pane's (yaarjoy-claude-pane, #615).
const build = (pane: string, parent: string, n: number): PaneIn =>
  ({ pane, command: `CLAUDE_PANE=1 NAVI_PARENT=${parent} NAVI_LAUNCH=x bash -lc '/home/joy/navigator/scripts/vm/issue-window.sh run ${n} slug opus'` });
const chat = (pane: string, from: string, n: number): PaneIn =>
  ({ pane, command: `CLAUDE_PANE=1 CLAUDE_FROM=${from} NAVI_LAUNCH=y bash -lc 'family-launch.sh claude --name ${n}-x "issue ${n}"; exec bash -l'` });
const root = (pane: string, tab: string): PaneIn => ({ pane, command: "", tab });

describe("an A→B→C→D family", () => {
  const ls = looks([root("%1", "main·issue-848"), build("%4", "%1", 890), chat("%7", "%4", 898), build("%9", "%7", 899)]);
  const at = (p: string) => ls.find((l) => l.pane === p)!;

  test("every pane shares the root's colour and shape", () => {
    for (const l of ls) {
      expect(l.root).toBe("%1");
      expect(l.hue).toEqual(PALETTE[0]);
    }
  });
  test("generations count down the line", () => {
    expect(ls.map((l) => l.generation)).toEqual([1, 2, 3, 4]);
  });
  test("each label names the pane and its opener", () => {
    expect(at("%1").label).toBe("◆ #848 main");
    expect(at("%4").label).toBe("◆ #890 build ← #848");
    expect(at("%7").label).toBe("◆ #898 build ← #890");
    expect(at("%9").label).toBe("◆ #899 build ← #898");
  });
});

test("a second family gets the next colour and shape", () => {
  const ls = looks([root("%1", "main·issue-848"), build("%2", "%1", 890), root("%3", "main·issue-741"), build("%5", "%3", 755)]);
  expect(ls.find((l) => l.pane === "%5")!.hue).toEqual(PALETTE[1]);
  expect(ls.find((l) => l.pane === "%5")!.label).toBe("▲ #755 build ← #741");
});

test("an opener whose pane closed starts its own family and says so", () => {
  const [l] = looks([build("%8", "%3", 890)]);
  expect(l.root).toBe("%8");
  expect(l.gone).toBe("%3");
  expect(l.label).toBe("◆ #890 build ← %3 closed");
});

test("a 5th family and later get the grey overflow", () => {
  const ls = looks(Array.from({ length: 6 }, (_, i) => root(`%${i}`, `main·issue-${100 + i}`)));
  expect(ls[4].hue).toEqual(OVERFLOW);
  expect(ls[5].hue).toEqual(OVERFLOW);
  expect(ls[4].family).toBe(-1);
});

test("a pane naming itself, or a loop, ends the walk", () => {
  const ls = looks([build("%1", "%2", 1), build("%2", "%1", 2), build("%3", "%3", 3)]);
  expect(ls.every((l) => l.generation <= 2)).toBe(true);
  expect(ls.find((l) => l.pane === "%3")!.generation).toBe(1);
});

test("a chat on no issue is main", () => {
  expect(looks([root("%0", "main·154631")])[0].label).toBe("◆ main");
});

test("colour arithmetic matches known values", () => {
  expect(contrast([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 5);
  expect(to256(rgb("#0072B2")).n).toBe(25);
  expect(to256(rgb("#767676")).n).toBe(243);
  // Pure grey has no hue to lose: every simulation keeps it near grey.
  for (const v of ["protan", "deutan", "tritan"] as const) {
    const g = simulate([128, 128, 128], v);
    expect(Math.max(...g) - Math.min(...g)).toBeLessThan(3);
  }
});

describe("a family keeps its colour", () => {
  test("when a family with a lower pane number closes", () => {
    const before = assign(["%1", "%3"]);
    expect(before).toEqual({ "%1": 0, "%3": 1 });
    expect(assign(["%3"], before)).toEqual({ "%3": 1 });
  });
  test("a new family takes the lowest free colour", () => {
    expect(assign(["%3", "%9"], { "%3": 1 })).toEqual({ "%3": 1, "%9": 0 });
  });
  test("looks use the kept slot", () => {
    const ls = looks([root("%3", "main·issue-741"), build("%5", "%3", 755)], undefined, { "%3": 1 });
    expect(ls.map((l) => l.hue)).toEqual([PALETTE[1], PALETTE[1]]);
  });
  test("only chats and launch records get a look", () => {
    const ls = looks([root("%1", "main·issue-848"), root("%2", "x"), build("%4", "%1", 890)], new Set(["%4"]));
    expect(ls.map((l) => l.pane)).toEqual(["%1", "%4"]);
  });
});
