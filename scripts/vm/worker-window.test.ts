import { test, expect, beforeAll, afterAll, beforeEach } from "bun:test";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

// `worker-window.sh` (#1297): a worker opens beside its lead from a piece card, named by the card's first line
// (D1), started with `$(cat <card>)` (D2), split beside $TMUX_PANE (D3), its row added to the job's index.md (D4).
// On a real tmux server of its own (`-L`), never the job seeker's; a fake claude keeps it offline.
const SCRIPT = join(import.meta.dir, "worker-window.sh");
const dir = mkdtempSync(join(tmpdir(), "navigator-ww-test-"));
const sock = `t1297-${process.pid}`;
const bin = join(dir, "bin"), recs = join(dir, "family"), companies = join(dir, "companies");
const jobDir = join(companies, "acme", "job-7");
const baseEnv = { ...process.env } as Record<string, string>;
delete baseEnv.TMUX;
delete baseEnv.TMUX_PANE;
const env = { ...baseEnv, HOME: dir, PATH: `${bin}:${dirname(process.execPath)}:/usr/bin:/bin` };

const T = (...a: string[]) => {
  const p = Bun.spawnSync(["/usr/bin/tmux", "-L", sock, "-f", "/dev/null", ...a], { env, stdout: "pipe", stderr: "pipe" });
  return p.stdout.toString().trim();
};
const fake = (body: string) => `#!/bin/bash\n${body}\n`;
mkdirSync(bin, { recursive: true });
writeFileSync(join(bin, "tmux"), fake(`exec /usr/bin/tmux -L ${sock} -f /dev/null "$@"`));
// The fake claude records its arguments and the two variables the launch sets, then ends (or waits when asked).
writeFileSync(join(bin, "claude"), fake(`{ printf '%s\\n' "$@"; echo "FROM=$CLAUDE_FROM"; echo "LAUNCH=$NAVI_LAUNCH"; } > "${dir}/claude-args"; [ -f "${dir}/stay" ] && exec sleep 300; exit 0`));
for (const f of ["tmux", "claude"]) chmodSync(join(bin, f), 0o755);

beforeAll(() => {
  T("new-session", "-d", "-s", "lead", "-x", "200", "-y", "50", "sleep 300");
});
afterAll(() => {
  const s = T("display", "-p", "#{socket_path}");
  T("kill-server");
  if (s) rmSync(s, { force: true });
  rmSync(dir, { recursive: true, force: true });
});
beforeEach(() => {
  for (const s of T("list-sessions", "-F", "#{session_name}").split("\n")) if (s && s !== "lead") T("kill-session", "-t", `=${s}`);
  for (const p of lead().split("\n").slice(1)) T("kill-pane", "-t", p);
  for (const d of [recs, companies]) rmSync(d, { recursive: true, force: true });
  rmSync(join(dir, "claude-args"), { force: true });
  writeFileSync(join(dir, "stay"), "");
  mkdirSync(join(jobDir, "cards"), { recursive: true });
});

const lead = () => T("list-panes", "-t", "=lead", "-F", "#{pane_id}");
const card = (piece: string, first = "label: 🔬 Acme·" + piece, body = "You are a worker. Piece: " + piece) => {
  const f = join(jobDir, "cards", `${piece}.md`);
  writeFileSync(f, `${first}\n${body}\n`);
  return f;
};
const runWith = (pane: string | undefined, ...args: string[]) => {
  const e: Record<string, string> = { ...env, HOME: dir, WORKER_WINDOW_ROOT: dir, FAMILY_CARDS: companies, FAMILY_DIR: recs };
  if (pane) e.TMUX_PANE = pane;
  const p = Bun.spawnSync(["bash", SCRIPT, ...args], { env: e, stdout: "pipe", stderr: "pipe" });
  return { code: p.exitCode, out: p.stdout.toString(), err: p.stderr.toString() };
};
const run = (...args: string[]) => runWith(lead().split("\n")[0], ...args);
const workerPane = () => T("list-panes", "-a", "-F", "#{pane_id} #{@job}").split("\n").find((l) => /Acme/.test(l))?.split(" ")[0] ?? "";
const waitFor = async (f: () => boolean) => { for (let i = 0; i < 60 && !f(); i++) await Bun.sleep(100); };

