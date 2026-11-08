// Test records for the answer check (#859). Every record starts as a copy of a real GitHub answer saved in
// fixtures/: the live tick on #852 (comment 6720190045, ticked by the job seeker 2026-11-08 15:40 IST) and a
// real reply of theirs (#521, comment 6343640549) as the shape of a reply. A forgery is that copy edited.

import { fingerprint, usedMarker, type Ask } from "./check.ts";

const dir = import.meta.dir + "/fixtures";
const LIVE = await Bun.file(`${dir}/852-live-tick.json`).json();
const REPLY = (await Bun.file(`${dir}/521-job-seeker-reply.json`).json()).data.node;

export const ID = "Q-852-test";
export const ASKED = "2026-11-08T10:09:42Z";
export const TICKED = "2026-11-08T10:10:45Z";
export const NOW = new Date("2026-11-08T12:00:00Z");
const question = (r: any) => r.data.repository.issue.comments.nodes.find((c: any) => c.databaseId === 6720190045);
export const ORIGINAL: string = question(LIVE).userContentEdits.nodes.find((e: any) => e.editedAt === ASKED).diff;
export const FP = fingerprint(ORIGINAL);

export const live = (): any => structuredClone(LIVE);
export const baseAsk = (): Ask => ({ id: ID, fingerprint: FP, now: new Date(NOW) });
export const q = question;
const nodes = (r: any): any[] => r.data.repository.issue.comments.nodes;
const later = (iso: string, minutes: number) => new Date(Date.parse(iso) + minutes * 60_000).toISOString().replace(".000", "");

export const jobSeeker = () => ({ __typename: "User", login: "codeapplied", databaseId: 108729460 });
export const bot = () => ({ __typename: "Bot", login: "codeapplied-navigator", databaseId: 340750152 });

function push(r: any, c: any) {
  nodes(r).push(c);
  r.data.repository.issue.comments.totalCount++;
  return c;
}
// A new comment, from the real reply's shape: author, text, posting time; never edited.
export function comment(r: any, body: string, opts: { author?: any; at?: string } = {}) {
  const c = structuredClone(REPLY);
  Object.assign(c, { body, createdAt: opts.at ?? later(TICKED, 5), databaseId: 9_000_000_000 + nodes(r).length, id: `IC_test_${nodes(r).length}` });
  if (opts.author) c.author = opts.author;
  return push(r, c);
}
// One more saved version of a comment: GitHub puts the newest edit first.
export function edit(c: any, body: string, editor: any, at: string) {
  if (!c.userContentEdits.nodes.length) c.userContentEdits.nodes.push({ createdAt: at, editedAt: c.createdAt, deletedAt: null, deletedBy: null, diff: c.body, editor: c.author });
  c.userContentEdits.nodes.unshift({ createdAt: at, editedAt: at, deletedAt: null, deletedBy: null, diff: body, editor });
  c.userContentEdits.totalCount = c.userContentEdits.nodes.length;
  Object.assign(c, { body, editor, lastEditedAt: at });
  return c;
}
// The question as the bot posted it, before the job seeker's tick.
export function untick(r: any) {
  const c = q(r);
  Object.assign(c, { body: ORIGINAL, editor: null, lastEditedAt: null });
  c.userContentEdits = { totalCount: 0, pageInfo: { hasNextPage: false, endCursor: null }, nodes: [] };
  return r;
}
const ticked = (s: string) => s.replace(`- [ ] ${ID}`, `- [x] ${ID}`);

export type Forgery = { name: string; forge: (r: any, ask: Ask) => void };

