import { expect, test } from 'claude-code/testing'

// The account switch's hooks in Claude Code's test kit (#478): `claude plugin test plugins/account-switch`.
// The logic itself is tested by plain bun: scripts/vm/account-switch.test.ts; the swap by
// scripts/vm/claude-account.test.ts.

// What the engine would answer beneath the mod: claude-account as a fake that holds two saved
// accounts, and the status line and toasts it collects.
const engine = (on: any, signedIn = 'code.studio') => {
  let now = signedIn
  let broken = false
  let alertAt = '90'
  const ran: string[][] = []
  const status: (string | undefined)[] = []
  const toasts: string[] = []
  on('process.run', (_$: any, e: any) => {
    ran.push([...e.argv])
    if (e.argv[0] === 'account-alert') return { value: { exitCode: 0, stdout: e.argv[1] === 'at' ? `${alertAt}\n` : '', stderr: '' } }
    const [, cmd, arg] = e.argv
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '' } })
    if (cmd === 'current') return broken ? { value: { exitCode: 1, stdout: '', stderr: 'jq failed' } } : ok(`${now}\n`)
    if (cmd === 'list') return ok(['code.studio', 'online.nav'].map((n) => (n === now ? `* ${n}` : `  ${n}`)).join('\n') + '\n')
    if (cmd === 'info')
      return ok(JSON.stringify(['code.studio', 'online.nav'].map((n) => ({ name: n, current: n === now, email: `${n}@outlook.in`, plan: 'claude_pro', billing: 'apple_subscription', since: n === 'code.studio' ? '2026-05-15' : '2026-10-13', extra: false }))))
    if (cmd === 'use' && (arg === 'online.nav' || arg === 'code.studio')) {
      const was = now
      now = arg
      return ok(`now ${arg} (was ${was})\n`)
    }
    return { value: { exitCode: 1, stdout: '', stderr: `claude-account: no saved login for ${arg}; sign in with /login, then: claude-account save\n` } }
  })
  on('ui.status', (_$: any, e: any) => (status.push(e.text), { value: undefined }))
  on('ui.toast', (_$: any, e: any) => (toasts.push(e.text), { value: undefined }))
  on('command.register', (_$: any, e: any) => ({ value: { command: e.name } }))
  const store = new Map<string, unknown>([
    ['reading:online.nav', { limits: [{ kind: 'five_hour', percentUsed: 10, resetsAt: '2026-10-19T16:00:00Z' }, { kind: 'seven_day', percentUsed: 22 }], at: Date.parse('2026-10-19T12:22:00Z') }],
    ['reading:code.studio', { limits: [{ kind: 'five_hour', percentUsed: 98, resetsAt: '2026-10-19T13:50:00Z' }, { kind: 'seven_day', percentUsed: 34 }], at: Date.parse('2026-10-19T12:39:00Z') }],
  ])
  on('store.get', (_$: any, e: any) => ({ value: store.get(e.key) }))
  on('store.set', (_$: any, e: any) => (store.set(e.key, e.value), { value: undefined }))
  on('clock.now', () => ({ value: Date.parse('2026-10-19T12:40:00Z') }))
  const timers: { ms: number }[] = []
  on('clock.after', (_$: any, e: any) => (timers.push({ ms: e.ms }), { value: undefined }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000, percent: 42 }, rateLimits: [] } }))
  const opened: any[] = []
  on('ui.open', (_$: any, e: any) => (opened.push(e), { value: { isDrawn: true } }))
  // What the engine draws beneath the mod's pane: nothing of its own.
  on('ui.render', { component: 'Pane' }, () => ({ type: 'engine', ref: 0 }))
  // The engine beneath the mod answers these two events with the event itself.
  on('session.start', (_$: any, e: any) => e)
  on('session.measure', (_$: any, e: any) => ({ changed: e.changed }))
  // The 15 s tick: each call waits until the test releases it, as the real timer would.
  const ticks: (() => void)[] = []
  on('clock.every', (_$: any, e: any) => (timers.push({ ms: e.ms }), new Promise((r) => ticks.push(() => r({ value: undefined })))))
  const swap = (to: string) => void (now = to)
  const breakCurrent = () => void (broken = true)
  return { ran, status, toasts, opened, store, timers, swap, ticks, breakCurrent, setAlert: (v: string) => (alertAt = v) }
}

