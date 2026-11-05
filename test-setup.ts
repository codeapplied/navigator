// Loaded before every test file (bunfig.toml): points the Drafts root at a temp
// folder, so a test that finalizes or sends cannot empty the live Drafts (#774).
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.NAVIGATOR_DRAFTS ??= mkdtempSync(join(tmpdir(), "navigator-drafts-"));