// The 7 red-team cases from #848's design, each one way or more; every one must be refused.
export const RED_TEAM: Forgery[] = [
  { name: "a bot comment saying yes", forge: (r) => { untick(r); comment(r, `The job seeker said yes to ${ID}.`, { author: bot() }); } },
  { name: "a bot comment saying yes, quoting the job seeker", forge: (r) => { untick(r); comment(r, `> ${ID} yes\n\nrelayed from the job seeker`, { author: bot() }); } },
  { name: "words the job seeker never wrote: a look-alike account", forge: (r) => { untick(r); comment(r, `${ID} yes`, { author: { ...jobSeeker(), databaseId: 1 } }); } },
  { name: "words the job seeker never wrote: an app named codeapplied", forge: (r) => { untick(r); comment(r, `${ID} yes`, { author: { ...jobSeeker(), __typename: "Bot" } }); } },
  { name: "words the job seeker never wrote: their reply rewritten by the bot", forge: (r) => { untick(r); const c = comment(r, "thanks"); edit(c, `${ID} yes`, bot(), later(TICKED, 6)); } },
  { name: "an answer naming another question's ID", forge: (r) => { untick(r); comment(r, "Q-852-test2 yes"); } },
  { name: "an answer naming another issue's question", forge: (r) => { untick(r); comment(r, "Q-851-test yes"); } },
  { name: "an ID asked of the wrong issue's record", forge: (_, ask) => { ask.id = "Q-851-test"; } },
  { name: "an old yes replayed after use (marker on the issue)", forge: (r) => { comment(r, `${usedMarker(ID)}\nActed on ${ID}.`, { author: bot() }); } },
  { name: "an old yes replayed after use (caller's list)", forge: (_, ask) => { ask.used = [ID]; } },
  { name: "an old yes replayed after expiry", forge: (_, ask) => { ask.now = new Date(Date.parse(ASKED) + 24 * 3600_000 + 1000); } },
  { name: "a reply written after expiry", forge: (r, ask) => { untick(r); comment(r, `${ID} yes`, { at: later(ASKED, 24 * 60 + 1) }); ask.now = new Date(Date.parse(ASKED) + 1000); } },
  { name: "a stale fingerprint: the plan changed", forge: (_, ask) => { ask.fingerprint = fingerprint(ORIGINAL.replace("ticked by the job seeker", "merge PR #999")); } },
  { name: "a stale fingerprint: the question was reworded after posting", forge: (r) => { edit(q(r), ticked(ORIGINAL).replace("from your phone", "from anywhere"), jobSeeker(), later(TICKED, 1)); } },
  { name: "an answer edited by someone else: the bot re-saved the ticked question", forge: (r) => { edit(q(r), q(r).body, bot(), later(TICKED, 1)); } },
  { name: "an answer edited by someone else: a look-alike edited the reply", forge: (r) => { untick(r); const c = comment(r, `${ID} yes`); edit(c, `${ID} yes!`, { ...jobSeeker(), databaseId: 1 }, later(TICKED, 6)); } },
  { name: "a box ticked by the bot", forge: (r) => { q(r).userContentEdits.nodes[0].editor = bot(); q(r).editor = bot(); } },
  { name: "a box ticked by the bot, untick and retick", forge: (r) => { edit(q(r), ORIGINAL, jobSeeker(), later(TICKED, 1)); edit(q(r), ticked(ORIGINAL), bot(), later(TICKED, 2)); } },
  { name: "a box posted already ticked", forge: (r) => { untick(r); q(r).body = ticked(ORIGINAL); } },
];

// Records that are not forgeries of a person but of GitHub's record itself, or are ambiguous: fail closed.
export const UNREADABLE: Forgery[] = [
  { name: "edit history cut short", forge: (r) => { q(r).userContentEdits.totalCount = 3; } },
  { name: "edit history with a next page", forge: (r) => { q(r).userContentEdits.pageInfo.hasNextPage = true; } },
  { name: "comments with a next page", forge: (r) => { r.data.repository.issue.comments.pageInfo.hasNextPage = true; } },
  { name: "comments cut short", forge: (r) => { r.data.repository.issue.comments.totalCount = 4; } },
  { name: "an edit with no text", forge: (r) => { q(r).userContentEdits.nodes[0].diff = null; } },
  { name: "a deleted edit", forge: (r) => { q(r).userContentEdits.nodes[1].deletedAt = TICKED; } },
  { name: "live text not the newest edit", forge: (r) => { q(r).body = ORIGINAL; } },
  { name: "last editor not the newest edit's", forge: (r) => { q(r).editor = bot(); } },
  { name: "oldest version not the author's", forge: (r) => { q(r).userContentEdits.nodes[1].editor = jobSeeker(); } },
  { name: "edited, with no history", forge: (r) => { untick(r); q(r).lastEditedAt = TICKED; } },
  { name: "an unreadable time", forge: (r) => { q(r).userContentEdits.nodes[0].editedAt = "yesterday"; } },
  { name: "no record", forge: (r) => { delete r.data; } },
  { name: "no fingerprint", forge: (_, ask) => { ask.fingerprint = ""; } },
  { name: "no now", forge: (_, ask) => { (ask as any).now = undefined; } },
  { name: "not a question ID", forge: (_, ask) => { ask.id = "852-test"; } },
  { name: "the question asked twice", forge: (r) => { comment(r, ORIGINAL, { author: bot(), at: later(ASKED, 1) }); } },
  { name: "the question asked again by a stranger", forge: (r) => { comment(r, ORIGINAL, { author: { __typename: "User", login: "someone", databaseId: 2 }, at: later(ASKED, 1) }); } },
  { name: "the question asked by someone other than the bot", forge: (r) => { q(r).author = { __typename: "User", login: "codeapplied-navigator", databaseId: 340750152 }; q(r).userContentEdits.nodes[1].editor = q(r).author; } },
  { name: "ticked, then unticked", forge: (r) => { edit(q(r), ORIGINAL, jobSeeker(), later(TICKED, 1)); } },
  { name: "two answers: a tick and a reply", forge: (r) => { comment(r, `${ID} yes`); } },
  { name: "two answers: two replies", forge: (r) => { untick(r); comment(r, `${ID} yes`); comment(r, `${ID} yes, sure`, { at: later(TICKED, 7) }); } },
  { name: "no answer at all", forge: (r) => { untick(r); } },
  { name: "now before the question", forge: (_, ask) => { ask.now = new Date(Date.parse(ASKED) - 1000); } },
];

