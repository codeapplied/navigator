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
    if (cmd === 'use' && arg === 'online.nav') {
      const was = now
      now = arg
      return ok(`now ${arg} (was ${was})\n`)
    }
    return { value: { exitCode: 1, stdout: '', stderr: `claude-account: no saved login for ${arg}; sign in with /login, then: claude-account save\n` } }
  })
  on('ui.status', (_$: any, e: any) => (status.push(e.text), { value: undefined }))
  on('ui.toast', (_$: any, e: any) => (toasts.push(e.text), { value: undefined }))
  on('command.register', (_$: any, e: any) => ({ value: { command: e.name } }))
  return { ran, status, toasts }
}

test('/account lists the saved accounts, the signed-in one marked', async ($, on) => {
  engine(on)
  const r: any = await $.command.run({ command: 'account', args: '' } as any)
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
