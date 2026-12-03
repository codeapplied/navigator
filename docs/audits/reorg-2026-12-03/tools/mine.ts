import { readdirSync, readFileSync, writeFileSync, statSync } from "fs";
import { join } from "path";
const root = process.env.HOME + "/.claude/projects";
const dirs = readdirSync(root).filter(d => d.startsWith("-home-joy-navigator"));
const files: string[] = [];
for (const d of dirs) for (const f of readdirSync(join(root, d))) if (f.endsWith(".jsonl")) files.push(join(root, d, f));
const q = (s: string) => `"${s.replace(/"/g, '""').replace(/\s+/g, " ")}"`;
const edits: string[] = ["file,tool,session,folder,timestamp,trigger_prompt"];
const wording = new Map<string, {n: number; sessions: Set<string>; ex: string}>();
const RX = /\b(ingest(?:ed|ing|ion)?|import(?:ed|ing)?|absorb|digest|capture|jot|process (?:the )?inbox|read-?back|seed|add (?:this|these|it) to|put (?:this|these|it) in|save (?:this|these|it)|store (?:this|these|it)|log (?:this|these|it)|note (?:this|these|it)|remember (?:this|that)|file (?:this|these|it)|recall|drop (?:this|these) in|sync)\b/gi;
let nPrompts = 0;
for (const f of files) {
  const folder = f.split("/").slice(-2)[0].replace("-home-joy-navigator", "") || "main";
  let sid = f.split("/").pop()!.replace(".jsonl", "");
  let trigger = "";
  for (const line of readFileSync(f, "utf8").split("\n")) {
    if (!line) continue;
    let o: any; try { o = JSON.parse(line); } catch { continue; }
    if (o.type === "user" && o.message) {
      const c = o.message.content;
      let t = "";
      if (typeof c === "string") t = c;
      else if (Array.isArray(c)) t = c.filter((x: any) => x.type === "text").map((x: any) => x.text).join(" ");
      if (t && !t.startsWith("<system-reminder") && !t.startsWith("<task-notification") && !o.isMeta && !t.startsWith("[SYSTEM") && !t.startsWith("<cross-session")) {
        trigger = t.slice(0, 220); nPrompts++;
        for (const m of t.slice(0, 1500).matchAll(RX)) {
          const w = m[0].toLowerCase();
          const e = wording.get(w) ?? { n: 0, sessions: new Set(), ex: "" };
          e.n++; e.sessions.add(sid); if (!e.ex) e.ex = t.slice(Math.max(0, m.index! - 40), m.index! + 80).replace(/\s+/g, " ");
          wording.set(w, e);
        }
      }
    } else if (o.type === "assistant" && Array.isArray(o.message?.content)) {
      for (const b of o.message.content) {
        if (b.type === "tool_use" && ["Write", "Edit", "MultiEdit", "NotebookEdit"].includes(b.name)) {
          const p = b.input?.file_path ?? b.input?.notebook_path;
          if (p) edits.push([q(p), b.name, sid, q(folder), o.timestamp ?? "", q(trigger)].join(","));
        }
      }
    }
  }
}
writeFileSync("scratch/audit/edits.csv", edits.join("\n") + "\n");
const rows = [...wording.entries()].sort((a, b) => b[1].n - a[1].n).map(([w, e]) => `${w},${e.n},${e.sessions.size},${q(e.ex)}`);
writeFileSync("scratch/audit/wordings.csv", "wording,count,sessions,example\n" + rows.join("\n") + "\n");
console.log({ files: files.length, prompts: nPrompts, edits: edits.length - 1, wordings: wording.size });
