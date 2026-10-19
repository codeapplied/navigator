import type { Register } from 'claude-code'

import { accounts, argv, cards, infos, limitToast, parse, reply, statusText, type Limit, type Reading } from './account'

// The account switch (#478, #486). `/account` opens a pane with each saved Claude account side by side
// (layout C2): the active one live, the others from their last reading, a Switch button on each other.
// `/account <name>` swaps by typing. Both run with no model turn, so they work after the usage limit
// has stopped the chat. The status line names the account and its 5-hour use; a toast near the limit
// names the accounts to switch to. The swap is claude-account's (scripts/vm/claude-account): only the
// account part of the login, never a token on screen.

const PANE = 'accounts'
const CARDS = { plugin: 'account-switch', key: 'cards' } as const
const BUSY = { plugin: 'account-switch', key: 'busy' } as const
const NOTE = { plugin: 'account-switch', key: 'note' } as const

// This chat's view: the signed-in account, its last usage reading, the windows already warned about.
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

// Rebuilds the cards from claude-account's details and the readings kept across chats.
async function rebuild($: any) {
  const list = infos((await runAccount($, ['claude-account', 'info'])).stdout)
  const readings: Record<string, Reading | undefined> = {}
  for (const i of list) readings[i.name] = (await $.store.get(`reading:${i.name}`)) as Reading | undefined
  await $.state.set(CARDS, cards(list, readings, limits, await $.clock.now()))
}

async function switchTo($: any, to: string) {
  await $.state.set(BUSY, to)
  const ask = { kind: 'use' as const, name: to }
  const r = await runAccount($, argv(ask))
  limits = [] // the last reading was the other account's
  await refresh($)
  await rebuild($)
  await $.state.set(NOTE, reply(ask, r))
  await $.state.set(BUSY, null)
  return reply(ask, r)
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'account', description: 'Claude accounts: open the accounts pane, switch (/account <name>), list, or save the signed-in one (/account save)' })
    await refresh($)
    return next(e)
  })

  on('command.run', { command: 'account' }, async ($, e) => {
    if (e.args.trim() === '') {
      await $.state.set(NOTE, null)
      await rebuild($)
      await $.ui.open({ id: PANE, title: 'Accounts', columns: 68, closeOnEscape: true })
      return { text: 'Accounts pane opened (Esc closes it).' }
    }
    const ask = parse(e.args)
    if (ask.kind === 'bad') return { text: ask.why }
    if (ask.kind === 'use') return { text: await switchTo($, ask.name) }
    const r = await runAccount($, argv(ask))
    if (ask.kind === 'save') {
      await refresh($)
      await rebuild($)
    }
    return { text: reply(ask, r) }
  })

  on('session.measure', async ($, e, next) => {
    limits = e.rateLimits
    $.ui.status(statusText(name, limits))
    if (name && limits.length) {
      const reading: Reading = { limits: [...limits], at: await $.clock.now() }
      await $.store.set(`reading:${name}`, reading)
    }
    const t = limitToast(name, limits, limits.length ? await others($) : [], warned)
    if (t) {
      warned.add(t.key)
      $.ui.toast(t.text, { timeoutMs: 15000 })
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = (await $.state.get(CARDS)).value ?? []
    const busy = (await $.state.get(BUSY)).value ?? null
    const note = (await $.state.get(NOTE)).value ?? null
    if (list.length === 0) return <Text dimColor>No saved accounts: /login, then /account save.</Text>
    return (
      <Box flexDirection="column">
        <Box flexDirection="row" gap={1}>
          {list.map((c) => (
            <Box key={c.name} flexDirection="column" width={32} borderStyle="single" paddingX={1}>
              <Box flexDirection="row" justifyContent="space-between">
                <Text bold={c.active}>{`${c.active ? '●' : '○'} ${c.name}`}</Text>
                {c.active ? (
                  <Text color="green">ACTIVE</Text>
                ) : busy === c.name ? (
                  <Text dimColor>switching…</Text>
                ) : (
                  <Button key={`use:${c.name}`} label="Switch" onPress={() => void switchTo($, c.name)} />
                )}
              </Box>
              <Text>{c.plan}</Text>
              {c.rows.map((r) => (
                <Text key={`${c.name}:${r.label}`} dimColor={!c.active}>{`${r.label} ${r.bar} ${r.pct.padStart(4)} ${r.when}`}</Text>
              ))}
              <Text dimColor>{c.detail}</Text>
            </Box>
          ))}
        </Box>
        {note ? <Text dimColor>{note}</Text> : null}
      </Box>
    )
  })
}
