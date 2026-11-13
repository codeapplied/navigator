import { test, expect } from 'bun:test'

// The account switch's logic (#478), run by plain bun so the repo's own test run covers it. The mod's
// hooks run in Claude Code's test kit: plugins/account-switch/tests (claude plugin test).

import { accounts, argv, atLabel, barText, cards, cells, datesLine, detailLine, infos, level, alertSetting, failoverPlan, limitToast, nearAlert, logLines, logSwitch, moreRoom, nextReset, ownerOf, parse, SWITCH_AT, phoneNote, planLabel, reminderText, renewsLabel, reply, resetLabel, sinceLabel, statusText, usedNow, weekLine, NEAR, type Info } from '../../plugins/account-switch/hooks/account'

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

test('the C1 bar: cells by tenths, clamped; colour level by use', () => {
  expect(cells(80)).toBe(8)
  expect(cells(140)).toBe(10)
  expect(cells(-5)).toBe(0)
  expect(barText({ label: '5h', fill: 8, level: 'warn', pct: '80%', when: '' })).toBe('━━━━━━━━──')
  expect([level(69), level(70), level(89), level(90)]).toEqual(['ok', 'warn', 'warn', 'high'])
})

test('labels: plan and billing, subscription month, renewal day, extra usage', () => {
  expect(planLabel(info('a', true))).toBe('Pro · App Store')
  expect(planLabel({ ...info('a', true), plan: 'claude_max', billing: '' })).toBe('Max')
  expect(sinceLabel('2026-10-13')).toBe('since Oct 2026')
  expect(sinceLabel('')).toBe('')
  expect([renewsLabel('2026-05-01'), renewsLabel('2026-05-02'), renewsLabel('2026-05-03'), renewsLabel('2026-05-11'), renewsLabel('2026-05-22'), renewsLabel('2026-05-15')]).toEqual([
    'renews ~1st', 'renews ~2nd', 'renews ~3rd', 'renews ~11th', 'renews ~22nd', 'renews ~15th',
  ])
  expect(datesLine(info('a', true))).toBe('since May 2026 · renews ~15th')
  expect(datesLine({ ...info('a', true), since: '' })).toBe('')
  expect(detailLine({ ...info('a', true), extra: true })).toBe('extra usage on')
})

test('times are IST: a reset within a day as HH:MM, a later one as its weekday; a reading by its time', () => {
  expect(resetLabel('2026-10-19T14:00:00Z', NOW)).toBe('↻19:30')
  expect(resetLabel('2026-10-23T03:00:00Z', NOW)).toBe('↻Fri')
  expect(resetLabel(undefined, NOW)).toBe('')
  expect(atLabel(Date.parse('2026-10-19T12:22:00Z'), NOW)).toBe('@17:52')
  expect(atLabel(Date.parse('2026-10-17T12:22:00Z'), NOW)).toBe('@Sat 17:52')
})

const live = [
  { kind: 'five_hour', percentUsed: 80, resetsAt: '2026-10-19T14:00:00Z' },
  { kind: 'seven_day', percentUsed: 34, resetsAt: '2026-10-23T03:00:00Z' },
]
const nav = { limits: [{ kind: 'five_hour', percentUsed: 10, resetsAt: '2026-10-19T16:00:00Z' }, { kind: 'seven_day', percentUsed: 22 }], at: Date.parse('2026-10-19T12:22:00Z') }

test('cards: the active account live with resets and context; the other from its last reading, with its time', () => {
  const [a, b] = cards([info('code.studio', true), info('online.nav', false, '2026-10-13')], { 'online.nav': nav }, live, NOW, 41.6)
  expect(a.rows).toEqual([
    { label: '5h', fill: 8, level: 'warn', pct: '80%', when: '↻19:30' },
    { label: '7d', fill: 3, level: 'ok', pct: '34%', when: '↻Fri' },
  ])
  expect(a).toMatchObject({ active: true, context: 'context 42%', renews: 'since May 2026 · renews ~15th', detail: 'extra usage off', room: false })
  expect(b.rows).toEqual([
    { label: '5h', fill: 1, level: 'ok', pct: '10%', when: '@17:52' },
    { label: '7d', fill: 2, level: 'ok', pct: '22%', when: '' },
  ])
  expect(b.room).toBe(true)
  expect(b.context).toBeUndefined()
})

