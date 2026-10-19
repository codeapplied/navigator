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

// What the command shows: claude-account's own words, or how it failed.
export const reply = (ask: Ask, r: { exitCode: number; stdout: string; stderr: string }) => {
  const out = r.stdout.trim()
  const err = r.stderr.trim()
  if (r.exitCode !== 0) return err || `claude-account stopped (exit ${r.exitCode})`
  if (ask.kind === 'list') return out ? `${out}\n(/account <name> to switch)` : 'no saved accounts'
  if (ask.kind === 'use' && out.startsWith('now ')) return `${out}: every chat's next request uses it`
  return out
}
