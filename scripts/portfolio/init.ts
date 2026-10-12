// Creates the live portfolio.db (scripts/data-dir.ts) from empty: schema only, plus the fixed
// competency list. No experience/chunk/Fact data — that's captured later,
// interactively, through a write session (scripts/portfolio/write.ts).
//
// See schema.ts for the schema itself and what changed versus the prototype.
//
// Run: bun scripts/portfolio/init.ts   (creates the live portfolio.db; refuses if it already exists)
import { Database } from "bun:sqlite";
import { existsSync } from "node:fs";
import { SCHEMA_SQL, COMPETENCY_SEED_SQL } from "./schema";
import { installHistoryTriggers } from "./history";
import { PORTFOLIO_DB } from "../data-dir";

const path = PORTFOLIO_DB;
if (existsSync(path)) {
  throw new Error(`${path} already exists; this script only creates an empty schema. Delete it first if you really mean to start over.`);
}

const db = new Database(path);
db.exec(SCHEMA_SQL);
db.exec(COMPETENCY_SEED_SQL);
installHistoryTriggers(db);
db.close(); // leave nothing holding the file open
console.log("created empty", path, "- schema + competency list only, no experience data yet");
