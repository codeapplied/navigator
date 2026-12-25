// The live look-book for #890: each way of colouring the pane family, drawn by real tmux on a planted
// family 3 generations deep, so the job seeker picks from what the screen shows, not from a mockup.
//
// The planted panes live in a tmux server of their own (socket navi-890-demo), so no real reader of
// launch records (pane-tree.ts, family.ts, the reconciler, issue-window.sh watch) ever sees them. The
// job seeker's screen reaches it through one tab on the real server, opened by VS Code's + button
// (the `ready: Ctrl+b w` notice, tabs.ts), whose single pane runs the demo server's client.
//
// Run: bun scripts/vm/family-demo.ts start         plant the family, one window per variant, and the notice
//      bun scripts/vm/family-demo.ts show <name>   switch the demo to a variant: today, A, B, C, D, after, test
//      (quiz <spec> runs in the test window's bottom pane: the stopwatch; its times go to
//       ~/.cache/claude-family/stopwatch-890.jsonl)
//      bun scripts/vm/family-demo.ts capture <name> <file>   the whole tab, as the terminal draws it (ANSI)
//      bun scripts/vm/family-demo.ts restart       plant it again, the tab kept open
//      bun scripts/vm/family-demo.ts stop          end both, remove the notice

import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { appendFileSync } from "node:fs";
import { chip, looks, rgb, contrast, shade, STATE_WORDS, type Look, type State } from "./family-look.ts";

const SOCK = "navi-890-demo";
const TAB = "890-colours";
const NOTICES = process.env.NAVI_TABS_DIR ?? join(process.env.HOME ?? "/home/joy", ".cache/navi-tabs");

const run = (args: string[]) => {
  const r = Bun.spawnSync(args, { stdout: "pipe", stderr: "pipe", env: { ...process.env, TMUX: "" } });
  if (r.exitCode !== 0) throw new Error(`${args.join(" ")}: ${r.stderr.toString().trim()}`);
  return r.stdout.toString().trim();
};
const demo = (...a: string[]) => run(["tmux", "-L", SOCK, ...a]);
const esc = (s: string) => s.replaceAll("#", "##");

// The planted family: who opens whom, and each chat's state. Family 1 is three generations deep.
interface Plant { key: string; issue: number | null; tab: string; from: string | null; folder: string; state?: Exclude<State, null> }
const PLANTS: Plant[] = [
  { key: "a", issue: 848, tab: "main·issue-848", from: null, folder: "🏠 main folder · navigator · main" },
  { key: "b", issue: 890, tab: "", from: "a", folder: "🌿 worktree · issue-890-family-colours" },
  { key: "c", issue: 898, tab: "", from: "b", folder: "🌿 worktree · issue-898-brief", state: "waiting" },
  { key: "d", issue: 873, tab: "", from: "a", folder: "🌿 worktree · issue-873-parent-opens", state: "done" },
  { key: "e", issue: 741, tab: "main·issue-741", from: null, folder: "🏠 main folder · navigator · main" },
  { key: "f", issue: 755, tab: "", from: "e", folder: "🌿 worktree · issue-755-mail", state: "crashed" },
];

export const VARIANTS: Record<string, string> = {
  today: "today: folder and branch only, no family",
  A: "A · family colour on the whole border",
  B: "B · coloured chip, depth by shade",
  C: "C · colour means role, shape means family",
  D: "D · bottom bar and strip share the family colour",
  after: "after: B as built, darker each generation, full colour, plain folder words",
  test: "stopwatch: name the pane that opened each one asked",
};
const STOPWATCH = join(process.env.HOME ?? "/home/joy", ".cache/claude-family/stopwatch-890.jsonl");
const ROLE = ["#0072B2", "#D55E00", "#009E73"]; // C: main, build, a build's build
const ink = (bg: string) => (contrast(rgb(bg), [0, 0, 0]) >= contrast(rgb(bg), [255, 255, 255]) ? "#000000" : "#ffffff");

