// Size and path guards for the always-loaded Claude config (#1087, D14 of #1082).
// Pure functions here; scripts/config-guard.test.ts runs them on the live files.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

/** Budget = the slimmed size plus 10%, rounded up to the next 100 bytes. */
export const budgetFor = (slimmedBytes: number): number => Math.ceil((slimmedBytes * 1.1) / 100) * 100;

export const bytes = (path: string): number => (existsSync(path) ? statSync(path).size : 0);

/** A rule file loads on every chat unless its front matter limits it with `paths:`. */
export const isAlwaysLoaded = (text: string): boolean => {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  return !(m && /^paths:/m.test(m[1]));
};

/** Bytes of the `.md` files in `dir` that load on every chat. */
export const alwaysLoadedRuleBytes = (dir: string): number => {
  if (!existsSync(dir)) return 0;
  let total = 0;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".md")) continue;
    const p = join(dir, f);
    if (isAlwaysLoaded(readFileSync(p, "utf8"))) total += bytes(p);
  }
  return total;
};

/** File paths a permission rule names: `Read(//home/x/**)`, `Bash(/home/x/bin/y *)`, `Bash(git -C /home/x ...)`. */
export const permissionPaths = (rule: string): string[] => {
  const m = rule.match(/^(\w+)\((.*)\)$/s);
  if (!m) return [];
  const [, tool, spec] = m;
  const toAbs = (t: string): string | undefined => {
    if (t.startsWith("//")) t = t.slice(1);
    else if (t.startsWith("~/")) t = join(homedir(), t.slice(2));
    if (!t.startsWith("/")) return undefined;
    const star = t.indexOf("*");
    // A glob names a folder: keep the part before the folder holding the first `*`.
    return star === -1 ? t : t.slice(0, t.lastIndexOf("/", star)) || "/";
  };
  const tokens = tool === "Bash" ? spec.split(/\s+/) : [spec];
  return tokens.map(toAbs).filter((p): p is string => !!p);
};

/** Rules in a settings file whose named path does not exist. */
export const missingPaths = (settingsJson: string): { rule: string; path: string }[] => {
  const perms = JSON.parse(settingsJson).permissions ?? {};
  const rules: string[] = [...(perms.allow ?? []), ...(perms.ask ?? []), ...(perms.deny ?? [])];
  return rules.flatMap((rule) =>
    permissionPaths(rule).filter((p) => !existsSync(p)).map((path) => ({ rule, path })),
  );
};

/** Bytes of a text, the way every size here is counted (UTF-8). */
export const textBytes = (text: string | undefined): number => Buffer.byteLength(text ?? "", "utf8");

/**
 * The hook prompt text the catch tray adds beside each prompt (#1362 D4). Its names change every turn, so
 * the size is measured on a fixed sample: one name in this chat's tray, one watched name, chat start (the
 * longest form), no notes. The same input gives the same figure on every run.
 */
export const hookPromptSample = {
  here: [{ name: "x", status: "open" }],
  watched: [{ name: "x" }],
  quiet: ["x"],
  seen: [],
};
