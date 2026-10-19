import { expect, test } from 'claude-code/testing'

// The account switch's hooks in Claude Code's test kit (#478): `claude plugin test plugins/account-switch`.
// The logic itself is tested by plain bun: scripts/vm/account-switch.test.ts; the swap by
// scripts/vm/claude-account.test.ts.

// What the engine would answer beneath the mod: claude-account as a fake that holds two saved
// accounts, and the status line and toasts it collects.
const engine = (on: any, signedIn = 'code.studio') => {
  let now = signedIn
  const ran: string[][] = []
  const status: (string | undefined)[] = []
  const toasts: string[] = []
  on('process.run', (_$: any, e: any) => {
    ran.push([...e.argv])
    const [, cmd, arg] = e.argv
    const ok = (stdout: string) => ({ value: { exitCode: 0, stdout, stderr: '' } })
    if (cmd === 'current') return ok(`${now}\n`)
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
  const store = new Map<string, unknown>([['reading:online.nav', { limits: [{ kind: 'five_hour', percentUsed: 10 }, { kind: 'seven_day', percentUsed: 22 }], at: Date.parse('2026-10-19T12:22:00Z') }]])
  on('store.get', (_$: any, e: any) => ({ value: store.get(e.key) }))
  on('store.set', (_$: any, e: any) => (store.set(e.key, e.value), { value: undefined }))
  on('clock.now', () => ({ value: Date.parse('2026-10-19T12:40:00Z') }))
  const opened: any[] = []
  on('ui.open', (_$: any, e: any) => (opened.push(e), { value: { isDrawn: true } }))
  // What the engine draws beneath the mod's pane: nothing of its own.
  on('ui.render', { component: 'Pane' }, () => ({ type: 'engine', ref: 0 }))
  return { ran, status, toasts, opened, store }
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
    expect(all).toContain('since May 2026 · extra off')
    expect(all).toContain('since Oct 2026 · extra off')
    expect(all).toMatch(/5h ▓░{9}\s+10% @17:52/)
    expect(all).toMatch(/7d ▓▓░{8}\s+22%/)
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
    expect(eng.status.at(-1)).toBe('👤 online.nav')
  })
}
