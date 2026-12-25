// What's waiting (navigator #553): reading the `whats-waiting` agent's report (.claude/agents/whats-waiting.md).
// The counts come from counting the report's lines, never from the model's own tally (the catch tray's
// lesson, #438: a helper's word alone can be wrong). Plain data in, plain data out.
import type { Report } from '../types'
export type { Report }

export const SECTIONS = ['Inbox', 'Read-backs', 'Applications', 'Issues', 'Parked'] as const
export type Section = (typeof SECTIONS)[number]

// What the helper is told; the agent file holds the steps.
export const PROMPT = "Run the what's-waiting report now, from the repo root /home/joy/navigator. Reply with the report only."

// The report split at its five headings, each with its `- ` item lines. Null when no heading is there:
// the helper answered with something else.
export function parseReport(text: string | undefined): Record<Section, string[]> | null {
  const out = Object.fromEntries(SECTIONS.map(s => [s, [] as string[]])) as Record<Section, string[]>
  let at: Section | null = null
  let seen = 0
  for (const raw of String(text ?? '').split('\n')) {
    const l = raw.trim()
    const head = SECTIONS.find(s => l === s)
    if (head) {
      at = head
      seen++
    } else if (at && l.startsWith('- ')) out[at].push(l.slice(2))
  }
  return seen >= 4 ? out : null
}

// `Inbox 2 · Read-backs 1 · Apps 3 · Issues 6 · Azure ₹1,911 this month`. Parked is not a count (it waits on
// an issue, not on the job seeker). The Azure line is shown beside the counts, not counted in Issues. Azure shows only when the report has its line.
// Issues: the Azure line is shown beside the counts; each `Alert:` line is one of the `Alerts:` count line's; the `Repeat failure:` lines count as one.
function count(sections: Record<Section, string[]>, s: Section): number {
  const items = sections[s].filter(l => !/^nothing waiting$/i.test(l) && !(s === 'Issues' && /^(Azure|Alert):/.test(l)))
  return s === 'Issues' ? items.filter(l => !/^Repeat failure:/.test(l)).length + (items.some(l => /^Repeat failure:/.test(l)) ? 1 : 0) : items.length
}

// The band's one number (#1318): everything counted in the counts line, Parked and Azure left out.
export function waitingTotal(sections: Record<Section, string[]>): number {
  return (['Inbox', 'Read-backs', 'Applications', 'Issues'] as const).reduce((sum, s) => sum + count(sections, s), 0)
}

export function countsLine(sections: Record<Section, string[]>): string {
  const n = (s: Section) => count(sections, s)
  const azure = sections.Issues.map(l => l.match(/^Azure:\s*(₹[\d,]+|[A-Z]{3} [\d,]+)\s+spent this month/)).find(Boolean)?.[1]
  return [`Inbox ${n('Inbox')}`, `Read-backs ${n('Read-backs')}`, `Apps ${n('Applications')}`, `Issues ${n('Issues')}`, ...(azure ? [`Azure ${azure} this month`] : [])].join(' · ')
}

// The helper's answer as a stored report, or why there is none.
export function settle(answer: string | undefined, at: number): { report: Report } | { warn: string } {
  const text = String(answer ?? '').trim()
  return parseReport(text) ? { report: { text, at } } : { warn: text ? 'the helper gave no report' : 'the helper gave no answer' }
}

// A helper that has not answered by then is taken as lost (stopped or crashed): Check comes back.
export const LOST_MS = 10 * 60_000

// "18:42 IST" for an epoch ms, and how old it is.
export function ist(ms: number): string {
  const d = new Date(ms + 5.5 * 3600_000)
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} IST`
}
export function age(ms: number, now: number): string {
  const m = Math.max(0, Math.floor((now - ms) / 60_000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`
}
