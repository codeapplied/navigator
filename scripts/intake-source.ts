// Source intake form (#1120): runs from .github/workflows/source-intake.yml on a new issue filed with
// .github/ISSUE_TEMPLATE/3-source-intake.yml. It (1) scans the text for secret-shaped strings and comments a warning
// asking the job seeker to rotate (D3: the text is never deleted or edited), (2) appends a Scene built from the
// job seeker's own words (#891) to the body. No duplicate check (D5), no attachment download (D6).
//
//   bun scripts/intake-source.ts <issue>        GH_TOKEN and GITHUB_REPOSITORY from the runner; gh is preinstalled there
//
// Pure parts are exported for the tests; the heading names are the form's labels.

import { hasScene } from "./scene";

export const FORM_MARK = "### Kind of source";

// GitHub renders a form as `### <label>` then the answer; an empty answer is `_No response_`.
export function parseForm(body: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of body.split(/^### /m).slice(1)) {
    const nl = part.indexOf("\n");
    const label = (nl < 0 ? part : part.slice(0, nl)).trim();
    const value = (nl < 0 ? "" : part.slice(nl + 1)).trim();
    out[label] = value === "_No response_" ? "" : value;
  }
  return out;
}

const SECRETS: [string, RegExp][] = [
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b/],
  ["AWS access key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["API secret key (sk-…)", /\bsk-[A-Za-z0-9_-]{20,}/],
  ["private key block", /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/],
  ["Authorization header", /\bAuthorization:\s*(?:Basic|Bearer)\s+[A-Za-z0-9+/=._-]{16,}/i],
  ["NAME=value secret", /\b[A-Za-z0-9_]*(?:KEY|TOKEN|SECRET|PASSWORD|PASSWD)[A-Za-z0-9_]*\s*[=:]\s*["']?[A-Za-z0-9+/=._-]{16,}/i],
];

// Kinds only, never the matched text: the warning must not repeat the secret.
export function scanSecrets(text: string): string[] {
  return SECRETS.filter(([, re]) => re.test(text)).map(([kind]) => kind);
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();

// The moment in IST (UTC+5:30) from an ISO timestamp.
export function istMoment(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5.5 * 3600_000);
  return d.toISOString().slice(0, 16).replace("T", " ") + " IST";
}

export function buildScene(f: Record<string, string>, createdAt: string): string {
  const safe = (s: string) => (scanSecrets(s).length ? "[withheld: looks like a secret]" : oneLine(s));
  const link = f["Source link"] ? safe(f["Source link"]) : "none";
  const kind = f["Kind of source"] || "unknown";
  const want = f["What I want from it"] || "unconfirmed";
  const text = f["Pasted text"] ?? "";
  const attached = /!?\[[^\]]*\]\(https?:\/\/[^)]+\)|<img\b|https:\/\/github\.com\/[^\s]*\/files\//.test(f["Attach a file"] ?? "");
  const why = safe(f["Why this matters to me, in my own words"] ?? "");
  return [
    `**Scene** (${istMoment(createdAt)}, the Source intake form, filed from the phone)`,
    `- Doing: filing a source to ingest (${kind}, ${link}); wants from it: ${want}`,
    `- What bugged them: "${clip(why, 400)}"`,
    `- Screen record: the form's answers: link ${link === "none" ? "empty" : "given"}, pasted text ${text ? `${text.length} characters` : "empty"}, attachment ${attached ? "yes (fetch it through the laptop's Chrome at \`issue <n>\`, D6)" : "none"}`,
    `- One instance: filed through the form; nothing is written to the Portfolio until the Read-back (D1). Steps: docs/agents/references.md section 0, docs/agents/ingestion.md`,
  ].join("\n");
}

export function warning(kinds: string[]): string {
  return [
    `⚠️ This issue's text looks like it holds a secret: ${kinds.join(", ")}.`,
    "",
    "Please rotate it (make a new one and retire this one), since it now sits in the issue's history. I did not change or delete your text. Tell the chat which one it was and it will never use the old one.",
  ].join("\n");
}

const gh = (args: string[], input?: string) => {
  const r = Bun.spawnSync(["gh", ...args], { stdout: "pipe", stderr: "pipe", stdin: input === undefined ? undefined : new TextEncoder().encode(input) });
  if (r.exitCode !== 0) throw new Error(`gh ${args[0]} ${args[1]} failed: ${r.stderr.toString().trim()}`);
  return r.stdout.toString();
};

export function run(n: string) {
  const issue = JSON.parse(gh(["issue", "view", n, "--json", "body,createdAt,labels"]));
  const body: string = issue.body ?? "";
  if (!body.includes(FORM_MARK)) return console.log("not a source-intake issue: nothing to do");
  const fields = parseForm(body);
  const kinds = scanSecrets(body);
  if (kinds.length) gh(["issue", "comment", n, "--body-file", "-"], warning(kinds));
  if (hasScene(body)) return console.log("Scene already there: body left as it is");
  gh(["issue", "edit", n, "--body-file", "-"], `${body}\n\n${buildScene(fields, issue.createdAt)}\n`);
  console.log(`#${n}: Scene added${kinds.length ? `, secret warning posted (${kinds.join(", ")})` : ""}`);
}

if (import.meta.main) {
  const n = process.argv[2];
  if (!n || !/^\d+$/.test(n)) { console.error("usage: bun scripts/intake-source.ts <issue>"); process.exit(1); }
  run(n);
}