test('a window past its reset reads 0% reset ✓ (1)', () => {
  const left = { limits: [{ kind: 'five_hour', percentUsed: 98, resetsAt: '2026-10-19T12:30:00Z' }, { kind: 'seven_day', percentUsed: 34, resetsAt: '2026-10-23T03:00:00Z' }], at: NOW - 3600000 }
  const [c] = cards([info('code.studio', false)], { 'code.studio': left }, [], NOW)
  expect(c.rows[0]).toEqual({ label: '5h', fill: 0, level: 'ok', pct: '0%', when: 'reset ✓' })
  expect(c.rows[1].pct).toBe('34%')
  expect(usedNow(undefined, NOW)).toBeUndefined()
})

test('more room: the lower 5-hour use, then the earlier reset; none for a full tie or a single reading (2)', () => {
  const two = [info('a', true), info('b', false)]
  const r = (p: number, at: string) => ({ limits: [{ kind: 'five_hour', percentUsed: p, resetsAt: at }], at: NOW })
  expect(moreRoom(two, { a: r(50, '2026-10-19T14:00:00Z'), b: r(20, '2026-10-19T15:00:00Z') }, [], NOW)).toBe('b')
  expect(moreRoom(two, { a: r(20, '2026-10-19T14:00:00Z'), b: r(20, '2026-10-19T15:00:00Z') }, [], NOW)).toBe('a')
  expect(moreRoom(two, { a: r(20, '2026-10-19T14:00:00Z'), b: r(20, '2026-10-19T14:00:00Z') }, [], NOW)).toBeUndefined()
  expect(moreRoom(two, { a: r(20, '2026-10-19T14:00:00Z') }, [], NOW)).toBeUndefined()
  // a window past its reset counts as 0%
  expect(moreRoom(two, { a: r(98, '2026-10-19T12:00:00Z'), b: r(20, '2026-10-19T15:00:00Z') }, [], NOW)).toBe('a')
})

test('the week line lists each account with a 7-day reading (14)', () => {
  const cs = cards([info('code.studio', true), info('online.nav', false), info('new', false)], { 'online.nav': nav }, live, NOW)
  expect(weekLine(cs)).toBe('this week (7d): code.studio 34% · online.nav 22%')
  expect(weekLine(cards([info('new', false)], {}, [], NOW))).toBe('')
})

test('after a switch: the phone note, and a log of the last 3 in IST (5, 13)', () => {
  expect(phoneNote('online.nav')).toBe('open online.nav in the phone app for Remote Control')
  let log = logSwitch([], { at: NOW, from: 'code.studio', to: 'online.nav' })
  for (const to of ['a', 'b', 'c']) log = logSwitch(log, { at: NOW + 60000, from: 'x', to })
  expect(log.map((s) => s.to)).toEqual(['c', 'b', 'a'])
  expect(logLines([{ at: NOW, from: 'code.studio', to: 'online.nav' }])).toEqual(['18:10 code.studio → online.nav'])
})

test('the reminder targets the earliest future reset of an account not signed in, with use to reset (10)', () => {
  const r = (p: number, at: string) => ({ limits: [{ kind: 'five_hour', percentUsed: p, resetsAt: at }], at: NOW })
  const list = [info('a', true), info('b', false), info('c', false), info('d', false)]
  expect(nextReset(list, { a: r(50, '2026-10-19T13:00:00Z'), b: r(90, '2026-10-19T15:00:00Z'), c: r(40, '2026-10-19T14:00:00Z'), d: r(0, '2026-10-19T13:30:00Z') }, NOW)).toEqual({
    name: 'c',
    at: Date.parse('2026-10-19T14:00:00Z'),
  })
  expect(nextReset(list, { b: r(90, '2026-10-19T12:00:00Z') }, NOW)).toBeUndefined()
  expect(reminderText('code.studio')).toBe('code.studio reset · Switch back: /account code.studio')
})