test("opens a worker beside the lead, named from the card, with the card as the first prompt", async () => {
  const c = card("dossier");
  const r = run("open", c, "sonnet");
  expect(r.err).toBe("");
  expect(r.code).toBe(0);
  const p = workerPane();
  expect(p).toMatch(/^%\d+$/);
  expect(T("display", "-p", "-t", p, "#{@job}")).toBe("🔬 Acme·dossier");
  expect(T("list-panes", "-t", "=lead", "-F", "#{pane_id}").split("\n")).toContain(p);
  await waitFor(() => existsSync(join(dir, "claude-args")));
  const args = readFileSync(join(dir, "claude-args"), "utf8").split("\n");
  const at = (k: string) => args[args.indexOf(k) + 1];
  expect(at("--name")).toBe("🔬 Acme·dossier");
  expect(at("--model")).toBe("sonnet");
  expect(at("--session-id")).toMatch(/^[0-9a-f-]{36}$/);
  expect(args.join("\n")).toContain("You are a worker. Piece: dossier");
  expect(args).toContain(`FROM=${lead().split("\n")[0]}`);
});

test("the start command keeps $(cat card) and CLAUDE_FROM, so family.ts knows the worker by its card", () => {
  const c = card("people");
  run("open", c, "opus");
  const cmd = T("display", "-p", "-t", workerPane(), "#{pane_start_command}");
  expect(cmd).toContain(`$(cat ${c})`);
  expect(cmd).toContain(`CLAUDE_FROM=${lead().split("\n")[0]}`);
  expect(cmd).toContain("CLAUDE_PANE=1");
  expect(run("list").out).toContain("🔬 Acme·people");
});

test("opens even when the lead has no launch record to write", () => {
  const c = card("people");
  // family.ts launch needs the lead's own Claude process; with none it records nothing and the worker still opens.
  const r = run("open", c, "opus");
  expect(r.code).toBe(0);
  expect(workerPane()).toMatch(/^%\d+$/);
});

