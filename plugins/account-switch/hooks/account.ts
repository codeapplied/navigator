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

// Whose usage a reading is (#927). A reply sent on account A that lands after a swap to B still carries
// A's figures, so the signed-in name alone would file A's reading under B. Each account's 5-hour window
// ends at its own time: a reading whose window end matches another account's last known one is that
// account's. No match (a new window, or no reading yet) keeps the signed-in name. Limit: a reply sent on A
// just before A's window rolled over, landing after the swap, is still filed under B.
export const ownerOf = (name: string, limits: readonly Limit[], readings: Readonly<Record<string, Reading | undefined>>) => {
  const end = fiveHour(limits)?.resetsAt
  if (!end || fiveHour(readings[name]?.limits ?? [])?.resetsAt === end) return name
  const other = Object.keys(readings).find((n) => n !== name && fiveHour(readings[n]?.limits ?? [])?.resetsAt === end)
  return other ?? name
}

export const NEAR = 90

// A toast once per 5-hour window when it nears its end or is used up, naming the accounts to switch to.
// `warned` holds the windows already warned about (by resetsAt and level), so a window warns at most twice.
// `others` are the accounts with room; `saved` counts every other saved one, so none with room reads
// as a wait for the reset, the same as account-alert's flash (#927, D6).
export const limitToast = (name: string, limits: readonly Limit[], others: readonly string[], warned: ReadonlySet<string>, at = NEAR, saved = others.length) => {
  const w = fiveHour(limits)
  if (!name || !w || w.percentUsed < at) return undefined
  const level = w.percentUsed >= 100 ? 'out' : 'near'
  const key = `${w.resetsAt ?? ''}|${level}`
  if (warned.has(key)) return undefined
  const what = level === 'out' ? `${name}'s 5-hour limit is used up` : `${name} is at ${Math.round(w.percentUsed)}% of its 5-hour limit`
  if (!others.length && saved) return { key, text: `${what} · no other account has room: chats wait for the reset` }
  const to = others.length ? others.map((o) => `/account ${o}`).join(' or ') : 'save another account first: /login, then /account save'
  return { key, text: `${what} · switch: ${to}` }
}

// The account pane (#486): one card per saved account, side by side (layout C2).

// A saved account's details, as `claude-account info` gives them (never the login).
export type Info = { name: string; current: boolean; email: string; plan: string; billing: string; since: string; extra: boolean }

// An account's usage as last read: the windows and when (ms since 1970).
export type Reading = { limits: Limit[]; at: number }