test('an account never read yet shows an empty line and a dash', () => {
  const [c] = cards([info('new', false)], {}, [], NOW)
  expect(c.rows[0]).toEqual({ label: '5h', fill: 0, level: 'none', pct: '–', when: '' })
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

test('a reading is filed under the account whose 5-hour window it carries (#927)', () => {
  const a = { limits: five(80, '2026-11-12T03:10:00Z'), at: 1 }
  const b = { limits: five(10, '2026-11-12T05:30:00Z'), at: 2 }
  // signed in to b now; a reply sent on a before the swap lands with a's window end
  expect(ownerOf('b', five(92, '2026-11-12T03:10:00Z'), { a, b })).toBe('a')
  // b's own reading stays b's
  expect(ownerOf('b', five(12, '2026-11-12T05:30:00Z'), { a, b })).toBe('b')
  // a window end nobody has seen (b's new window, or no reading yet) is the signed-in account's
  expect(ownerOf('b', five(1, '2026-11-12T10:30:00Z'), { a, b })).toBe('b')
  expect(ownerOf('b', five(1, '2026-11-12T03:10:00Z'), { a, b: undefined })).toBe('a')
  expect(ownerOf('b', five(1, '2026-11-12T03:10:00Z'), {})).toBe('b')
  // no 5-hour figure: nothing to tell by
  expect(ownerOf('b', [{ kind: 'seven_day', percentUsed: 3 }], { a, b })).toBe('b')
})

test('the failover swaps at 90% to the account with the most room, and waits when none has any (#927, D5, D6)', () => {
  const now = Date.parse('2026-11-12T01:00:00Z')
  const r = (p5: number, end = '2026-11-12T03:10:00Z', p7 = 20) => ({ limits: [{ kind: 'five_hour', percentUsed: p5, resetsAt: end }, { kind: 'seven_day', percentUsed: p7 }], at: now })
  const saved = ['a', 'b', 'c']
  expect(SWITCH_AT).toBe(90)
  expect(failoverPlan('a', r(89).limits, saved, { b: r(10) }, now).kind).toBe('stay')
  expect(failoverPlan('a', r(90).limits, saved, { b: r(40), c: r(10) }, now)).toMatchObject({ kind: 'swap', to: 'c' })
  // the 7-day window counts too, on both sides
  expect(failoverPlan('a', r(20, undefined, 95).limits, saved, { b: r(10) }, now)).toMatchObject({ kind: 'swap', to: 'b' })
  expect(failoverPlan('a', r(95).limits, saved, { b: r(10, undefined, 99) }, now).kind).toBe('stay')
  // both near: stay and let the built-in wait take over
  const both = failoverPlan('a', r(97).limits, saved, { b: r(92), c: r(91) }, now)
  expect(both).toMatchObject({ kind: 'stay' })
  expect(both.why).toContain('waiting for reset')
  // a window past its reset is empty again
  expect(failoverPlan('a', r(97).limits, saved, { b: r(100, '2026-11-12T00:30:00Z') }, now)).toMatchObject({ kind: 'swap', to: 'b' })
  // never read: unknown, not picked
  expect(failoverPlan('a', r(97).limits, saved, {}, now).kind).toBe('stay')
  // no reading of its own yet
  expect(failoverPlan('a', [], saved, { b: r(1) }, now).kind).toBe('stay')
  // the setting moves the line
  expect(failoverPlan('a', r(85).limits, saved, { b: r(1) }, now, 80).kind).toBe('swap')
})

test('the alert line comes from account-alert at, and the alert names the account to switch to (#927)', () => {
  expect(alertSetting('90\n')).toBe(90)
  expect(alertSetting('80')).toBe(80)
  expect(alertSetting('off\n')).toBeUndefined()
  expect(alertSetting('junk')).toBe(NEAR)
  const now = Date.parse('2026-11-12T01:00:00Z')
  const r = (p5: number, end = '2026-11-12T05:30:00Z') => ({ limits: [{ kind: 'five_hour', percentUsed: p5, resetsAt: end }], at: now })
  const live = r(92, '2026-11-12T03:10:00Z').limits
  expect(nearAlert('a', live, ['a', 'b'], { b: r(10) }, now, 90)).toEqual({ key: 'a@2026-11-12T03:10:00Z', argv: ['account-alert', 'near', 'a', '92', '2026-11-12T03:10:00Z', 'b'] })
  expect(nearAlert('a', live, ['a', 'b'], { b: r(95) }, now, 90)?.argv).toEqual(['account-alert', 'near', 'a', '92', '2026-11-12T03:10:00Z'])
  expect(nearAlert('a', live, ['a', 'b'], { b: r(10) }, now, 95)).toBeUndefined()
  expect(limitToast('a', live, ['b'], new Set(), 95)).toBeUndefined()
  expect(limitToast('a', live, ['b'], new Set(), 90)?.text).toContain('/account b')
})

test('the toast names only an account with room, or says chats wait (#929 review)', () => {
  const live = [{ kind: 'five_hour', percentUsed: 93, resetsAt: '2026-11-12T03:10:00Z' }]
  expect(limitToast('a', live, [], new Set(), 90, 1)?.text).toBe('a is at 93% of its 5-hour limit · no other account has room: chats wait for the reset')
  expect(limitToast('a', live, [], new Set(), 90, 0)?.text).toContain('save another account first')
  expect(limitToast('a', live, ['b'], new Set(), 90, 2)?.text).toBe('a is at 93% of its 5-hour limit · switch: /account b')
})
