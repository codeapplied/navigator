// The live look-book for #890: each way of colouring the pane family, drawn by real tmux on a planted
// family 3 generations deep, so the job seeker picks from what the screen shows, not from a mockup.
//
// The planted panes live in a tmux server of their own (socket navi-890-demo), so no real reader of
// launch records (pane-tree.ts, family.ts, the reconciler, issue-window.sh watch) ever sees them. The
// job seeker's screen reaches it through one tab on the real server, opened by VS Code's + button
// (the `press +` notice, tabs.ts), whose single pane runs the demo server's client.
//
// Run: bun scripts/vm/family-demo.ts start         plant the family, one window per variant, and the notice
//      bun scripts/vm/family-demo.ts show <name>   switch the demo to a variant: today, A, B, C, D
//      bun scripts/vm/family-demo.ts capture <name> <file>   the whole tab, as the terminal draws it (ANSI)
//      bun scripts/vm/family-demo.ts stop          end both, remove the notice

import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { looks, rgb, contrast, shade, type Look } from "./family-look.ts";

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
interface Plant { key: string; issue: number | null; tab: string; from: string | null; folder: string; state?: string }
const PLANTS: Plant[] = [
  { key: "a", issue: 848, tab: "main·issue-848", from: null, folder: "🏠 main folder · navigator · main" },
  { key: "b", issue: 890, tab: "", from: "a", folder: "🌿 worktree · issue-890-family-colours" },
  { key: "c", issue: 898, tab: "", from: "b", folder: "🌿 worktree · issue-898-brief", state: "⏳ waiting on you" },
  { key: "d", issue: 873, tab: "", from: "a", folder: "🌿 worktree · issue-873-parent-opens", state: "✓ done" },
  { key: "e", issue: 741, tab: "main·issue-741", from: null, folder: "🏠 main folder · navigator · main" },
  { key: "f", issue: 755, tab: "", from: "e", folder: "🌿 worktree · issue-755-mail", state: "✖ crashed" },
];

export const VARIANTS: Record<string, string> = {
  today: "today: folder and branch only, no family",
  A: "A · family colour on the whole border",
  B: "B · coloured chip, depth by shade",
  C: "C · colour means role, shape means family",
  D: "D · bottom bar and strip share the family colour",
};
const ROLE = ["#0072B2", "#D55E00", "#009E73"]; // C: main, build, a build's build
const ink = (bg: string) => (contrast(rgb(bg), [0, 0, 0]) >= contrast(rgb(bg), [255, 255, 255]) ? "#000000" : "#ffffff");

function strip(v: string, l: Look, p: Plant): string {
  const state = p.state ? `  ${p.state}` : "";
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

function body(v: string, l: Look, p: Plant): string {
  const lines = [
    `planted pane: no chat runs here (#890 demo)`,
    ``,
    `${l.label}${p.state ? "   " + p.state : ""}`,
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
  for (const l of ls) {
    const p = PLANTS.find((q) => ids.get(q.key) === l.pane)!;
    demo("set", "-p", "-t", l.pane, "pane-border-format", strip(v, l, p));
    if (v === "A") {
      demo("set", "-p", "-t", l.pane, "pane-border-style", `fg=${l.hue.hex}`);
      demo("set", "-p", "-t", l.pane, "pane-active-border-style", `fg=${l.hue.hex},bold`);
    }
    const keep = ins.find((i) => i.pane === l.pane)!.command.match(/^(NAVI_PARENT=%\d+ )?/)![0];
    const work = p.from ? `: issue-window.sh run ${p.issue} demo; ` : "";
    demo("respawn-pane", "-k", "-t", l.pane, `${keep}sh -c '${work}printf "%s\\n" "$0"; exec tail -f /dev/null' '${body(v, l, p).replaceAll("'", "")}'`);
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
  for (const [o, val] of [
    ["status", "on"], ["mouse", "on"], ["pane-border-status", "top"], ["default-terminal", "tmux-256color"],
    ["status-style", "bg=#e4e4e4,fg=black"], ["status-left-length", "120"], ["status-right-length", "0"], ["status-right", ""],
    ["status-left", "#{?#{@families},#{@families}  ,}#[fg=#767676]click a name:#[default] "],
    ["window-status-format", " #W "], ["window-status-current-format", "#[reverse] #W #[noreverse]"],
  ]) demo("set", "-g", o, val);
  demo("select-window", "-t", "demo:today");
  // The one tab on the real server, and its notice; claude-pane-place.sh only moves panes made by new-window.
  run(["tmux", "new-session", "-d", "-s", TAB, "-x", "195", "-y", "48", `CLAUDE_PANE=1 env -u TMUX tmux -L ${SOCK} attach -t demo`]);
  mkdirSync(NOTICES, { recursive: true });
  writeFileSync(join(NOTICES, TAB), "#890 colour demo\n");
  console.log(`started: tab ${TAB}, windows ${Object.keys(VARIANTS).join(", ")}`);
}

function stop() {
  Bun.spawnSync(["tmux", "kill-session", "-t", `=${TAB}`], { stderr: "pipe" });
  Bun.spawnSync(["tmux", "-L", SOCK, "kill-server"], { stderr: "pipe", env: { ...process.env, TMUX: "" } });
  const f = join(NOTICES, TAB);
  if (existsSync(f)) rmSync(f);
  console.log("stopped");
}

if (import.meta.main) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "start") start();
  else if (cmd === "stop") stop();
  else if (cmd === "show" && a && a in VARIANTS) { demo("select-window", "-t", `demo:${a}`); console.log(`showing ${VARIANTS[a]}`); }
  else if (cmd === "capture" && a && b && a in VARIANTS) {
    demo("select-window", "-t", `demo:${a}`);
    Bun.sleepSync(400);
    writeFileSync(b, run(["tmux", "capture-pane", "-e", "-p", "-t", `=${TAB}:`]) + "\n");
    console.log(`captured ${a} → ${b}`);
  } else {
    console.error("usage: family-demo.ts start | show <today|A|B|C|D> | capture <variant> <file> | stop");
    process.exit(2);
  }
}
