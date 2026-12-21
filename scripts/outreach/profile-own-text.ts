// What a LinkedIn profile snapshot says in the person's OWN voice (#1215). A snapshot also holds suggested-profile cards
// ("Explore Premium profiles"), ads in other frames, and posts the person only reposted; a line from those is somebody
// else's words. Round 4 of #1190 quoted a suggested card's headline as the person's own (Prasad Vite, 2026-12-21).
// This keeps only: the profile card and About before the suggested cards, and posts whose author is the person.
// Usage: bun scripts/outreach/profile-own-text.ts <snapshot.yml> [--min 40]

export type OwnLine = { kind: "profile" | "post"; text: string };
export type OwnText = { name: string; own: OwnLine[]; dropped: { why: string; text: string }[] };

const CUTS = /^(Explore Premium profiles|People also viewed|More profiles for you|People you may know|Pages for you|Show more profiles)/;

export function ownText(yml: string, min = 40): OwnText {
  const lines = yml.split("\n");
  const heading = (l: string) => /^\s*- heading "([^"]+)" \[level=2\] \[ref=(f\d+)e\d+\]/.exec(l);
  let name = "";
  let frame = "";
  let start = -1;
  let first = true;
  for (let i = 0; i < lines.length; i++) {
    const m = heading(lines[i]);
    if (!m) continue;
    // The first level-2 heading of an English page is "N notifications"; any other language would not match the cut
    // headings either, so a translated page stops here instead of letting suggested cards through.
    if (first) { first = false; if (!/^\d+ notifications?/i.test(m[1])) throw new Error(`first level-2 heading is "${m[1]}", not "N notifications": the page is not in English or not a profile; stop and show the job seeker`); continue; }
    if (!CUTS.test(m[1])) { name = m[1]; frame = m[2]; start = i; break; }
  }
  if (start < 0) throw new Error("no profile heading found: not a LinkedIn profile snapshot; stop and show the job seeker");
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = heading(lines[i]);
    if (m && CUTS.test(m[1]) && m[2] === frame) { end = i; break; }
  }
  const own: OwnLine[] = [];
  const dropped: { why: string; text: string }[] = [];
  let poster: string | null = null;
  let lastFrame = frame;
  let otherIndent = -1; // indent of the line that entered another frame (an iframe or an ad)
  for (let i = start; i < end; i++) {
    const l = lines[i];
    const indent = l.length - l.trimStart().length;
    const h = heading(l);
    if (h && h[2] === frame && i > start) poster = null; // a new section of the main page ends the post run
    const marker = /Open control menu for post by ([^"]+)"/.exec(l);
    if (marker) { poster = marker[1].trim(); continue; }
    const ref = /\[ref=(f\d+)e\d+\]/.exec(l);
    if (ref) {
      if (ref[1] !== frame && lastFrame === frame) otherIndent = indent;
      lastFrame = ref[1];
    } else if (lastFrame !== frame && indent <= otherIndent) lastFrame = frame; // back at the main page's depth
    const t = /^\s*- (?:paragraph|text)(?: \[[^\]]*\])?: ?(.*)$/.exec(l);
    if (!t) continue;
    const text = t[1].replace(/^"|"$/g, "").trim();
    if (text.length < min) continue;
    if (lastFrame !== frame) { dropped.push({ why: "other frame (an ad or a widget)", text }); continue; }
    if (poster === null) { own.push({ kind: "profile", text }); continue; }
    if (poster === name) own.push({ kind: "post", text });
    else dropped.push({ why: `post by ${poster}, not ${name}`, text });
  }
  return { name, own, dropped };
}

if (import.meta.main) {
  const path = process.argv[2];
  if (!path) { console.error("usage: bun scripts/outreach/profile-own-text.ts <snapshot.yml> [--min 40]"); process.exit(2); }
  const minI = process.argv.indexOf("--min");
  const r = ownText(await Bun.file(path).text(), minI > 0 ? Number(process.argv[minI + 1]) : 40);
  console.log(`# ${r.name}: ${r.own.length} line(s) in their own voice, ${r.dropped.length} dropped (other people's words)`);
  for (const o of r.own) console.log(`[${o.kind}] ${o.text}`);
  for (const d of r.dropped) console.log(`[dropped: ${d.why}] ${d.text.slice(0, 100)}`);
}
