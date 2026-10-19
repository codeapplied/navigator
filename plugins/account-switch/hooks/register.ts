import type { Register } from 'claude-code'

import { accounts, argv, limitToast, parse, reply, statusText, type Limit } from './account'

// The account switch (#478): /account lists the saved Claude logins and swaps one in, with no model
// turn, so it works after the usage limit has stopped the chat. The status line names the account and
// its 5-hour use; a toast near the limit names the accounts to switch to. The swap is claude-account's
// (scripts/vm/claude-account): only the account part of the login, never a token on screen.

// This chat's view: the signed-in account, the last usage reading, the windows already warned about.
let name = ''
let limits: readonly Limit[] = []
const warned = new Set<string>()

async function runAccount($: any, args: string[]) {
  try {
    return await $.process.run(args, { timeoutMs: 15000 })
  } catch (err) {
    return { exitCode: 127, stdout: '', stderr: `claude-account did not run: ${(err as Error).message}` }
  }
}

async function refresh($: any) {
  const r = await runAccount($, ['claude-account', 'current'])
  name = r.exitCode === 0 ? r.stdout.trim() : ''
  $.ui.status(statusText(name, limits))
}

async function others($: any) {
  const r = await runAccount($, ['claude-account', 'list'])
  return accounts(r.stdout).filter((a) => !a.current).map((a) => a.name)
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'account', description: 'Claude accounts: list, switch (/account <name>), or save the signed-in one (/account save)' })
    await refresh($)
    return next(e)
  })

  on('command.run', { command: 'account' }, async ($, e) => {
    const ask = parse(e.args)
    if (ask.kind === 'bad') return { text: ask.why }
    const r = await runAccount($, argv(ask))
    if (ask.kind !== 'list') {
      limits = [] // the last reading was the other account's
      await refresh($)
    }
    return { text: reply(ask, r) }
  })

  on('session.measure', async ($, e, next) => {
    limits = e.rateLimits
    $.ui.status(statusText(name, limits))
    const t = limitToast(name, limits, limits.length ? await others($) : [], warned)
    if (t) {
      warned.add(t.key)
      $.ui.toast(t.text, { timeoutMs: 15000 })
    }
    return next(e)
  })
}
