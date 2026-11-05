// ESCO, the shared skill list (#755): search its public API, and save an entry
// with every parent up to the top of its hierarchy (esco_entry, esco_parent),
// so later reads need no network. Nothing installed; the API needs no key.
//
// Run:
//   bun scripts/portfolio/esco.ts search "<words>"   top hits: uri, label, the words matched
//   bun scripts/portfolio/esco.ts transversal "<words>"   marks each saved entry's transversal group (#756)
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

// ESCO's transversal list (#756) has 4 top groups. Thinking, social
// interaction, and attitudes and values hold whole-person abilities (empathy,
// persuasion, leading others), which never print as a Skills word;
// application of knowledge holds digital and number skills, which may.
export const TRANSVERSAL_TOPS: Record<string, string> = {
  "http://data.europa.eu/esco/skill/a06a5a3f-07a9-40b3-bb7b-d93a960b1be5": "thinking",
  "http://data.europa.eu/esco/skill/8f18f987-33e2-4228-9efb-65de25d03330": "social interaction",
  "http://data.europa.eu/esco/skill/81c66e05-0b64-4cc5-8707-432f59fb6528": "attitudes and values",
  "http://data.europa.eu/esco/skill/4f663b30-1c49-4634-82e4-7e582b1551b7": "application of knowledge",
};

// Every group under each top, and the skills each group names, with its top.
// Walks narrowerConcept only (about 15 reads); a group's skills come from its
// own narrowerSkill list, unread.
export async function transversalGroups(get: Fetch = getJson): Promise<Map<string, string>> {
  const groups = new Map<string, string>();
  for (const [top, name] of Object.entries(TRANSVERSAL_TOPS)) {
    const queue = [top];
    const seen = new Set<string>();
    while (queue.length) {
      const u = queue.shift()!;
      if (seen.has(u)) continue;
      seen.add(u);
      groups.set(u, name);
      const j = await get(`${API}/resource/skill?uri=${encodeURIComponent(u)}&language=en`);
      for (const l of j._links?.narrowerSkill ?? []) if (l.uri) groups.set(l.uri, name);
      for (const l of j._links?.narrowerConcept ?? []) if (l.uri) queue.push(l.uri);
    }
  }
  return groups;
}

// Synchronous, for withWrite: sets transversal_group on each saved entry the map names.
export function markTransversal(db: Database, groups: Map<string, string>): number {
  let n = 0;
  for (const [uri, name] of groups) n += db.query("UPDATE esco_entry SET transversal_group = ? WHERE uri = ? AND transversal_group IS NOT ?").run(name, uri, name).changes;
  return n;
}

if (import.meta.main) {
  const [cmd, text] = process.argv.slice(2);
  if (cmd === "search" && text) {
    for (const h of await search(text)) console.log(`${h.uri}\t${h.label}\t(${h.matched})`);
  } else if (cmd === "transversal" && text) {
    const { withWrite } = await import("./write");
    const groups = await transversalGroups();
    withWrite(text, (db) => console.log(`marked ${markTransversal(db, groups)} entries`));
  } else throw new Error('usage: esco.ts search "<words>" | esco.ts transversal "<words>"');
}
