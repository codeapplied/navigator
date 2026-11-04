import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema } from "./schema";
import { readTree, saveTree, search } from "./esco";

const LEAF = "http://data.europa.eu/esco/skill/a9e6718b-b9d8-44c2-b06e-85ceed9d144c";
const pages: Record<string, any> = {
  [LEAF]: { title: "use logical reasoning", _links: { broaderHierarchyConcept: [{ uri: "http://data.europa.eu/esco/skill/S2.7.0" }] } },
  "http://data.europa.eu/esco/skill/S2.7.0": { title: "analysing and evaluating information and data", _links: { broaderConcept: [{ uri: "http://data.europa.eu/esco/skill/S2.7" }] } },
  "http://data.europa.eu/esco/skill/S2.7": { title: "analysing and evaluating", _links: { broaderConcept: [{ uri: "http://data.europa.eu/esco/skill/S2" }] } },
  "http://data.europa.eu/esco/skill/S2": { title: "information skills", _links: { isInScheme: [{ uri: "http://data.europa.eu/esco/concept-scheme/skills" }] } },
};
const fake = async (url: string) => {
  if (url.includes("/search?")) return { _embedded: { results: [{ uri: LEAF, title: "use logical reasoning", searchHit: "think critically" }] } };
  return pages[decodeURIComponent(new URL(url).searchParams.get("uri")!)];
};

test("search returns uri, label and the words ESCO matched", async () => {
  expect(await search("critical thinking", 3, fake)).toEqual([{ uri: LEAF, label: "use logical reasoning", matched: "think critically" }]);
});

test("an entry is saved with every parent up to the top, and saving twice adds nothing", async () => {
  const db = new Database(":memory:");
  createSchema(db);
  const tree = await readTree(LEAF, fake);
  saveTree(db, tree, "2026-11-04");
  saveTree(db, tree, "2026-11-04");
  expect(db.query("SELECT uri, kind FROM esco_entry ORDER BY uri").all()).toEqual([
    { uri: "http://data.europa.eu/esco/skill/S2", kind: "group" },
    { uri: "http://data.europa.eu/esco/skill/S2.7", kind: "group" },
    { uri: "http://data.europa.eu/esco/skill/S2.7.0", kind: "group" },
    { uri: LEAF, kind: "skill" },
  ]);
  expect((db.query("SELECT count(*) n FROM esco_parent").get() as any).n).toBe(3);
});
