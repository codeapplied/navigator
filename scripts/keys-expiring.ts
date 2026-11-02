// VM keys that run out within 30 days, read from docs/vm-setup.md: each key's
// line there holds its date as **expires YYYY-MM-DD**, the one place the
// renew steps update. Days are whole IST calendar days.
//
// Run: bun scripts/keys-expiring.ts

export interface ExpiringKey { name: string; expires: string; days: number }

const WARN_DAYS = 30;
// The Gmail sign-in lasts 7 days (#741), so it warns 2 days ahead, not on every check for a month.
export const GMAIL_SIGNIN = "Gmail sign-in";
const warnDays = (name: string) => (name === GMAIL_SIGNIN ? 2 : WARN_DAYS);
const IST_MS =5.5 * 3_600_000;
export const VM_SETUP = new URL("../docs/vm-setup.md", import.meta.url).pathname;

export function istDate(d: Date, plusDays = 0): string {
  return new Date((istDay(d) + plusDays) * 86_400_000).toISOString().slice(0, 10);
}

// Rewrites the **expires** date on the named key's line; throws when no line holds it.
export function setExpires(doc: string, name: string, date: string): string {
  let hit = false;
  const out = doc
    .split("\n")
    .map((line) => {
      if (!line.startsWith(`- **${name}**`) || !/\*\*expires \d{4}-\d{2}-\d{2}\*\*/.test(line)) return line;
      hit = true;
      return line.replace(/\*\*expires \d{4}-\d{2}-\d{2}\*\*/, `**expires ${date}**`);
    })
    .join("\n");
  if (!hit) throw new Error(`no "- **${name}**" line with an **expires** date`);
  return out;
}

function istDay(d: Date): number {
  return Math.floor((d.getTime() + IST_MS) / 86_400_000);
}

export function keysExpiring(doc: string, now: Date): ExpiringKey[] {
  const out: ExpiringKey[] = [];
  for (const line of doc.split("\n")) {
    const expires = line.match(/\*\*expires (\d{4}-\d{2}-\d{2})\*\*/)?.[1];
    const name = line.match(/^- \*\*(.+?)\*\*/)?.[1];
    if (!expires || !name) continue;
    const days = Date.parse(`${expires}T00:00:00Z`) / 86_400_000 - istDay(now);
    if (days <= warnDays(name)) out.push({ name, expires, days });
  }
  return out.sort((a, b) => a.days - b.days);
}

if (import.meta.main) {
  for (const k of keysExpiring(await Bun.file(VM_SETUP).text(), new Date())) {
    const when = k.days < 0 ? `expired ${-k.days}d ago` : k.days === 0 ? "expires today" : `${k.days}d left`;
    console.log(`${k.name}: expires ${k.expires}, ${when} → renew: docs/vm-setup.md, ${k.name}`);
  }
}