function strip(v: string, l: Look, p: Plant, all: Look[] = []): string {
  const state = p.state ? `  ${STATE_WORDS[p.state]}` : "";
  if (v === "after" || v === "test") return ` ${chip(l, p.state ?? null, all.find((x) => x.pane === l.parent))} · ${esc(p.folder)} `;
  const folder = ` ${esc(p.folder)}`;
  const c = l.hue.hex;
  switch (v) {
    case "today": {
      const kind = p.folder.startsWith("🏠") ? "#6cb6ff" : "#a08850";
      return ` #[fg=${kind}]${esc(p.folder)}#[default] `;
    }
    case "A": return ` #[fg=${c},bold]${esc(l.label)}#[default]${state} ·${folder} `;
    case "B": {
      const bg = shade(c, [0, 0.45, 0.7][Math.min(l.generation, 3) - 1]);
      const [chip, ...rest] = l.label.split(" ← ");
      return ` #[bg=${bg},fg=${ink(bg)},bold] ${esc(chip)} #[default]${rest.length ? esc(` ← ${rest.join(" ← ")}`) : ""}${state} ·${folder} `;
    }
    case "C": {
      const r = ROLE[Math.min(l.generation, 3) - 1];
      return ` #[fg=${r},bold]${esc(l.label)}#[default]${state} ·${folder} `;
    }
    case "D": return ` #[fg=${c},bold]${esc(l.label)}#[default]${state} ·${folder} `;
  }
  throw new Error(`no variant ${v}`);
}

function body(v: string, l: Look, p: Plant, letter?: string): string {
  if (letter) return ["", `        pane ${letter}`].join("\n");
  const lines = [
    `planted pane: no chat runs here (#890 demo)`,
    ``,
    `${l.label}${p.state ? "   " + STATE_WORDS[p.state] : ""}`,
    `family ${l.family + 1} (${l.hue.name}), generation ${l.generation}`,
    ``,
    VARIANTS[v],
  ];
  return lines.join("\n");
}