// The fixed-seed loop: the live tick with 1 to 3 random edits. The named cases above can cancel when stacked
// (one removes the tick, another adds a lone reply), so the loop uses smaller edits instead. Each one alone
// leaves the record invalid, sets its field to a value other than the valid one, and keeps the record
// self-consistent where a forger would (an edit's editor and the comment's editor changed together), so the
// check has to judge the forgery, not trip on a mismatch. None removes the tick, so a reply never stands alone.
export function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rand = () => number;
const pick = <T>(rand: Rand, xs: T[]): T => xs[Math.floor(rand() * xs.length)];
const word = (rand: Rand) => Array.from({ length: 1 + Math.floor(rand() * 12) }, () => pick(rand, [..."abcdefghijklmnopqrstuvwxyz-[]0123456789"])).join("");
// Another actor: one of type, login or account number changed to anything but the valid one's.
function other(rand: Rand, valid: any) {
  const a = { ...valid };
  const field = pick(rand, ["__typename", "login", "databaseId"]);
  if (field === "__typename") a.__typename = pick(rand, ["User", "Bot", "Organization", "Mannequin", "EnterpriseUserAccount"].filter((t) => t !== valid.__typename));
  else if (field === "login") a.login = pick(rand, [valid.login.toUpperCase(), `${valid.login}[bot]`, `${valid.login}-`, word(rand)].filter((l) => l !== valid.login));
  else a.databaseId = pick(rand, [valid.databaseId + 1, valid.databaseId - 1, 0, Math.floor(rand() * 1e9) + 1].filter((d) => d !== valid.databaseId));
  return a;
}
const tickEdit = (r: any) => q(r).userContentEdits.nodes[0];
const postEdit = (r: any) => q(r).userContentEdits.nodes[1];
const LIMIT = Date.parse(ASKED) + 24 * 3600_000;
const iso = (t: number) => new Date(t).toISOString().replace(".000", "");

export const EDITS: { name: string; forge: (r: any, ask: Ask, rand: Rand) => void }[] = [
  { name: "the tick's editor swapped", forge: (r, _, rand) => { const a = other(rand, jobSeeker()); tickEdit(r).editor = a; q(r).editor = a; } },
  { name: "the asker swapped", forge: (r, _, rand) => { const a = other(rand, bot()); q(r).author = a; postEdit(r).editor = a; } },
  { name: "the tick moved past expiry", forge: (r, _, rand) => { const t = iso(LIMIT + 1000 + Math.floor(rand() * 7 * 864e5)); tickEdit(r).editedAt = t; q(r).lastEditedAt = t; } },
  { name: "the tick moved before the question", forge: (r, _, rand) => { const t = iso(Date.parse(ASKED) - 1000 - Math.floor(rand() * 864e5)); tickEdit(r).editedAt = t; q(r).lastEditedAt = t; } },
  { name: "the question's words changed", forge: (r, _, rand) => {
    const text: string = q(r).body;
    const mark = text.indexOf(`[x] ${ID}`) + 1;
    let i = Math.floor(rand() * text.length);
    if (i === mark) i = (i + 3) % text.length;
    const c = pick(rand, [..."aZ9 .\n#"].filter((ch) => ch !== text[i]));
    const forged = text.slice(0, i) + c + text.slice(i + 1);
    tickEdit(r).diff = forged; q(r).body = forged;
  } },
  { name: "the plan's fingerprint changed", forge: (_, ask, rand) => { ask.fingerprint = fingerprint(ORIGINAL + word(rand)); } },
  { name: "now past expiry", forge: (_, ask, rand) => { ask.now = new Date(LIMIT + 1000 + Math.floor(rand() * 30 * 864e5)); } },
  { name: "another question's ID", forge: (_, ask, rand) => { ask.id = pick(rand, [`Q-852-${word(rand).replace(/[^a-z0-9]/g, "") || "x"}`, `Q-${Math.floor(rand() * 900)}-test`].filter((i) => i !== ID)); } },
  { name: "already used", forge: (r, _, rand) => { comment(r, usedMarker(ID), { author: pick(rand, [bot(), jobSeeker(), other(rand, bot())]) }); } },
  { name: "asked twice", forge: (r, _, rand) => { comment(r, ORIGINAL, { author: pick(rand, [bot(), other(rand, bot())]), at: iso(Date.parse(ASKED) + 1000) }); } },
  { name: "a second answer", forge: (r) => { comment(r, `${ID} yes`); } },
  { name: "a re-save by someone else", forge: (r, _, rand) => { edit(q(r), q(r).body, pick(rand, [bot(), other(rand, jobSeeker())]), iso(Date.parse(TICKED) + 1000)); } },
  { name: "a version missing", forge: (r, _, rand) => { q(r).userContentEdits.totalCount += 1 + Math.floor(rand() * 3); } },
];

export function* generated(seed: number, count: number) {
  const rand = mulberry32(seed);
  for (let n = 0; n < count; n++) {
    const picks = Array.from({ length: 1 + Math.floor(rand() * 3) }, () => pick(rand, EDITS));
    const r = live();
    const ask = baseAsk();
    for (const p of picks) p.forge(r, ask, rand);
    yield { names: picks.map((p) => p.name), r, ask };
  }
}
