import type { Register } from 'claude-code'

import {
  accounts, alertSetting, argv, cards, failoverPlan, infos, limitToast, NEAR, nearAlert, logLines, logSwitch, nextReset, ownerOf, parse, phoneNote, reminderText, reply, statusText, weekLine,
  type Level, type Limit, type Reading, type Switch,
} from './account'

// The account switch (#478, #486, #491). `/account` opens a pane with each saved Claude account side by
// side (layout C2): the active one live, the others from their last reading (`0% reset ✓` once their
// reset has passed), a Switch button on each other, `★ more room` on the one to pick, bars coloured by
// level (C1), this chat's context fill, the renewal day, the week's use and the last switches.
// `/account <name>` swaps by typing. Both run with no model turn, so they work after the usage limit
// has stopped the chat. The status line names the account and its 5-hour use; a toast near the limit
// names the accounts to switch to, and one when the account you left resets. The swap is
// claude-account's (scripts/vm/claude-account): only the account part of the login, never a token on screen.

const PANE = 'accounts'
const CARDS = { plugin: 'account-switch', key: 'cards' } as const
const BUSY = { plugin: 'account-switch', key: 'busy' } as const
const NOTE = { plugin: 'account-switch', key: 'note' } as const
const LOG = { plugin: 'account-switch', key: 'log' } as const

const COLOUR: Record<Level, string | undefined> = { ok: 'green', warn: 'yellow', high: 'red', none: undefined }

// This chat's view: the signed-in account, its last usage reading, the windows already warned about,
// and the reset reminder armed for the account left behind.
let name = ''
let limits: readonly Limit[] = []
const warned = new Set<string>()
const alerted = new Set<string>() // windows this chat has handed to account-alert (#927)
let line: { at: number; value: number | undefined } | undefined // the alert line, read at most once a minute
let reminder: { name: string; at: number; cancel: () => void } | undefined

async function runAccount($: any, args: string[]) {
  try {
    return await $.process.run(args, { timeoutMs: 15000 })
  } catch (err) {
    return { exitCode: 127, stdout: '', stderr: `claude-account did not run: ${(err as Error).message}` }
  }
}

// The alert line from account-alert's setting (#927): a percent, or undefined when the alert is off.
async function alertLine($: any) {
  const now = await $.clock.now()
  if (line && now - line.at < 60000) return line.value
  const r = await runAccount($, ['account-alert', 'at'])
  const v = r.exitCode === 0 ? alertSetting(r.stdout) : NEAR
  line = { at: now, value: v }
  return v
}

async function refresh($: any) {
  const r = await runAccount($, ['claude-account', 'current'])
  // A failed read is not a switch: keep the name, the reading and the warnings as they were.
  const now = r.exitCode === 0 ? r.stdout.trim() : name
  if (now !== name) {
    warned.clear() // the new account's windows warn afresh
    limits = [] // the last reading was the other account's
  }
  name = now
  $.ui.status(statusText(name, limits))
}

// A switch made in another chat reaches an idle chat's status line within 15 s (#665).
let following = false
function follow($: any) {
  if (following) return
  following = true
  $.clock.every(15000, () => refresh($))
}

// The toast when the account you left resets (#491, 10): one timer, moved when a nearer reset appears.
async function arm($: any, target: { name: string; at: number } | undefined, now: number) {
  if (reminder && target && reminder.name === target.name && reminder.at === target.at) return
  reminder?.cancel()
  reminder = undefined
  if (!target) return
  const timer = $.clock.after(target.at - now, () => {
    if (name !== target.name) $.ui.toast(reminderText(target.name), { timeoutMs: 20000 })
    reminder = undefined
  })
  reminder = { ...target, cancel: () => timer.cancel() }
}

// Rebuilds the cards from claude-account's details and the readings kept across chats.
async function rebuild($: any) {
  const list = infos((await runAccount($, ['claude-account', 'info'])).stdout)
  const readings: Record<string, Reading | undefined> = {}
  for (const i of list) readings[i.name] = (await $.store.get(`reading:${i.name}`)) as Reading | undefined
  const now = await $.clock.now()
  let context: number | undefined
  try {
    context = (await $.session.usage()).context?.percent
  } catch {
    context = undefined
  }
  await $.state.set(CARDS, cards(list, readings, limits, now, context))
  await $.state.set(LOG, ((await $.store.get('switches')) as Switch[] | undefined) ?? [])
  await arm($, nextReset(list, readings, now), now)
}

