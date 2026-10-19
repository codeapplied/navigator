// The account switch's logic (#478), kept free of the engine so plain bun tests it:
// scripts/vm/account-switch.test.ts. The swap itself is scripts/vm/claude-account.

export type Limit = { kind: string; percentUsed: number; resetsAt?: string }

export type Ask =
  | { kind: 'list' }
  | { kind: 'save' }
  | { kind: 'use'; name: string }
  | { kind: 'bad'; why: string }

const NAME = /^[A-Za-z0-9._+-]+$/

// `/account` lists, `/account save` keeps the signed-in login, `/account <name>` swaps.
export const parse = (args: string): Ask => {
  const words = args.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0 || words[0] === 'list') return { kind: 'list' }
  if (words.length > 1) return { kind: 'bad', why: 'one account name at a time: /account <name>' }
  if (words[0] === 'save') return { kind: 'save' }
  if (!NAME.test(words[0]) || words[0] === '.' || words[0] === '..') return { kind: 'bad', why: `not an account name: ${words[0]}` }
  return { kind: 'use', name: words[0] }
}

// The command line claude-account runs for an ask.
export const argv = (ask: Ask): string[] =>
  ask.kind === 'use' ? ['claude-account', 'use', ask.name] : ask.kind === 'save' ? ['claude-account', 'save'] : ['claude-account', 'list']

// Names in `claude-account list` output; the signed-in one is marked `* `.
export const accounts = (listOut: string) =>
  listOut
    .split('\n')
    .map((l) => l.match(/^(\*?)\s*([A-Za-z0-9._+-]+)$/))
    .filter((m): m is RegExpMatchArray => m !== null)
    .map((m) => ({ name: m[2], current: m[1] === '*' }))

const fiveHour = (limits: readonly Limit[]) => limits.find((l) => l.kind === 'five_hour')

// The status line: whose login this chat runs on and how much of its 5-hour window is used.
export const statusText = (name: string, limits: readonly Limit[]) => {
  if (!name) return undefined
  const w = fiveHour(limits)
  return w ? `👤 ${name} · 5h ${Math.round(w.percentUsed)}%` : `👤 ${name}`
}

export const NEAR = 90

// A toast once per 5-hour window when it nears its end or is used up, naming the accounts to switch to.
// `warned` holds the windows already warned about (by resetsAt and level), so a window warns at most twice.
export const limitToast = (name: string, limits: readonly Limit[], others: readonly string[], warned: ReadonlySet<string>) => {
  const w = fiveHour(limits)
  if (!name || !w || w.percentUsed < NEAR) return undefined
  const level = w.percentUsed >= 100 ? 'out' : 'near'
  const key = `${w.resetsAt ?? ''}|${level}`
  if (warned.has(key)) return undefined
  const to = others.length ? others.map((o) => `/account ${o}`).join(' or ') : 'save another account first: /login, then /account save'
  const what = level === 'out' ? `${name}'s 5-hour limit is used up` : `${name} is at ${Math.round(w.percentUsed)}% of its 5-hour limit`
  return { key, text: `${what} · switch: ${to}` }
}

// The account pane (#486): one card per saved account, side by side (layout C2).

// A saved account's details, as `claude-account info` gives them (never the login).
export type Info = { name: string; current: boolean; email: string; plan: string; billing: string; since: string; extra: boolean }

// An account's usage as last read: the windows and when (ms since 1970).
export type Reading = { limits: Limit[]; at: number }

export type Row = { label: string; bar: string; pct: string; when: string }
export type Card = { name: string; active: boolean; plan: string; rows: Row[]; detail: string }

export const infos = (json: string): Info[] => {
  try {
    const v = JSON.parse(json)
    return Array.isArray(v) ? v.filter((i) => i && typeof i.name === 'string') : []
  } catch {
    return []
  }
}

const PLAN: Record<string, string> = { claude_pro: 'Pro', claude_max: 'Max', claude_team: 'Team', claude_enterprise: 'Enterprise' }
const BILLING: Record<string, string> = { apple_subscription: 'App Store', google_play_subscription: 'Google Play', stripe_subscription: 'card' }
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export const planLabel = (i: Info) => [PLAN[i.plan] ?? (i.plan || '?'), BILLING[i.billing] ?? i.billing].filter(Boolean).join(' · ')

export const sinceLabel = (since: string) => {
  const m = since.match(/^(\d{4})-(\d{2})/)
  return m ? `since ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : ''
}

export const detailLine = (i: Info) => [sinceLabel(i.since), `extra ${i.extra ? 'on' : 'off'}`].filter(Boolean).join(' · ')

export const bar = (pct: number, width = 10) => {
  const full = Math.max(0, Math.min(width, Math.round((pct / 100) * width)))
  return '▓'.repeat(full) + '░'.repeat(width - full)
}

// Times in IST, the job seeker's clock: HH:MM today or within a day, else the weekday.
const IST = 330 * 60 * 1000
const hhmm = (ms: number) => {
  const d = new Date(ms + IST)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
}
export const resetLabel = (iso: string | undefined, now: number) => {
  if (!iso) return ''
  const t = Date.parse(iso)
  if (Number.isNaN(t)) return ''
  return t - now < 24 * 3600 * 1000 ? `↻${hhmm(t)}` : `↻${DAYS[new Date(t + IST).getUTCDay()]}`
}
export const atLabel = (at: number, now: number) => (now - at < 24 * 3600 * 1000 ? `@${hhmm(at)}` : `@${DAYS[new Date(at + IST).getUTCDay()]} ${hhmm(at)}`)

const WINDOWS: [string, string][] = [
  ['five_hour', '5h'],
  ['seven_day', '7d'],
]

// The cards: the active account from the live reading, the others from their last one, with its time.
export const cards = (list: readonly Info[], readings: Record<string, Reading | undefined>, live: readonly Limit[], now: number): Card[] =>
  list.map((i) => {
    const r = i.current && live.length ? { limits: [...live], at: now } : readings[i.name]
    const rows = WINDOWS.map(([kind, label]) => {
      const w = r?.limits.find((l) => l.kind === kind)
      if (!w) return { label, bar: bar(0).replace(/▓/g, '░'), pct: '–', when: '' }
      return { label, bar: bar(w.percentUsed), pct: `${Math.round(w.percentUsed)}%`, when: i.current ? resetLabel(w.resetsAt, now) : kind === 'five_hour' && r ? atLabel(r.at, now) : '' }
    })
    return { name: i.name, active: i.current, plan: planLabel(i), rows, detail: detailLine(i) }
  })

// What the command shows: claude-account's own words, or how it failed.
export const reply = (ask: Ask, r: { exitCode: number; stdout: string; stderr: string }) => {
  const out = r.stdout.trim()
  const err = r.stderr.trim()
  if (r.exitCode !== 0) return err || `claude-account stopped (exit ${r.exitCode})`
  if (ask.kind === 'list') return out ? `${out}\n(/account <name> to switch)` : 'no saved accounts'
  if (ask.kind === 'use' && out.startsWith('now ')) return `${out}: every chat's next request uses it`
  return out
}