// Level colours of the C1 bar (#491): green below 70%, yellow 70-90%, red from 90%; `none` before any reading.
export type Level = 'ok' | 'warn' | 'high' | 'none'
export type Row = { label: string; fill: number; level: Level; pct: string; when: string }
export type Card = { name: string; active: boolean; plan: string; rows: Row[]; room: boolean; context?: string; renews: string; detail: string }
export type Switch = { at: number; from: string; to: string }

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

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`

// The renewal day guessed from the subscription date: `~` because monthly billing on that day is unverified (#491).
export const renewsLabel = (since: string) => {
  const m = since.match(/^\d{4}-\d{2}-(\d{2})/)
  return m ? `renews ~${ordinal(Number(m[1]))}` : ''
}

export const datesLine = (i: Info) => [sinceLabel(i.since), renewsLabel(i.since)].filter(Boolean).join(' · ')
export const detailLine = (i: Info) => `extra usage ${i.extra ? 'on' : 'off'}`

export const level = (pct: number): Level => (pct >= 90 ? 'high' : pct >= 70 ? 'warn' : 'ok')
export const cells = (pct: number, width = 10) => Math.max(0, Math.min(width, Math.round((pct / 100) * width)))

// The C1 bar as plain text, for places with no colour (tests, a text fallback).
export const barText = (r: Row, width = 10) => '━'.repeat(r.fill) + '─'.repeat(width - r.fill)

// Times in IST, the job seeker's clock: HH:MM today or within a day, else the weekday.
const IST = 330 * 60 * 1000
export const hhmm = (ms: number) => {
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

const passed = (w: Limit, now: number) => !!w.resetsAt && Date.parse(w.resetsAt) <= now

// A window's use as it stands now: a window whose reset time has passed is back at 0 (#491, 1).
export const usedNow = (w: Limit | undefined, now: number) => (w ? (passed(w, now) ? 0 : w.percentUsed) : undefined)

const readingOf = (i: Info, readings: Record<string, Reading | undefined>, live: readonly Limit[], now: number) =>
  i.current && live.length ? { limits: [...live], at: now } : readings[i.name]

// The cards: the active account from the live reading, the others from their last one, with its time;
// a window past its reset shows `0% reset ✓`; `★ more room` on the account with the lower 5-hour use,
// the earlier reset breaking a tie.
export const cards = (
  list: readonly Info[],
  readings: Record<string, Reading | undefined>,
  live: readonly Limit[],
  now: number,
  context?: number,
): Card[] => {
  const room = moreRoom(list, readings, live, now)
  return list.map((i) => {
    const r = readingOf(i, readings, live, now)
    const rows = WINDOWS.map(([kind, label]): Row => {
      const w = r?.limits.find((l) => l.kind === kind)
      const used = usedNow(w, now)
      if (w === undefined || used === undefined) return { label, fill: 0, level: 'none', pct: '–', when: '' }
      const when = passed(w, now) ? 'reset ✓' : i.current ? resetLabel(w.resetsAt, now) : kind === 'five_hour' && r ? atLabel(r.at, now) : ''
      return { label, fill: cells(used), level: level(used), pct: `${Math.round(used)}%`, when }
    })
    return {
      name: i.name,
      active: i.current,
      plan: planLabel(i),
      rows,
      room: room === i.name,
      ...(i.current && context !== undefined ? { context: `context ${Math.round(context)}%` } : {}),
      renews: datesLine(i),
      detail: detailLine(i),
    }
  })
}

// The account with more room: the lowest 5-hour use now, then the earliest reset; none with fewer than two read.
export const moreRoom = (list: readonly Info[], readings: Record<string, Reading | undefined>, live: readonly Limit[], now: number) => {
  const known = list
    .map((i) => {
      const w = readingOf(i, readings, live, now)?.limits.find((l) => l.kind === 'five_hour')
      const used = usedNow(w, now)
      const reset = w?.resetsAt && !passed(w, now) ? Date.parse(w.resetsAt) : now
      return used === undefined ? undefined : { name: i.name, used: Math.round(used), reset }
    })
    .filter((k): k is { name: string; used: number; reset: number } => k !== undefined)
  if (known.length < 2) return undefined
  known.sort((a, b) => a.used - b.used || a.reset - b.reset)
  const [best, next] = known
  return best.used === next.used && best.reset === next.reset ? undefined : best.name
}

// One line with each account's 7-day use (#491, 14).
export const weekLine = (cs: readonly Card[]) => {
  const parts = cs.map((c) => ({ c, r: c.rows.find((r) => r.label === '7d') })).filter((x) => x.r && x.r.pct !== '–')
  return parts.length ? `this week (7d): ${parts.map((x) => `${x.c.name} ${x.r!.pct}`).join(' · ')}` : ''
}

// After a switch: where Remote Control is now (#491, 5), and the last switches (13).
export const phoneNote = (to: string) => `open ${to} in the phone app for Remote Control`
export const logSwitch = (log: readonly Switch[], s: Switch, keep = 3) => [s, ...log].slice(0, keep)
export const logLines = (log: readonly Switch[]) => log.map((s) => `${hhmm(s.at)} ${s.from || '?'} → ${s.to}`)

// The reset reminder (#491, 10): the earliest future 5-hour reset among the accounts not signed in.
export const nextReset = (list: readonly Info[], readings: Record<string, Reading | undefined>, now: number) => {
  let best: { name: string; at: number } | undefined
  for (const i of list) {
    if (i.current) continue
    const w = readings[i.name]?.limits.find((l) => l.kind === 'five_hour')
    const at = w?.resetsAt ? Date.parse(w.resetsAt) : NaN
    if (!Number.isNaN(at) && at > now && (w?.percentUsed ?? 0) > 0 && (!best || at < best.at)) best = { name: i.name, at }
  }
  return best
}
export const reminderText = (name: string) => `${name} reset · Switch back: /account ${name}`

// The failover's choice (#927). From the readings in the 2026-11-11 usage log, a busy VM climbs 98% to
// 100% in 1 to 4 minutes and one reply adds up to 7 points, so 90% leaves a reply's room plus minutes.
export const SWITCH_AT = 90
export type Plan = { kind: 'stay'; why: string } | { kind: 'swap'; to: string; why: string }

// Swap when the signed-in account's 5-hour or 7-day use reaches `at`, to the saved account with the
// most 5-hour room whose windows are both under `at` (a window past its reset counts as 0). Every other
// account near its limit too: stay, and the built-in wait for reset takes over (D6). An account never
// read is not picked: its use is unknown.
export const failoverPlan = (
  name: string,
  live: readonly Limit[],
  saved: readonly string[],
  readings: Readonly<Record<string, Reading | undefined>>,
  now: number,
  at = SWITCH_AT,
): Plan => {
  const use = (limits: readonly Limit[], kind: string) => usedNow(limits.find((l) => l.kind === kind), now)
  const five = use(live, 'five_hour')
  const seven = use(live, 'seven_day')
  if (five === undefined) return { kind: 'stay', why: 'no 5-hour reading yet' }
  if (five < at && (seven ?? 0) < at) return { kind: 'stay', why: `${name} at ${Math.round(five)}%, under ${at}%` }
  const room = saved
    .filter((n) => n !== name)
    .map((n) => {
      const limits = readings[n]?.limits ?? []
      return { n, five: use(limits, 'five_hour'), seven: use(limits, 'seven_day') ?? 0 }
    })
    .filter((o): o is { n: string; five: number; seven: number } => o.five !== undefined && o.five < at && o.seven < at)
    .sort((a, b) => a.five - b.five)
  const what = five >= at ? `5-hour ${Math.round(five)}%` : `7-day ${Math.round(seven ?? 0)}%`
  if (room.length === 0) return { kind: 'stay', why: `${name} at ${what}, and no other account has room: waiting for reset` }
  return { kind: 'swap', to: room[0].n, why: `${name} at ${what}; ${room[0].n} at ${Math.round(room[0].five)}%` }
}

// What the command shows: claude-account's own words, or how it failed.
export const reply = (ask: Ask, r: { exitCode: number; stdout: string; stderr: string }) => {
  const out = r.stdout.trim()
  const err = r.stderr.trim()
  if (r.exitCode !== 0) return err || `claude-account stopped (exit ${r.exitCode})`
  if (ask.kind === 'list') return out ? `${out}\n(/account <name> to switch)` : 'no saved accounts'
  if (ask.kind === 'use' && out.startsWith('now ')) return `${out}: every chat's next request uses it`
  return out
}

// account-alert at's answer (#927): the alert line in %, or undefined when the alert is off.
export const alertSetting = (out: string) => {
  const v = out.trim()
  if (v === 'off') return undefined
  const n = Number(v)
  return Number.isInteger(n) && n >= 50 && n <= 100 ? n : NEAR
}

// The cross-chat alert to hand to account-alert (#927, D8): once the signed-in account's 5-hour use reaches
// the line, naming the account failoverPlan picks, or none when every other is near too (D6). Keyed by the
// window, so a chat hands each window over once; account-alert itself sends once across all chats.
export const nearAlert = (
  name: string,
  live: readonly Limit[],
  saved: readonly string[],
  readings: Readonly<Record<string, Reading | undefined>>,
  now: number,
  at: number,
) => {
  const w = fiveHour(live)
  if (!name || !w?.resetsAt || (usedNow(w, now) ?? 0) < at) return undefined
  const plan = failoverPlan(name, live, saved, readings, now, at)
  const to = plan.kind === 'swap' ? [plan.to] : []
  return { key: `${name}@${w.resetsAt}`, argv: ['account-alert', 'near', name, String(Math.round(w.percentUsed)), w.resetsAt, ...to] }
}