async function switchTo($: any, to: string) {
  await $.state.set(BUSY, to)
  if (!name) await refresh($)
  const from = name
  const ask = { kind: 'use' as const, name: to }
  const r = await runAccount($, argv(ask))
  const said = reply(ask, r)
  if (r.exitCode === 0 && r.stdout.trim().startsWith('now ')) {
    const log = logSwitch(((await $.store.get('switches')) as Switch[] | undefined) ?? [], { at: await $.clock.now(), from, to })
    await $.store.set('switches', log)
    limits = [] // the last reading was the other account's
  }
  await refresh($)
  await rebuild($)
  await $.state.set(NOTE, r.exitCode === 0 && r.stdout.trim().startsWith('now ') ? `${said}\n${phoneNote(to)}` : said)
  await $.state.set(BUSY, null)
  return said
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'account', description: 'Claude accounts: open the accounts pane, switch (/account <name>), list, or save the signed-in one (/account save)' })
    await refresh($)
    await rebuild($)
    follow($)
    return next(e)
  })

  on('command.run', { command: 'account' }, async ($, e) => {
    if (e.args.trim() === '') {
      await $.state.set(NOTE, null)
      await rebuild($)
      await $.ui.open({ id: PANE, title: 'Accounts', columns: 72, closeOnEscape: true })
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
    await refresh($) // the account may have been switched in another chat (#665)
    const saved = e.rateLimits.length ? accounts((await runAccount($, ['claude-account', 'list'])).stdout).map((a) => a.name) : []
    const readings: Record<string, Reading | undefined> = {}
    for (const n of saved) readings[n] = (await $.store.get(`reading:${n}`)) as Reading | undefined
    if (name && e.rateLimits.length) {
      // A reply sent before a swap carries the old account's figures (#927): file them under it, and keep
      // this chat's status line on the account it is signed in to now.
      const owner = ownerOf(name, e.rateLimits, readings)
      if (owner !== name) {
        await $.store.set(`reading:${owner}`, { limits: [...e.rateLimits], at: await $.clock.now() } satisfies Reading)
        return next(e)
      }
    }
    limits = e.rateLimits
    $.ui.status(statusText(name, limits))
    const now = await $.clock.now()
    if (name && limits.length) {
      const reading: Reading = { limits: [...limits], at: now }
      await $.store.set(`reading:${name}`, reading)
    }
    const line = name && limits.length ? await alertLine($) : undefined
    // The toast says what the flash says: the account with room, or a wait for the reset; off is off (#927 review).
    const others = saved.filter((n) => n !== name)
    const plan = line === undefined ? undefined : failoverPlan(name, limits, saved, readings, now, line)
    const t = plan && limitToast(name, limits, plan.kind === 'swap' ? [plan.to] : [], warned, line, others.length)
    if (t) {
      warned.add(t.key)
      $.ui.toast(t.text, { timeoutMs: 15000 })
    }
    // The alert for every chat at once (#927, D8): account-alert flashes the VM screen once per window.
    // A person presses Switch; nothing here swaps.
    const a = line === undefined ? undefined : nearAlert(name, limits, saved, readings, now, line)
    if (a && !alerted.has(a.key)) {
      alerted.add(a.key)
      await runAccount($, a.argv)
    }
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = (await $.state.get(CARDS)).value ?? []
    const busy = (await $.state.get(BUSY)).value ?? null
    const note = (await $.state.get(NOTE)).value ?? null
    const log = (await $.state.get(LOG)).value ?? []
    if (list.length === 0) return <Text dimColor>No saved accounts: /login, then /account save.</Text>
    const week = weekLine(list)
    return (
      <Box flexDirection="column">
        {week ? <Text dimColor>{week}</Text> : null}
        <Box flexDirection="row" gap={1}>
          {list.map((c) => (
            <Box key={c.name} flexDirection="column" width={34} borderStyle="single" paddingX={1}>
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
                <Box key={`${c.name}:${r.label}`} flexDirection="row">
                  <Text dimColor={!c.active}>{`${r.label} `}</Text>
                  <Text color={COLOUR[r.level]}>{'━'.repeat(r.fill)}</Text>
                  <Text dimColor>{'─'.repeat(10 - r.fill)}</Text>
                  <Text color={COLOUR[r.level]}>{` ${r.pct.padStart(4)}`}</Text>
                  <Text dimColor>{r.when ? ` ${r.when}` : ''}</Text>
                </Box>
              ))}
              {c.room ? <Text color="green">★ more room</Text> : null}
              {c.context ? <Text dimColor>{c.context}</Text> : null}
              {c.renews ? <Text dimColor>{c.renews}</Text> : null}
              <Text dimColor>{c.detail}</Text>
            </Box>
          ))}
        </Box>
        {note ? <Text dimColor>{note}</Text> : null}
        {logLines(log).map((l, k) => (
          <Text key={`log:${k}`} dimColor>{l}</Text>
        ))}
      </Box>
    )
  })
}
