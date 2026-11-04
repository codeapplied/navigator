// ESCO, the shared skill list (#755): search its public API, and save an entry
// with every parent up to the top of its hierarchy (esco_entry, esco_parent),
// so later reads need no network. Nothing installed; the API needs no key.
//
// Run:
//   bun scripts/portfolio/esco.ts search "<words>"   top hits: uri, label, the words matched
//   saving: const tree = await readTree(uri); then saveTree(db, tree, today) inside withWrite
import type { Database } from "bun:sqlite";

const API = "https://ec.europa.eu/esco/api";
type Fetch = (url: string) => Promise<any>;
const getJson: Fetch = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`ESCO ${res.status} for ${url}`);
  return res.json();
};

export async function search(text: string, limit = 8, get: Fetch = getJson) {
  const j = await get(`${API}/search?text=${encodeURIComponent(text)}&type=skill&language=en&limit=${limit}`);
  return (j._embedded?.results ?? []).map((x: any) => ({ uri: x.uri, label: x.title, matched: x.searchHit }));
}

const kindOf = (uri: string) => (/\/skill\/[0-9a-f]{8}-/.test(uri) ? "skill" : "group");

// Reads one entry and its broader skills and hierarchy concepts, recursively.
export async function readTree(uri: string, get: Fetch = getJson) {
  const entries = new Map<string, { uri: string; label: string; kind: string }>();
  const parents: [string, string][] = [];
  const queue = [uri];
  while (queue.length) {
    const u = queue.shift()!;
    if (entries.has(u)) continue;
    const kind = kindOf(u);
    const j = await get(`${API}/resource/${kind === "skill" ? "skill" : "concept"}?uri=${encodeURIComponent(u)}&language=en`);
    entries.set(u, { uri: u, label: j.title, kind });
    for (const link of [...(j._links?.broaderSkill ?? []), ...(j._links?.broaderHierarchyConcept ?? []), ...(j._links?.broaderConcept ?? [])]) {
      if (!link.uri || /\/concept-scheme\//.test(link.uri)) continue;
      parents.push([u, link.uri]);
      queue.push(link.uri);
    }
  }
  return { entries: [...entries.values()], parents };
}

// Synchronous, so it runs inside withWrite: read the tree first, then save it.
export function saveTree(db: Database, { entries, parents }: Awaited<ReturnType<typeof readTree>>, today: string) {
  for (const e of entries) db.query("INSERT OR IGNORE INTO esco_entry (uri, label, kind, read_on) VALUES (?, ?, ?, ?)").run(e.uri, e.label, e.kind, today);
  for (const [u, p] of parents) db.query("INSERT OR IGNORE INTO esco_parent (uri, parent_uri) VALUES (?, ?)").run(u, p);
  return entries[0];
}

if (import.meta.main) {
  const [cmd, text] = process.argv.slice(2);
  if (cmd !== "search" || !text) throw new Error('usage: esco.ts search "<words>"');
  for (const h of await search(text)) console.log(`${h.uri}\t${h.label}\t(${h.matched})`);
}
