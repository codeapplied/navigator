import { test, expect } from 'bun:test'

// The account switch's logic (#478), run by plain bun so the repo's own test run covers it. The mod's
// hooks run in Claude Code's test kit: plugins/account-switch/tests (claude plugin test).

import { accounts, argv, atLabel, bar, cards, detailLine, infos, limitToast, parse, planLabel, reply, resetLabel, sinceLabel, statusText, NEAR, type Info } from '../../plugins/account-switch/hooks/account'

const five = (percentUsed: number, resetsAt = '2026-10-19T15:00:00Z') => [{ kind: 'five_hour', percentUsed, resetsAt }, { kind: 'seven_day', percentUsed: 12 }]

test('the command reads list, save, or one account name', () => {
  expect(parse('')).toEqual({ kind: 'list' })
  expect(parse('  list ')).toEqual({ kind: 'list' })
  expect(parse('save')).toEqual({ kind: 'save' })
  expect(parse('online.nav')).toEqual({ kind: 'use', name: 'online.nav' })
  expect(parse('a b').kind).toBe('bad')
  for (const n of ['../x', 'a/b', '..', '$(x)']) expect(parse(n).kind).toBe('bad')
})

test('each ask runs claude-account with fixed words, the name as one argument', () => {
  expect(argv({ kind: 'list' })).toEqual(['claude-account', 'list'])
  expect(argv({ kind: 'save' })).toEqual(['claude-account', 'save'])
  expect(argv({ kind: 'use', name: 'online.nav' })).toEqual(['claude-account', 'use', 'online.nav'])
})

test('the list output gives the names, the signed-in one marked', () => {
  expect(accounts('  code.studio\n* online.nav\n')).toEqual([
    { name: 'code.studio', current: false },
    { name: 'online.nav', current: true },
  ])
  expect(accounts('no saved accounts; sign in with /login, then: claude-account save')).toEqual([])
})

test('the status line names the account and its 5-hour use, or the account alone before a reading', () => {
  expect(statusText('code.studio', five(41.6))).toBe('👤 code.studio · 5h 42%')
  expect(statusText('code.studio', [])).toBe('👤 code.studio')
  expect(statusText('', five(10))).toBeUndefined()
})

test('a toast near the limit and one when it is used up, each once per window, naming the switch', () => {
  const warned = new Set<string>()
  expect(limitToast('code.studio', five(NEAR - 1), ['online.nav'], warned)).toBeUndefined()
  const near = limitToast('code.studio', five(NEAR), ['online.nav'], warned)!
  expect(near.text).toBe('code.studio is at 90% of its 5-hour limit · switch: /account online.nav')
  warned.add(near.key)
  expect(limitToast('code.studio', five(95), ['online.nav'], warned)).toBeUndefined()
  const out = limitToast('code.studio', five(100), ['online.nav'], warned)!
  expect(out.text).toBe("code.studio's 5-hour limit is used up · switch: /account online.nav")
  warned.add(out.key)
  expect(limitToast('code.studio', five(100), ['online.nav'], warned)).toBeUndefined()
  // the next window warns afresh
  expect(limitToast('code.studio', five(92, '2026-10-19T20:00:00Z'), ['online.nav'], warned)).toBeDefined()
})

test('with no other account saved, the toast says how to add one', () => {
  expect(limitToast('code.studio', five(100), [], new Set())!.text).toContain('/login, then /account save')
})

test('the reply is claude-account\'s words; a failure shows its error', () => {
  const ok = (stdout: string) => ({ exitCode: 0, stdout, stderr: '' })
  expect(reply({ kind: 'use', name: 'b' }, ok('now b (was a)\n'))).toBe("now b (was a): every chat's next request uses it")
  expect(reply({ kind: 'use', name: 'a' }, ok('already a\n'))).toBe('already a')
  expect(reply({ kind: 'list' }, ok('* a\n  b\n'))).toBe('* a\n  b\n(/account <name> to switch)')
  expect(reply({ kind: 'save' }, { exitCode: 1, stdout: '', stderr: 'claude-account: no Claude login\n' })).toBe('claude-account: no Claude login')
  expect(reply({ kind: 'list' }, { exitCode: 127, stdout: '', stderr: '' })).toBe('claude-account stopped (exit 127)')
})