function plantWindow(v: string, first: boolean) {
  const ids = new Map<string, string>();
  const cmd = (p: Plant, text: string) => {
    const parent = p.from ? `NAVI_PARENT=${ids.get(p.from)} ` : "";
    const work = p.from ? `: issue-window.sh run ${p.issue} demo; ` : "";
    return `${parent}sh -c '${work}printf "%s\\n" "$0"; exec tail -f /dev/null' '${text.replaceAll("'", "")}'`;
  };
  for (const p of PLANTS) {
    const placeholder = "loading";
    const c = cmd(p, placeholder);
    let id: string;
    if (!ids.size) {
      id = first
        ? demo("new-session", "-d", "-P", "-F", "#{pane_id}", "-s", "demo", "-n", v, "-x", "195", "-y", "47", c)
        : demo("new-window", "-d", "-P", "-F", "#{pane_id}", "-t", "demo:", "-n", v, c);
    } else {
      id = demo("split-window", "-d", "-P", "-F", "#{pane_id}", "-t", ids.get("a")!, c);
      demo("select-layout", "-t", ids.get("a")!, "tiled");
    }
    ids.set(p.key, id);
  }
  // Read the family back from the demo server's own launch records, as the real rule will.
  const out = demo("list-panes", "-t", `demo:${v}`, "-F", "#{pane_id}\t#{pane_start_command}");
  const ins = out.split("\n").map((row) => {
    const [pane, ...c] = row.split("\t");
    const p = PLANTS.find((q) => ids.get(q.key) === pane)!;
    return { pane, command: c.join("\t"), tab: p.tab };
  });
  const ls = looks(ins);
  // The stopwatch window: each pane named by a letter in random order; 3 panes with an opener are asked.
  const letters = new Map<string, string>();
  if (v === "test") {
    const abc = "ABCDEF".split("").sort(() => Math.random() - 0.5);
    PLANTS.forEach((p, i) => letters.set(p.key, abc[i]));
  }
  for (const l of ls) {
    const p = PLANTS.find((q) => ids.get(q.key) === l.pane)!;
    demo("set", "-p", "-t", l.pane, "pane-border-format", strip(v, l, p, ls));
    if (v === "A") {
      demo("set", "-p", "-t", l.pane, "pane-border-style", `fg=${l.hue.hex}`);
      demo("set", "-p", "-t", l.pane, "pane-active-border-style", `fg=${l.hue.hex},bold`);
    }
    const keep = ins.find((i) => i.pane === l.pane)!.command.match(/^(NAVI_PARENT=%\d+ )?/)![0];
    const work = p.from ? `: issue-window.sh run ${p.issue} demo; ` : "";
    demo("respawn-pane", "-k", "-t", l.pane, `${keep}sh -c '${work}printf "%s\\n" "$0"; exec tail -f /dev/null' '${body(v, l, p, letters.get(p.key)).replaceAll("'", "")}'`);
  }
  if (v === "test") {
    const asked = PLANTS.filter((p) => p.from).sort(() => Math.random() - 0.5).slice(0, 3);
    // pane:opener letter:opener issue. The first run (2026-11-11) took only a letter; the job seeker typed issue numbers.
    const spec = asked.map((p) => `${letters.get(p.key)}:${letters.get(p.from!)}:${PLANTS.find((q) => q.key === p.from)!.issue}`).join(",");
    const q = demo("split-window", "-d", "-f", "-v", "-l", "7", "-P", "-F", "#{pane_id}", "-t", ids.get("a")!,
      `${process.execPath} ${import.meta.path} quiz ${spec}; exec tail -f /dev/null`);
    demo("set", "-p", "-t", q, "pane-border-format", " ⏱ stopwatch: type here ");
  }
  if (v === "A") demo("set", "-w", "-t", `demo:${v}`, "pane-border-lines", "heavy");
  if (v === "D") {
    const fams = [...new Set(ls.map((l) => l.root))].map((r) => {
      const root = ls.find((l) => l.pane === r)!;
      const n = ls.filter((l) => l.root === r).length;
      return `#[fg=${root.hue.hex},bold]${root.hue.shape} ${esc(root.who)} family (${n})#[default]`;
    });
    demo("set", "-w", "-t", `demo:${v}`, "@families", fams.join("  "));
  }
  demo("select-pane", "-t", ids.get("a")!);
}

function start() {
  if (Bun.spawnSync(["tmux", "-L", SOCK, "has-session", "-t", "demo"], { stderr: "pipe" }).exitCode === 0) throw new Error("the demo is already running: stop it first");
  Object.keys(VARIANTS).forEach((v, i) => plantWindow(v, i === 0));
  setDemoOptions();
  // The one tab on the real server, and its notice; claude-pane-place.sh only moves panes made by new-window.
  run(["tmux", "new-session", "-d", "-s", TAB, "-x", "195", "-y", "48", `CLAUDE_PANE=1 env -u TMUX tmux -L ${SOCK} attach -t demo`]);
  mkdirSync(NOTICES, { recursive: true });
  writeFileSync(join(NOTICES, TAB), "#890 colour demo ready: Ctrl+b w\n");
  console.log(`started: tab ${TAB}, windows ${Object.keys(VARIANTS).join(", ")}`);
}

function setDemoOptions() {
  for (const [o, val] of [
    ["status", "on"], ["mouse", "on"], ["pane-border-status", "top"], ["default-terminal", "tmux-256color"],
    ["status-style", "bg=#e4e4e4,fg=black"], ["status-left-length", "120"], ["status-right-length", "0"], ["status-right", ""],
    ["status-left", "#{?#{@families},#{@families}  ,}#[fg=#767676]click a name:#[default] "],
    ["window-status-format", " #W "], ["window-status-current-format", "#[reverse] #W #[noreverse]"],
  ]) demo("set", "-g", o, val);
  demo("select-window", "-t", "demo:after");
}