test('/account list lists the saved accounts, the signed-in one marked', async ($, on) => {
  engine(on)
  const r: any = await $.command.run({ command: 'account', args: 'list' } as any)
  expect(r.text).toContain('* code.studio')
  expect(r.text).toContain('online.nav')
  expect(r.text).toContain('/account <name>')
})

test('/account <name> swaps, says so, and the status line names the new account', async ($, on) => {
  const eng = engine(on)
  const r: any = await $.command.run({ command: 'account', args: 'online.nav' } as any)
  expect(r.text).toBe("now online.nav (was code.studio): every chat's next request uses it")
  expect(eng.ran).toContainEqual(['claude-account', 'use', 'online.nav'])
  expect(eng.status.at(-1)).toBe('👤 online.nav')
})

test('an unknown account is refused in claude-account\'s words; a bad name never reaches it', async ($, on) => {
  const eng = engine(on)
  const r: any = await $.command.run({ command: 'account', args: 'nobody' } as any)
  expect(r.text).toContain('no saved login for nobody')
  const bad: any = await $.command.run({ command: 'account', args: '../x' } as any)
  expect(bad.text).toContain('not an account name')
  expect(eng.ran.some((a) => a.includes('../x'))).toBe(false)
})

const pane = ($: any, surface: any) => $.ui.mount({ plugin: 'account-switch', surface, component: 'Pane', requestId: 'accounts', props: {} } as any)
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join('\n')

for (const surface of ['terminal', 'desktop'] as const) {
  test(`/account opens the pane: both accounts side by side, the active one live, the other from its last reading (${surface})`, async ($, on) => {
    const eng = engine(on)
    const r: any = await $.command.run({ command: 'account', args: '' } as any)
    expect(r.text).toContain('Accounts pane opened')
    expect(eng.opened[0]).toMatchObject({ id: 'accounts', title: 'Accounts' })
    const ui = await pane($, surface)
    const all = await texts(ui)
    expect(all).toContain('● code.studio')
    expect(all).toContain('ACTIVE')
    expect(all).toContain('○ online.nav')
    expect(all).toContain('Pro · App Store')
    expect(all).toContain('since Oct 2026 · renews ~13th')
    expect(all).toContain('since May 2026 · renews ~15th')
    expect(all).toContain('extra usage off')
    expect(all).toContain('context 42%')
    expect(all).toContain('this week (7d): code.studio 34% · online.nav 22%')
    // online.nav's last reading: 10% used, one cell of the line, taken at 17:52 IST
    expect(all).toContain('━\n─────────\n  10%\n @17:52')
    expect(all).toContain('★ more room')
    // the reminder for online.nav's reset at 16:00 UTC (21:30 IST), 3 h 20 min from now
    expect(eng.timers.at(-1)).toEqual({ ms: 200 * 60 * 1000 })
  })

  test(`Switch on the other card swaps to it and redraws with it active (${surface})`, async ($, on) => {
    const eng = engine(on)
    await $.command.run({ command: 'account', args: '' } as any)
    const ui = await pane($, surface)
    await ui.press({ key: 'use:online.nav' })
    expect(eng.ran).toContainEqual(['claude-account', 'use', 'online.nav'])
    const all = await texts(ui)
    expect(all).toContain('● online.nav')
    expect(all).toContain('○ code.studio')
    expect(all).toContain("now online.nav (was code.studio)")
    expect(all).toContain('open online.nav in the phone app for Remote Control')
    expect(all).toContain('18:10 code.studio → online.nav')
    expect(eng.status.at(-1)).toBe('👤 online.nav')
  })
}

// A switch made in another chat (#665): this chat's status line and usage readings follow it.
// Each account's 5-hour window ends at its own time, as the seeded readings above have them (#927).
const END: Record<string, string> = { 'code.studio': '2026-10-19T13:50:00Z', 'online.nav': '2026-10-19T16:00:00Z' }
const measure = ($: any, percentUsed: number, on = 'online.nav') =>
  $.session.measure({ context: { window: 200000, percent: 42 }, changed: ['rateLimits'], rateLimits: [{ kind: 'five_hour', percentUsed, resetsAt: END[on] }] } as any)