// The account pane (#486).
const NOW = Date.parse('2026-10-19T12:40:00Z') // 18:10 IST
const info = (name: string, current: boolean, since = '2026-05-15'): Info => ({ name, current, email: `${name}@x.in`, plan: 'claude_pro', billing: 'apple_subscription', since, extra: false })

test('bars fill by tenths, clamped', () => {
  expect(bar(80)).toBe('▓▓▓▓▓▓▓▓░░')
  expect(bar(0)).toBe('░░░░░░░░░░')
  expect(bar(140)).toBe('▓▓▓▓▓▓▓▓▓▓')
  expect(bar(-5)).toBe('░░░░░░░░░░')
})

test('labels: plan and billing, subscription month, extra usage', () => {
  expect(planLabel(info('a', true))).toBe('Pro · App Store')
  expect(planLabel({ ...info('a', true), plan: 'claude_max', billing: '' })).toBe('Max')
  expect(sinceLabel('2026-10-13')).toBe('since Oct 2026')
  expect(sinceLabel('')).toBe('')
  expect(detailLine(info('a', true))).toBe('since May 2026 · extra off')
  expect(detailLine({ ...info('a', true), since: '', extra: true })).toBe('extra on')
})

test('times are IST: a reset within a day as HH:MM, a later one as its weekday; a reading by its time', () => {
  expect(resetLabel('2026-10-19T14:00:00Z', NOW)).toBe('↻19:30')
  expect(resetLabel('2026-10-23T03:00:00Z', NOW)).toBe('↻Fri')
  expect(resetLabel(undefined, NOW)).toBe('')
  expect(atLabel(Date.parse('2026-10-19T12:22:00Z'), NOW)).toBe('@17:52')
  expect(atLabel(Date.parse('2026-10-17T12:22:00Z'), NOW)).toBe('@Sat 17:52')
})

test('cards: the active account from the live reading with resets; the other from its last, with its time', () => {
  const live = [
    { kind: 'five_hour', percentUsed: 80, resetsAt: '2026-10-19T14:00:00Z' },
    { kind: 'seven_day', percentUsed: 34, resetsAt: '2026-10-23T03:00:00Z' },
  ]
  const readings = { 'online.nav': { limits: [{ kind: 'five_hour', percentUsed: 10 }, { kind: 'seven_day', percentUsed: 22 }], at: Date.parse('2026-10-19T12:22:00Z') } }
  const [a, b] = cards([info('code.studio', true), info('online.nav', false, '2026-10-13')], readings, live, NOW)
  expect(a).toEqual({
    name: 'code.studio', active: true, plan: 'Pro · App Store', detail: 'since May 2026 · extra off',
    rows: [{ label: '5h', bar: '▓▓▓▓▓▓▓▓░░', pct: '80%', when: '↻19:30' }, { label: '7d', bar: '▓▓▓░░░░░░░', pct: '34%', when: '↻Fri' }],
  })
  expect(b.active).toBe(false)
  expect(b.rows).toEqual([{ label: '5h', bar: '▓░░░░░░░░░', pct: '10%', when: '@17:52' }, { label: '7d', bar: '▓▓░░░░░░░░', pct: '22%', when: '' }])
  expect(b.detail).toBe('since Oct 2026 · extra off')
})

test('an account never read yet shows empty bars and a dash', () => {
  const [c] = cards([info('new', false)], {}, [], NOW)
  expect(c.rows[0]).toEqual({ label: '5h', bar: '░░░░░░░░░░', pct: '–', when: '' })
})

test('the active account before its first reading falls back to its kept one', () => {
  const kept = { 'code.studio': { limits: [{ kind: 'five_hour', percentUsed: 50 }], at: NOW - 60000 } }
  const [c] = cards([info('code.studio', true)], kept, [], NOW)
  expect(c.rows[0].pct).toBe('50%')
})

test('info output that is not a list reads as no accounts', () => {
  expect(infos('not json')).toEqual([])
  expect(infos('{}')).toEqual([])
  expect(infos('[{"name":"a"},{"x":1}]').map((i) => i.name)).toEqual(['a'])
})