test("adds the worker's row to the job's index.md, with the session id the chat started with", async () => {
  const c = card("fit-check");
  run("open", c, "opus");
  await waitFor(() => existsSync(join(dir, "claude-args")));
  const sid = readFileSync(join(dir, "claude-args"), "utf8").split("\n").find((_l, i, a) => a[i - 1] === "--session-id")!;
  const idx = readFileSync(join(jobDir, "index.md"), "utf8");
  expect(idx).toContain("## Workers (worker-window.sh)");
  expect(idx).toContain("| Piece | Worker (border label) | Pane | Model | Session id | Card | Started (IST) |");
  const row = idx.split("\n").find((l) => l.startsWith("| fit-check |"))!;
  expect(row).toContain(`| 🔬 Acme·fit-check | ${workerPane()} | opus | ${sid} | cards/fit-check.md | `);
  expect(row).toMatch(/\| \d{4}-\d\d-\d\d \d\d:\d\d \|$/);
  // A second worker adds a row under the same heading, not a second table.
  rmSync(join(dir, "stay"));
  const c2 = card("messages", "label: 💬 Acme·messages");
  run("open", c2, "sonnet");
  const idx2 = readFileSync(join(jobDir, "index.md"), "utf8");
  expect(idx2.match(/## Workers \(worker-window\.sh\)/g)!.length).toBe(1);
  expect(idx2).toContain("| messages | 💬 Acme·messages |");
});

test("keeps an index.md that already has other content, and appends its own section after it", () => {
  writeFileSync(join(jobDir, "index.md"), "# Job 7\n\nPieces here.\n");
  run("open", card("dossier"), "sonnet");
  const idx = readFileSync(join(jobDir, "index.md"), "utf8");
  expect(idx.startsWith("# Job 7\n\nPieces here.\n")).toBe(true);
  expect(idx).toContain("| dossier |");
});

test("no shell is left when the chat ends: the pane closes", async () => {
  rmSync(join(dir, "stay"));
  run("open", card("dossier"), "sonnet");
  await waitFor(() => workerPane() === "");
  expect(workerPane()).toBe("");
});

test("a lead with no pane splits the worker into a tab of its own, labelled", () => {
  const r = runWith(undefined, "open", card("dossier"), "sonnet");
  expect(r.code).toBe(0);
  expect(workerPane()).toMatch(/^%\d+$/);
});

test("refuses a card without the label line", () => {
  const r = run("open", card("dossier", "piece card · Acme"), "sonnet");
  expect(r.code).toBe(2);
  expect(r.err).toContain("first line must be 'label:");
  expect(workerPane()).toBe("");
  expect(existsSync(join(jobDir, "index.md"))).toBe(false);
});

test("refuses a label with a quote, a dollar sign or no company·piece shape", () => {
  for (const l of ['label: 🔬 Acme·"x"', "label: 🔬 Acme·$(id)", "label: 🔬 Acme·`id`", "label: 🔬 Acme dossier", "label: "]) {
    const r = run("open", card("dossier", l), "sonnet");
    expect(r.code).toBe(2);
  }
  expect(workerPane()).toBe("");
});

test("refuses a file that is not a card in a job folder's cards/, and a bad model", () => {
  const other = join(dir, "notes.md");
  writeFileSync(other, "label: 🔬 Acme·x\n");
  expect(run("open", other, "sonnet").err).toContain("is not a piece card");
  expect(run("open", join(jobDir, "cards", "ghost.md"), "sonnet").err).toContain("no card at");
  expect(run("open", card("dossier"), "Opus 4; rm").err).toContain("the model is");
  expect(run("open").code).toBe(2);
});

test("refuses a second worker with the same label", () => {
  const c = card("dossier");
  expect(run("open", c, "sonnet").code).toBe(0);
  const r = run("open", c, "sonnet");
  expect(r.code).toBe(2);
  expect(r.err).toContain("already open");
});

test("refuses a label with a pipe, which would split the index.md row", () => {
  expect(run("open", card("dossier", "label: 🔬 Acme|x·dossier"), "sonnet").code).toBe(2);
});

test("the row lands under the Workers table however index.md ends", () => {
  const hdr = "## Workers (worker-window.sh)\n\n| Piece | Worker (border label) | Pane | Model | Session id | Card | Started (IST) |\n|---|---|---|---|---|---|---|\n| old | x | %1 | opus | s | c | t |";
  // No final newline; another table after the Workers one; a blank-line tail.
  for (const tail of ["", "\n\n## Other\n\n| a | b |\n|---|---|\n| 1 | 2 |\n", "\n\n\n"]) {
    writeFileSync(join(jobDir, "index.md"), hdr + tail);
    rmSync(join(dir, "stay"), { force: true });
    writeFileSync(join(dir, "stay"), "");
    for (const p of lead().split("\n").slice(1)) T("kill-pane", "-t", p);
    run("open", card("dossier"), "sonnet");
    const lines = readFileSync(join(jobDir, "index.md"), "utf8").split("\n");
    const i = lines.findIndex((l) => l.startsWith("| dossier |"));
    expect(lines[i - 1]).toBe("| old | x | %1 | opus | s | c | t |");
    expect(lines.filter((l) => l.startsWith("| dossier |")).length).toBe(1);
    if (tail.includes("Other")) expect(lines).toContain("| 1 | 2 |");
  }
});

test("a file with no final newline gets one before the new section", () => {
  writeFileSync(join(jobDir, "index.md"), "# Job 7");
  run("open", card("dossier"), "sonnet");
  expect(readFileSync(join(jobDir, "index.md"), "utf8").startsWith("# Job 7\n\n## Workers")).toBe(true);
});

test("NAVI_LAUNCH reaches the worker, started through family-launch.sh, from the lead's launch record", async () => {
  // A copy of the launcher beside a stub family.ts: `launch` prints a fixed id, `child` records nothing.
  const sd = join(dir, "scripts-copy");
  mkdirSync(sd, { recursive: true });
  for (const f of ["worker-window.sh", "family-launch.sh"]) { writeFileSync(join(sd, f), readFileSync(join(import.meta.dir, f))); chmodSync(join(sd, f), 0o755); }
  writeFileSync(join(sd, "family.ts"), `if (process.argv[2] === "launch") console.log("abc123");\n`);
  const e: Record<string, string> = { ...env, HOME: dir, WORKER_WINDOW_ROOT: dir, FAMILY_CARDS: companies, FAMILY_DIR: recs, TMUX_PANE: lead().split("\n")[0] };
  const p = Bun.spawnSync(["bash", join(sd, "worker-window.sh"), "open", card("dossier"), "sonnet"], { env: e, stdout: "pipe", stderr: "pipe" });
  expect(p.stderr.toString()).toBe("");
  const cmd = T("display", "-p", "-t", workerPane(), "#{pane_start_command}");
  expect(cmd).toContain("NAVI_LAUNCH=abc123");
  expect(cmd).toContain("family-launch.sh claude");
  await waitFor(() => existsSync(join(dir, "claude-args")));
  expect(readFileSync(join(dir, "claude-args"), "utf8")).toContain("LAUNCH=abc123");
});
