// Every recorded 🟪 choice (fixtures/choices, saved by record-choices.ts) fed to both readers (#864): choices.ts,
// which the Choices Action runs, and check.ts, which a build's useAnswer runs. A choice from before #863 has no
// Q- box, so each of its boxes is given one (Q-<issue>-b<k>, the same in every saved version) and the answer
// check is asked about it. The two readers must agree box by box, or differ only for a reason listed in
// DIFFERENCES, and the answer check must never take a tick the Choices check refuses.
//
// Run: bun scripts/relay/agree.ts      prints the counts

import { readdirSync } from "node:fs";
import { LIFETIME_MS, Refusal, checkAnswer, fingerprint, readComment } from "./check.ts";
import { parseChoice, postsFromRecord, trustedBoxes } from "../choices.ts";

// Why the answer check may refuse a tick the Choices check counts. Each is a rule only the answer check has.
export const DIFFERENCES: Record<string, { reason: RegExp; why: string }> = {
  late: { reason: /ticked outside its 24 h|expired/, why: "ticked over 24 h after posting: an old choice has no end, a question has" },
  "not the builder bot": { reason: /was not asked by the builder bot/, why: "posted by the job seeker or the reviewer bot: the Choices check trusts three askers, the answer check one" },
  "edited after posting": { reason: /edited by someone other than the job seeker|wording changed after it was asked/, why: "a bot edit or reworded text after posting: the Choices check judges box by box, the answer check refuses the whole post" },
  "boxes added after posting": { reason: /no comment asks/, why: "the boxes came in a bot edit after posting: the answer check reads only the boxes a post was made with" },
};

export interface Row { issue: number; choice: string; way: string; box: number; label: string; choices: boolean; check: boolean; reason?: string; difference?: string }

const relabel = (body: string, issue: number) => {
  let k = 0;
  let fenced = false;
  return body.replace(/\r\n/g, "\n").split("\n").map((l) => {
    if (/^[\s>]*```/.test(l)) fenced = !fenced;
    const m = fenced ? null : l.match(/^([\s>]*[-*] \[[ xX]\] )(.*)$/);
    return m ? `${m[1]}Q-${issue}-b${k++}: ${m[2]}` : l;
  }).join("\n");
};

export function rows(fixture: any): Row[] {
  const n: number = fixture.number;
  const posts = postsFromRecord(structuredClone(fixture.record));
  const out: Row[] = [];
  for (const choice of posts.map(parseChoice)) {
    if (!choice || choice.way !== "A" || choice.post.id === 0) continue;
    const raw = fixture.record.data.repository.issue.comments.nodes.find((c: any) => c.databaseId === choice.post.id);
    const record = structuredClone(fixture.record);
    const node = record.data.repository.issue.comments.nodes.find((c: any) => c.databaseId === choice.post.id);
    node.body = relabel(node.body, n);
    for (const e of node.userContentEdits.nodes) if (typeof e.diff === "string") e.diff = relabel(e.diff, n);
    let first: string;
    try { first = readComment(node).versions[0].body; } catch (e) { if (e instanceof Refusal) first = node.body; else throw e; }
    const created = Date.parse(raw.createdAt);
    const now = new Date(Math.min(created + LIFETIME_MS, Date.parse(fixture.saved)));
    trustedBoxes(choice.post).forEach((b, k) => {
      const id = `Q-${n}-b${k}`;
      const v = checkAnswer(record, { id, fingerprint: fingerprint(first), now });
      const row: Row = { issue: n, choice: choice.id, way: choice.way, box: k, label: b.label, choices: b.ticked, check: v.ok && v.answer.kind === "tick" };
      if (!v.ok) row.reason = v.reason;
      if (row.choices && !row.check) {
        const named = Object.entries(DIFFERENCES).find(([, d]) => d.reason.test(v.ok ? "" : v.reason))?.[0];
        // "no comment asks" is a listed difference only when the first saved version truly has no such box.
        row.difference = named === "boxes added after posting" && first.includes(`] ${id}:`) ? "unlisted" : named ?? "unlisted";
      }
      out.push(row);
    });
  }
  return out;
}

export function counts(all: Row[]) {
  const by = (f: (r: Row) => boolean) => all.filter(f).length;
  const diff: Record<string, number> = {};
  for (const r of all.filter((r) => r.difference)) diff[r.difference!] = (diff[r.difference!] ?? 0) + 1;
  return {
    boxes: all.length,
    "both ticked": by((r) => r.choices && r.check),
    "both unticked": by((r) => !r.choices && !r.check),
    "only the Choices check": by((r) => r.choices && !r.check),
    "only the answer check": by((r) => !r.choices && r.check),
    differences: diff,
  };
}

export const loadFixtures = async (dir = `${import.meta.dir}/fixtures/choices`) =>
  Promise.all(readdirSync(dir).filter((f) => f.endsWith(".json")).sort().map((f) => Bun.file(`${dir}/${f}`).json()));

if (import.meta.main) {
  const fixtures = await loadFixtures();
  const all = fixtures.flatMap(rows);
  const markers = fixtures.flatMap((f) => postsFromRecord(structuredClone(f.record)).map(parseChoice).filter(Boolean));
  console.log(`${fixtures.length} issues, ${markers.length} choices (${markers.filter((c) => c!.way === "A").length} on way A, compared box by box)`);
  console.log(JSON.stringify(counts(all), null, 1));
  for (const r of all.filter((r) => r.difference)) console.log(`#${r.issue} ${r.choice} box ${r.box} "${r.label.slice(0, 40)}": ${r.difference} (${r.reason})`);
}

