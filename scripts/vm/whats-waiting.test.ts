import { test, expect } from 'bun:test'

// The what's-waiting band's logic (#553), run by plain bun so the repo's own test run covers it. The mod's
// hooks and drawing run in Claude Code's test kit: plugins/whats-waiting/tests (claude plugin test).

import { age, countsLine, ist, parseReport, settle } from '../../plugins/whats-waiting/hooks/report'

const REPORT = `Inbox
- inbox/elocity/deck.pdf (new) → /yaarjoy-navi-ingest
- inbox/b.pdf (new) → /yaarjoy-navi-ingest

Read-backs
- Elocity -- Trainee: 5 drafts → /yaarjoy-navi-ingest Read-back

Applications
nothing waiting

Issues
- Start now: #97 unblocks 1: Reconcile → start it
- Azure: ₹1,911 spent this month of a ₹16 budget (navigator-monthly, 11947%) → look at it
- Worktree 🧹: issue-588 (11 MB) → git -C /r worktree remove /r/w

Parked
- inbox/x.db → waits on #88`

test('the counts line is counted from the report; "nothing waiting" is 0; Parked and a dash-less line add nothing', () => {
  expect(countsLine(parseReport(REPORT)!)).toBe('Inbox 2 · Read-backs 1 · Apps 0 · Issues 2 · Azure ₹1,911 this month')
})

test('the Azure line is shown beside the counts, not counted in Issues (review of #625)', () => {
  expect(countsLine(parseReport('Inbox\nnothing waiting\nRead-backs\nnothing waiting\nApplications\nnothing waiting\nIssues\n- Azure: ₹5 spent this month of a ₹9 budget → x\nParked\nnothing waiting')!)).toBe('Inbox 0 · Read-backs 0 · Apps 0 · Issues 0 · Azure ₹5 this month')
})

test('Alert lines and Repeat failure lines do not swamp Issues: alerts count once through Alerts:, failures once together', () => {
  const issues = ['Start now: #1 a', 'Alerts: 46 open → x', ...Array.from({ length: 30 }, (_, i) => `Alert: high #${i} pillow → x`), 'Repeat failure: 5× a → x', 'Repeat failure: 4× b → x'].map(l => `- ${l}`).join('\n')
  const s = parseReport(`Inbox\nnothing waiting\nRead-backs\nnothing waiting\nApplications\nnothing waiting\nIssues\n${issues}\nParked\nnothing waiting`)!
  expect(countsLine(s)).toBe('Inbox 0 · Read-backs 0 · Apps 0 · Issues 3')
})

test('a "- nothing waiting" item counts 0 too, and no Azure line leaves Azure off', () => {
  const s = parseReport('Inbox\n- nothing waiting\nRead-backs\nnothing waiting\nApplications\nnothing waiting\nIssues\n- #1 a → b\nParked\nnothing waiting')!
  expect(countsLine(s)).toBe('Inbox 0 · Read-backs 0 · Apps 0 · Issues 1')
})

test('an answer with no section headings is no report', () => {
  expect(parseReport('I could not run the commands.')).toBeNull()
  expect(settle('I could not run the commands.', 1)).toEqual({ warn: 'the helper gave no report' })
  expect(settle('  ', 1)).toEqual({ warn: 'the helper gave no answer' })
  expect(settle(undefined, 1)).toEqual({ warn: 'the helper gave no answer' })
  expect(settle(REPORT, 5)).toEqual({ report: { text: REPORT, at: 5 } })
})

test('times are IST and ages are plain', () => {
  expect(ist(Date.UTC(2026, 9, 25, 13, 12))).toBe('18:42 IST')
  expect(age(0, 30_000)).toBe('just now')
  expect(age(0, 5 * 60_000)).toBe('5 min ago')
  expect(age(0, 3 * 3600_000)).toBe('3 h ago')
  expect(age(0, 2 * 86400_000)).toBe('2 d ago')
})