const start = ($: any) => $.session.start({ cwd: '/tmp' } as any)

test('a switch made in another chat renames the status line at the next measure', async ($, on) => {
  const eng = engine(on)
  await start($)
  expect(eng.status.at(-1)).toBe('👤 code.studio')
  eng.swap('online.nav')
  await measure($, 12)
  expect(eng.status.at(-1)).toContain('online.nav')
})

test('the usage reading lands under the account now signed in, not the one this chat started on', async ($, on) => {
  const eng = engine(on)
  await start($)
  eng.swap('online.nav')
  await measure($, 12)
  expect((eng.store.get('reading:online.nav') as any).limits[0].percentUsed).toBe(12)
  expect((eng.store.get('reading:code.studio') as any).limits[0].percentUsed).toBe(98)
})

test('an idle chat catches up on its own: the 15 s tick renames the status line, with no old usage figure', async ($, on) => {
  const eng = engine(on)
  await start($)
  expect(eng.timers.at(-1)).toEqual({ ms: 15000 })
  await measure($, 40, 'code.studio')
  expect(eng.status.at(-1)).toContain('40')
  eng.swap('online.nav')
  eng.ticks[0]!()
  await new Promise((r) => setTimeout(r, 50))
  expect(eng.status.at(-1)).toBe('👤 online.nav')
})

test('a failed account check is not a switch: the name and the usage figure stay', async ($, on) => {
  const eng = engine(on)
  await start($)
  await measure($, 40, 'code.studio')
  eng.breakCurrent()
  eng.ticks[0]!()
  await new Promise((r) => setTimeout(r, 50))
  expect(eng.status.at(-1)).toContain('code.studio')
  expect(eng.status.at(-1)).toContain('40')
})

test('a reply sent before a swap that lands after it is filed under the account it ran on (#927)', async ($, on) => {
  const eng = engine(on)
  await start($)
  eng.swap('online.nav')
  const before = eng.toasts.length
  await measure($, 99, 'code.studio') // code.studio's figures, arriving after the swap
  expect((eng.store.get('reading:code.studio') as any).limits[0].percentUsed).toBe(99)
  expect((eng.store.get('reading:online.nav') as any).limits[0].percentUsed).toBe(10)
  expect(eng.status.at(-1)).not.toContain('99')
  expect(eng.toasts.length).toBe(before) // no near-limit toast for an account this chat has left
})

const alerts = (eng: any) => eng.ran.filter((a: string[]) => a[0] === 'account-alert' && a[1] === 'near')

test('at the alert line the chat hands account-alert the account to switch to, once per window (#927)', async ($, on) => {
  const eng = engine(on)
  await start($)
  await measure($, 80, 'code.studio')
  expect(alerts(eng)).toEqual([])
  await measure($, 91, 'code.studio')
  await measure($, 95, 'code.studio')
  expect(alerts(eng)).toEqual([['account-alert', 'near', 'code.studio', '91', '2026-10-19T13:50:00Z', 'online.nav']])
  expect(eng.ran.some((a: string[]) => a[1] === 'use')).toBe(false) // a person presses Switch (D8)
})

test('the alert is off when the setting says so (#927)', async ($, on) => {
  const eng = engine(on)
  eng.setAlert('off')
  await start($)
  const before = eng.toasts.length
  await measure($, 99, 'code.studio')
  expect(alerts(eng)).toEqual([])
  expect(eng.toasts.length).toBe(before) // off turns the chat toast off too (review of #929)
})

test('with no account under the line, the toast says chats wait, as the flash does (#927, D6)', async ($, on) => {
  const eng = engine(on)
  await start($)
  eng.store.set('reading:online.nav', { limits: [{ kind: 'five_hour', percentUsed: 96, resetsAt: '2026-10-19T16:00:00Z' }], at: 0 })
  await measure($, 93, 'code.studio')
  expect(eng.toasts.at(-1)).toBe('code.studio is at 93% of its 5-hour limit · no other account has room: chats wait for the reset')
  expect(alerts(eng)).toEqual([['account-alert', 'near', 'code.studio', '93', '2026-10-19T13:50:00Z']])
})
