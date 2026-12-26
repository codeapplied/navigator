// Root-owned helper copies that fell behind the repo (#1327, #1325 D41).
// The helpers that run are root-owned copies (/usr/local/lib/navi-keys, navi-signer, navi-claude) and
// forwarders in ~/.local/bin; the repo files are only their source. A merge that changes one leaves the
// running copy old, and nothing said so (the root gh-app was 23 lines behind #1156 for 6 weeks).
// `ship land` runs this after a merge: it compares each helper of the landed repo, as `origin/main` now
// holds it, with the installed copy and prints the exact install line for each that differs.
//
// The repo side is read from the mirror `ship` just refreshed (/var/lib/navi-keys/mirrors/<repo>.git), so it works from any folder.
//
// Run: bun scripts/vm/helper-drift.ts <navigator|claude-config>     (always exits 0: it informs, never blocks)

export type Helper = { repo: "navigator" | "claude-config"; src: string; dest: string; install: string };

const KEYS = "/usr/local/lib/navi-keys";
const SIGNER = "/usr/local/lib/navi-signer";
const BIN = "/home/joy/.local/bin";
const root = (mode: string, src: string, dest: string) => `sudo install -o root -g root -m ${mode} ${src} ${dest}`;
// Signer lines go by folder (-t): a managed deny rule blocks the signer's full path (docs/vm-setup.md).
const rootInto = (mode: string, src: string, dir: string) => `sudo install -o root -g root -m ${mode} -t ${dir} ${src}`;
const forwarder = (tool: string): Helper => ({
  repo: "navigator", src: "scripts/vm/navi-keys-forward", dest: `${BIN}/${tool}`,
  install: `install -m 755 scripts/vm/navi-keys-forward ${BIN}/${tool}`,
});

export const HELPERS: Helper[] = [
  { repo: "navigator", src: "scripts/vm/gh-app", dest: `${KEYS}/gh-app`, install: root("755", "scripts/vm/gh-app", `${KEYS}/gh-app`) },
  { repo: "navigator", src: "scripts/vm/gh-public", dest: `${KEYS}/gh-public`, install: root("755", "scripts/vm/gh-public", `${KEYS}/gh-public`) },
  { repo: "navigator", src: "scripts/vm/navi-mail", dest: `${KEYS}/navi-mail`, install: root("755", "scripts/vm/navi-mail", `${KEYS}/navi-mail`) },
  { repo: "navigator", src: "scripts/vm/navi-mail", dest: `${KEYS}/navi-mail-read`, install: root("755", "scripts/vm/navi-mail", `${KEYS}/navi-mail-read`) },
  ...["gmail", "outlook", "send-gate"].map((n): Helper => ({
    repo: "navigator", src: `scripts/mail/${n}.ts`, dest: `${KEYS}/navi-mail-code/scripts/mail/${n}.ts`,
    install: rootInto("644", `scripts/mail/${n}.ts`, `${KEYS}/navi-mail-code/scripts/mail`),
  })),
  { repo: "navigator", src: "scripts/keys-expiring.ts", dest: `${KEYS}/navi-mail-code/scripts/keys-expiring.ts`,
    install: rootInto("644", "scripts/keys-expiring.ts", `${KEYS}/navi-mail-code/scripts`) },
  { repo: "navigator", src: "scripts/vm/navi-signer/sign", dest: `${SIGNER}/sign`, install: rootInto("755", "scripts/vm/navi-signer/sign", SIGNER) },
  { repo: "navigator", src: "scripts/relay/signer.ts", dest: `${SIGNER}/signer.ts`, install: rootInto("644", "scripts/relay/signer.ts", SIGNER) },
  forwarder("gh-app"), forwarder("gh-public"), forwarder("navi-mail"),
];

// The work guard and its runner are installed together, by the installer, from the live ~/.claude
// (after the claude-config PR is merged into it, docs/vm-setup.md, Changing a guard).
const GUARD_INSTALL = "sudo /usr/local/lib/navi-claude/navi-claude-install   (after merging the PR into ~/.claude; --diff first shows the changes)";
const NC = "/usr/local/lib/navi-claude";
for (const [src, dest] of [
  ["hooks/work-guard.ts", `${NC}/hooks/work-guard.ts`], ["navi-claude/run", `${NC}/run`], ["navi-claude/bunfig.toml", `${NC}/bunfig.toml`],
  ["navi-claude/navi-claude-install", `${NC}/navi-claude-install`], ["navi-claude/bun.pin", `${NC}/bun.pin`],
  ["navi-claude/managed-settings.json", "/etc/claude-code/managed-settings.json"],
]) HELPERS.push({ repo: "claude-config", src, dest, install: GUARD_INSTALL });

export type Finding = { helper: Helper; state: "differs" | "missing" | "unreadable" | "no source" };

// readRepo/readInstalled return the file's text, or null when it is not there; throw when it cannot be read.
export function drift(
  repo: Helper["repo"],
  readRepo: (src: string) => string | null,
  readInstalled: (dest: string) => string | null,
  helpers: Helper[] = HELPERS,
): Finding[] {
  const out: Finding[] = [];
  for (const h of helpers.filter((x) => x.repo === repo)) {
    const want = readRepo(h.src);
    if (want === null) { out.push({ helper: h, state: "no source" }); continue; }
    let have: string | null;
    try { have = readInstalled(h.dest); } catch { out.push({ helper: h, state: "unreadable" }); continue; }
    if (have === null) out.push({ helper: h, state: "missing" });
    else if (have !== want) out.push({ helper: h, state: "differs" });
  }
  return out;
}

export function report(findings: Finding[]): string {
  if (findings.length === 0) return "helper-drift: every installed helper matches the repo";
  const lines = ["helper-drift: installed copies behind the repo (the running copy is the old one until reinstalled):"];
  const seen = new Set<string>();
  for (const f of findings) {
    lines.push(`  ${f.state === "no source" ? "not compared (no repo file)" : f.state}: ${f.helper.dest}  (repo: ${f.helper.src})`);
    if (!seen.has(f.helper.install)) { seen.add(f.helper.install); lines.push(`    ${f.helper.install}`); }
  }
  // The comparison read origin/main; an install line copies the checkout's file. Same bytes only when the
  // checkout is main as merged, so check that first (the review's finding, #1327).
  const srcs = [...new Set(findings.map((f) => f.helper.src))].join(" ");
  lines.push("  Install from the main folder, only after this prints nothing (the line copies the checkout's file, this check read origin/main):");
  lines.push(`    git diff --exit-code origin/main -- ${srcs}`);
  lines.push("  Root installs need the job seeker's yes and password in Claude's pane (docs/vm-setup.md).");
  return lines.join("\n");
}

if (import.meta.main) {
  const repo = Bun.argv[2];
  if (repo !== "navigator" && repo !== "claude-config") { console.error("usage: bun scripts/vm/helper-drift.ts <navigator|claude-config>"); process.exit(2); }
  const { existsSync, readFileSync } = await import("node:fs");
  const readRepo = (src: string) => {
    const p = Bun.spawnSync(["git", "--git-dir", `/var/lib/navi-keys/mirrors/${repo}.git`, "show", `main:${src}`], { stdout: "pipe", stderr: "pipe" });
    return p.exitCode === 0 ? p.stdout.toString() : null;
  };
  const readInstalled = (dest: string) => (existsSync(dest) ? readFileSync(dest, "utf8") : null);
  console.log(report(drift(repo, readRepo, readInstalled)));
}
