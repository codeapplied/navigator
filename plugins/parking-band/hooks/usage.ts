// The band's usage line (#406): each limit's percent used and the time left until it resets,
// e.g. `5h 66% · 2h 10m left │ 7d 69% · 2d 9h left │ VM ✓`. Read from Claude's own numbers.

export type Limit = { percentUsed?: number; resetsAt?: string }

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR

// Time left until `resetsAt`: under a day hours and minutes, a day or more days and hours;
// undefined when no reset time is known.
export const timeLeft = (resetsAt: string | undefined, now: number) => {
  const at = resetsAt ? Date.parse(resetsAt) : NaN
  if (Number.isNaN(at)) return undefined
  const ms = Math.max(0, at - now)
  if (ms >= DAY) return `${Math.floor(ms / DAY)}d ${Math.floor((ms % DAY) / HOUR)}h left`
  const h = Math.floor(ms / HOUR)
  const m = Math.floor((ms % HOUR) / MIN)
  return h ? `${h}h ${m}m left` : `${m}m left`
}

export const percent = (p?: number) => (p === undefined ? '–' : `${Math.round(p)}%`)

// Green under 50%, amber from 50%, red from 80%.
export const RED = '#dc4646'
export const AMBER = '#e6c83c'
export const GREEN = '#50c878'
export const level = (p?: number) => (p === undefined ? undefined : p >= 80 ? RED : p >= 50 ? AMBER : GREEN)
