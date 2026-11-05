import { test, expect } from "bun:test";
import { Database } from "bun:sqlite";
import { createSchema } from "./schema";
import { readTree, saveTree, search, transversalGroups, markTransversal, TRANSVERSAL_TOPS } from "./esco";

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

test("transversal groups carry their top group down, and the view marks a Skill under a whole-person group (#756)", async () => {
  const [THINK, SOCIAL, ATT, APPLY] = Object.keys(TRANSVERSAL_TOPS);
  const tree: Record<string, any> = {
    [THINK]: { _links: {} },
    [SOCIAL]: { _links: { narrowerSkill: [{ uri: "esco:persuade" }] } },
    [ATT]: { _links: { narrowerConcept: [{ uri: "esco:values" }] } },
    "esco:values": { _links: { narrowerSkill: [{ uri: "esco:consider" }] } },
    [APPLY]: { _links: { narrowerSkill: [{ uri: "esco:programming" }] } },
  };
  const get = async (url: string) => tree[decodeURIComponent(new URL(url).searchParams.get("uri")!)];
  const groups = await transversalGroups(get);
  expect(groups.get("esco:consider")).toBe("attitudes and values");
  expect(groups.get("esco:programming")).toBe("application of knowledge");

  const db = new Database(":memory:");
  createSchema(db);
  db.exec(`
    INSERT INTO esco_entry (uri, label, kind, read_on) VALUES ('esco:consider', 'demonstrate consideration', 'skill', 'd'), ('esco:empathy', 'show empathy', 'skill', 'd'),
      ('esco:programming', 'computer programming', 'skill', 'd'), ('esco:python', 'Python', 'skill', 'd');
    INSERT INTO esco_parent VALUES ('esco:empathy', 'esco:consider'), ('esco:python', 'esco:programming');
    INSERT INTO profile_skill (name, esco_uri, onet_id) VALUES ('show empathy', 'esco:empathy', 'x'), ('Python', 'esco:python', 'x');
    INSERT INTO skill (name, kind, profile_skill_id) VALUES ('Customer empathy', 'skill', 1), ('Python', 'skill', 2);
  `);
  expect(markTransversal(db, groups)).toBe(2);
  expect(markTransversal(db, groups)).toBe(0);
  expect(db.query("SELECT name, whole_person FROM builder_skill_profile ORDER BY id").all()).toEqual([
    { name: "Customer empathy", whole_person: "attitudes and values" },
    { name: "Python", whole_person: null },
  ]);
});