// Plant the windows again with the tab kept: a tab the job seeker has open stays open.
function restart() {
  const pane = run(["tmux", "display", "-p", "-t", `=${TAB}:`, "#{pane_id}"]);
  run(["tmux", "set", "-p", "-t", pane, "remain-on-exit", "on"]);
  Bun.spawnSync(["tmux", "-L", SOCK, "kill-server"], { stderr: "pipe", env: { ...process.env, TMUX: "" } });
  Bun.sleepSync(500); // a new server on the same socket fails while the old one is still exiting
  Object.keys(VARIANTS).forEach((v, i) => plantWindow(v, i === 0));
  setDemoOptions();
  run(["tmux", "respawn-pane", "-k", "-t", pane, `CLAUDE_PANE=1 env -u TMUX tmux -L ${SOCK} attach -t demo`]);
  console.log(`restarted: windows ${Object.keys(VARIANTS).join(", ")}`);
}

function stop() {
  Bun.spawnSync(["tmux", "kill-session", "-t", `=${TAB}`], { stderr: "pipe" });
  Bun.spawnSync(["tmux", "-L", SOCK, "kill-server"], { stderr: "pipe", env: { ...process.env, TMUX: "" } });
  const f = join(NOTICES, TAB);
  if (existsSync(f)) rmSync(f);
  console.log("stopped");
}

// The stopwatch (#890 Done when): for each asked pane, the seconds from the question to Enter.
async function quiz(spec: string) {
  const qs = spec.split(",").map((x) => x.split(":"));
  const reader = Bun.stdin.stream().getReader();
  let buf = "";
  const next = async (): Promise<string> => {
    while (!buf.includes("\n")) {
      const { value, done } = await reader.read();
      if (done) return "";
      buf += new TextDecoder().decode(value);
    }
    const i = buf.indexOf("\n");
    const line = buf.slice(0, i);
    buf = buf.slice(i + 1);
    return line.trim().toUpperCase();
  };
  console.log("Stopwatch: for each pane asked, name the chat that opened it: its letter (A-F) or its issue number, then Enter.");
  console.log("Press Enter when ready.");
  await next();
  mkdirSync(join(STOPWATCH, ".."), { recursive: true });
  for (const [pane, want, issue] of qs) {
    process.stdout.write(`Pane ${pane} was opened by which chat?  `);
    const t = performance.now();
    const got = await next();
    const letter = got.replace(/^PANE\s*/, "").trim();
    const right = letter === want || got.replace(/\D/g, "") === issue;
    const seconds = Math.round((performance.now() - t) / 100) / 10;
    appendFileSync(STOPWATCH, JSON.stringify({ at: new Date().toISOString(), pane, want: `${want} or ${issue}`, got, right, seconds }) + "\n");
    console.log(`  ${right ? "right" : `not quite: it was ${want} (#${issue})`}, ${seconds} s`);
  }
  console.log("Done, thank you. Claude reads the times.");
}

if (import.meta.main) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "quiz" && a) await quiz(a);
  else if (cmd === "start") start();
  else if (cmd === "restart") restart();
  else if (cmd === "stop") stop();
  else if (cmd === "show" && a && a in VARIANTS) { demo("select-window", "-t", `demo:${a}`); console.log(`showing ${VARIANTS[a]}`); }
  else if (cmd === "capture" && a && b && a in VARIANTS) {
    demo("select-window", "-t", `demo:${a}`);
    Bun.sleepSync(400);
    writeFileSync(b, run(["tmux", "capture-pane", "-e", "-p", "-t", `=${TAB}:`]) + "\n");
    console.log(`captured ${a} → ${b}`);
  } else {
    console.error("usage: family-demo.ts start | show <today|A|B|C|D|after|test> | capture <variant> <file> | stop");
    process.exit(2);
  }
}
