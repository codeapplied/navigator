// The send gate (#739): "every send needs the job seeker's yes on the exact
// text". A send command first prints a preview and a short code that stands
// for exactly that sender, recipient, subject and body; it sends only when run
// again with `--ok <code>`, so changed text can never ride on an old yes.
import { createHash } from "node:crypto";

export type Draft = { from: string; to: string; subject: string; body: string };

export const draftCode = (d: Draft) => createHash("sha256").update(JSON.stringify([d.from, d.to, d.subject, d.body])).digest("hex").slice(0, 10);

export function preview(d: Draft): string {
  return [`From:    ${d.from}`, `To:      ${d.to}`, `Subject: ${d.subject}`, "", d.body, "", `Nothing is sent yet. To send exactly this, run again with: --ok ${draftCode(d)}`].join("\n");
}

// One recipient per send: a typo can't fan out.
export function checkRecipient(to: string): string {
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(to)) throw new Error(`one plain address in --to, got: ${to}`);
  return to;
}

// A line break or other control character in a header value would start a new
// header (a hidden Bcc, say): refuse it rather than strip it.
export function checkHeaderText(label: string, s: string): string {
  if (/[\u0000-\u001f\u007f\u0085\u2028\u2029]/.test(s)) throw new Error(`${label} has a line break or control character; refused`);
  return s;
}

export function checkOk(d: Draft, ok: string | undefined): void {
  if (!ok) throw new Error("no --ok: show the preview to the job seeker first");
  if (ok !== draftCode(d)) throw new Error("the --ok code is for different text: preview again and ask again");
}

export function parseSendArgs(argv: string[]): { to: string; subject: string; bodyFile: string; ok?: string } {
  const get = (name: string) => {
    const i = argv.indexOf(`--${name}`);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const to = get("to");
  const subject = get("subject");
  const bodyFile = get("body-file");
  if (!to || !subject || !bodyFile) throw new Error("usage: send --to <address> --subject <text> --body-file <file> [--ok <code>]");
  return { to: checkRecipient(to), subject, bodyFile, ok: get("ok") };
}
