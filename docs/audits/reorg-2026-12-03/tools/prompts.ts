import { readdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
const root = process.env.HOME + "/.claude/projects";
const out: string[] = ["session,folder,timestamp,len,prompt"];
const q = (s: string) => `"${s.replace(/"/g, '""').replace(/\s+/g, " ")}"`;
for (const d of readdirSync(root).filter(d => d.startsWith("-home-joy-navigator")))
  for (const f of readdirSync(join(root, d)).filter(f => f.endsWith(".jsonl"))) {
    for (const line of readFileSync(join(root, d, f), "utf8").split("\n")) {
      if (!line.includes('"type":"user"')) continue;
      let o: any; try { o = JSON.parse(line); } catch { continue; }
      if (o.type !== "user" || o.isMeta || o.toolUseResult) continue;
      const c = o.message?.content;
      const t = typeof c === "string" ? c : Array.isArray(c) ? c.filter((x: any) => x.type === "text").map((x: any) => x.text).join(" ") : "";
      if (!t || /^<(system-reminder|task-notification|cross-session|command-)|^\[SYSTEM/.test(t.trim())) continue;
      out.push([f.replace(".jsonl", ""), q(d.replace("-home-joy-navigator", "") || "main"), o.timestamp ?? "", t.length, q(t.slice(0, 400))].join(","));
    }
  }
writeFileSync("prompts.csv", out.join("\n") + "\n"); console.log(out.length - 1);
