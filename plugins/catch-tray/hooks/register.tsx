// Catch tray (navigator #413): what Claude catches mid-task (a step that fails with no issue yet, a wrong
// instruction, a later problem, an idea) lands in a side pane instead of a question, and the job seeker
// decides there: File · Drop · Watch. Built from the 🪤 lines in the main chat's replies (tray.ts), read
// once each as Claude Code stores them (session.append), so a compaction or a reload counts nothing twice.
// The 🪤 forms reach Claude from ~/.claude/rules/catch-tray.md (as the band's, #407).
//
// - This chat: the chat's own $.state; undecided catches die with the chat, nothing passed on.
// - Across chats: $.store, the same in every chat, reached only by Watch; Drop there is for good.
// - File starts a short turn of its own once the current reply ends ($.prompt.submit).
// - Each prompt carries the names already in the tray, and the chat's first the Drop notes, as data.
// - The pane opens docked at every chat start; a band row stays as the fallback while it is closed.
// - /catches opens the pane; from the phone (Remote Control) it prints a plain list, answered by typing
//   `file 2`, `drop 1 <note>`, `watch 3`.
// After a change here merges, run scripts/vm/band-update.sh (#411).
import type { Register } from 'claude-code'

import {
  EMPTY, addNote, applyText, chatsText, contextNote, drop, filePrompt, key, markFiling, nudged, numbered,
  fromText, phoneCommand, phoneList, reopen, times, waiting, watch, type Catch, type DropNote, type Tray, type Watched, type Where,
} from './tray'

const PANE = 'catch-tray'
const TITLE = 'Catch tray'
const REPO = 'https://github.com/codeapplied/navigator/issues/'
const AMBER = '#e6c83c'
const GREEN = '#50c878'
const BLUE = '#5fa8e6'
// The buttons are icons: 📝 file as an issue, 👀 watch across chats, ✕ drop (the job seeker knows them).
const ICON = { file: '📝', watch: '👀', drop: '✕' } as const

const HERE = { plugin: 'catch-tray', key: 'here' } as const
const SEEN = { plugin: 'catch-tray', key: 'seen' } as const
const DRAFTS = { plugin: 'catch-tray', key: 'drafts' } as const
const SHARED = { plugin: 'catch-tray', key: 'shared' } as const
const TOLD = { plugin: 'catch-tray', key: 'told' } as const
const ARMED = { plugin: 'catch-tray', key: 'armed' } as const
const COUNTED = { plugin: 'catch-tray', key: 'counted' } as const
const EDITING = { plugin: 'catch-tray', key: 'editing' } as const
const TAB = { plugin: 'catch-tray', key: 'tab' } as const
type Tab = 'new' | 'watching' | 'filed' | 'muted'
const FILE_TURN = { plugin: 'catch-tray', key: 'fileTurn' } as const
const FILE_HEAD = 'Catch tray: the job seeker pressed File'

const draftKey = (where: Where, name: string) => `${where}:${key(name)}`

// The tray as this chat sees it: This chat from $.state, Across chats fresh from $.store (another chat
// may have changed it).
async function load($: any): Promise<{ t: Tray; notes: DropNote[] }> {
  const here = (await $.state.get(HERE)).value ?? []
  const seen = (await $.state.get(SEEN)).value ?? []
  const watched = ((await $.store.get('watched')) as Watched[] | undefined) ?? []
  const quiet = ((await $.store.get('quiet')) as string[] | undefined) ?? []
  const notes = ((await $.store.get('notes')) as DropNote[] | undefined) ?? []
  return { t: { ...EMPTY, here, seen, watched, quiet }, notes }
}

async function save($: any, t: Tray, notes: DropNote[]) {
  await $.state.set(HERE, t.here)
  await $.state.set(SEEN, t.seen)
  await $.store.set('watched', t.watched)
  await $.store.set('quiet', t.quiet)
  await $.store.set('notes', notes)
  await $.state.set(SHARED, { watched: t.watched, quiet: t.quiet, notes })
}

async function takeDraft($: any, where: Where, name: string) {
  const drafts = (await $.state.get(DRAFTS)).value ?? {}
  const k = draftKey(where, name)
  const note = drafts[k] ?? ''
  if (k in drafts) {
    const { [k]: _, ...rest } = drafts
    await $.state.set(DRAFTS, rest)
  }
  return note
}

// The three buttons, shared by the pane and the phone's typed answers.
async function act($: any, what: 'file' | 'drop' | 'watch', where: Where, name: string, typed?: string) {
  const { t, notes } = await load($)
  const note = typed ?? (await takeDraft($, where, name))
  if (what === 'watch') {
    // The note goes along to the row's new place in Across chats.
    if (note) {
      const drafts = (await $.state.get(DRAFTS)).value ?? {}
      await $.state.set(DRAFTS, { ...drafts, [draftKey('across', name)]: note })
    }
    return save($, watch(t, name, await $.session.id()), notes)
  }
  if (what === 'drop') return save($, drop(t, where, name), addNote(notes, name, note))
  const row = (where === 'here' ? t.here : t.watched).find(x => key(x.name) === key(name) && x.status === 'open')
  if (!row) return
  await save($, markFiling(t, where, name), notes)
  await $.prompt.submit({ text: filePrompt(row, note) })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await $.command.register({ name: 'catches', description: 'Open the catch tray (on the phone: list the catches to file, drop or watch)', argumentHint: '[file|drop|watch <n> [note]]' })
    // A File turn ends with its chat: a watched card left on ⏳ by an earlier chat is undecided again.
    const { t, notes } = await load($)
    await save($, reopen(t), notes)
    void $.ui.open({ id: PANE, title: TITLE })
    return r
  })

  // Every reply row of the main chat, once, as it is stored: its 🪤 lines go into the tray. Read before
  // `next`, which stores the row unchanged (a row the engine appends is never refused).
  on('session.append', async ($, e, next) => {
    if (e.agentId !== undefined || e.door !== 'response' || e.message.role !== 'assistant') return next(e)
    const text = e.message.content.flatMap((b: any) => (b.type === 'text' ? [b.text] : [])).join('\n')
    if (text.includes('🪤')) {
      const { t, notes } = await load($)
      const done = applyText(t, text, await $.session.id(), (await $.state.get(COUNTED)).value ?? [])
      await $.state.set(COUNTED, done.counted)
      await save($, done.tray, notes)
    }
    return next(e)
  })

  // The turn a File press started (its prompt runs once the session is idle) is marked, for turn.complete.
  on('turn.start', async ($, e, next) => {
    if (e.text.includes(FILE_HEAD)) await $.state.set(FILE_TURN, true)
    return next(e)
  })

  // Another chat may have watched or dropped something: the pane redraws from the store after each turn.
  // A File turn that ended with no 🪤 filed line (Claude asked first, or the filing failed) puts its
  // row back to undecided, so no card waits on ⏳ for good.
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      const { t, notes } = await load($)
      if ((await $.state.get(FILE_TURN)).value) {
        await $.state.set(FILE_TURN, false)
        await save($, reopen(t), notes)
      } else await $.state.set(SHARED, { watched: t.watched, quiet: t.quiet, notes })
    }
    return r
  })

  on('prompt.submit', async ($, e, next) => {
    await $.state.set(COUNTED, [])
    // The phone's answer to /catches: `file 2`, `drop 1 <note>`, `watch 3`.
    if ((await $.state.get(ARMED)).value) {
      const cmd = phoneCommand(e.text)
      if (!cmd) await $.state.set(ARMED, false)
      else {
        const { t } = await load($)
        const row = numbered(t)[cmd.n - 1]
        if (!row) return { drop: `Catch tray: no catch numbered ${cmd.n}. /catches lists them.` }
        await act($, cmd.act, row.where, row.name, cmd.note)
        const after = await load($)
        return { drop: `Catch tray: ${cmd.act} ${cmd.n} (${row.name}) done.\n${phoneList(after.t, after.notes)}` }
      }
    }
    const { t, notes } = await load($)
    const start = !(await $.state.get(TOLD)).value
    if (start) await $.state.set(TOLD, true)
    const note = contextNote(t, notes, start)
    return note ? next({ ...e, context: [...(e.context ?? []), note] }) : next(e)
  })

  on('command.run', { command: 'catches' }, async ($, e) => {
    const cmd = phoneCommand(e.args ?? '')
    if (cmd) {
      const { t } = await load($)
      const row = numbered(t)[cmd.n - 1]
      if (!row) return { text: `No catch numbered ${cmd.n}.` }
      await act($, cmd.act, row.where, row.name, cmd.note)
    }
    const { t, notes } = await load($)
    if (e.origin?.kind === 'bridge') {
      await $.state.set(ARMED, true)
      return { text: phoneList(t, notes) }
    }
    await $.ui.open({ id: PANE, title: TITLE })
    return { text: cmd ? `Catch tray: ${cmd.act} ${cmd.n} done.` : 'Catch tray opened.' }
  })

  // Fallback while the pane is closed or waits undrawn: one row under whatever else draws in the band.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const drawn = await next(e)
    if (e.props.hasSurvey) return drawn
    // The engine's own band is empty without a survey: only another mod's tree is kept.
    const below = drawn && (drawn as any).type !== 'engine' ? drawn : null
    const pane = (await $.ui.panes()).find((p: any) => p.id === PANE)
    if (pane?.isPlaced && pane.isShown) return below ?? drawn
    const here = (await $.state.get(HERE)).value ?? []
    const n = waiting({ ...EMPTY, here })
    const { Box, Text, Button } = $.ui.resolve(e)
    const row = (
      <Box key="catch-tray" flexDirection="row">
        <Text>{'  '}</Text>
        {n ? <Text color={AMBER}>{`🪤 ${n} catch${n === 1 ? '' : 'es'} waiting `}</Text> : <Text color={GREEN}>{'🪤 no catches waiting '}</Text>}
        <Button key="open" plain label="open" onPress={() => void $.ui.open({ id: PANE, title: TITLE })} />
      </Box>
    )
    return (
      <Box flexDirection="column" width={e.props.bodyColumns}>
        {below}
        {row}
      </Box>
    )
  })

  // The pane (#413, the job seeker's pick from six layouts, 2026-10-19): Inbox rows under Tabs. The top
  // line is the tabs (New · Watching · Filed · 🔇 Muted, the last two only when they hold something); under
  // it one catch per line (a coloured dot, the name, its count, then 📝 👀 ✕ ✎), its 💡 tip dim beneath.
  // The note box opens under its row on ✎; a kept note shows in italics there.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e) as any
    const { Box, Text, Button, Link } = els
    const Input = e.surface === 'mobile' ? undefined : els.Input
    const here: Catch[] = (await $.state.get(HERE)).value ?? []
    const seen: string[] = (await $.state.get(SEEN)).value ?? []
    const drafts: Record<string, string> = (await $.state.get(DRAFTS)).value ?? {}
    const editing: string | null = (await $.state.get(EDITING)).value ?? null
    const shared = (await $.state.get(SHARED)).value ?? { watched: [], quiet: [], notes: [] }
    const W = e.props.bodyColumns

    const open = here.filter(c => c.status !== 'filed')
    const filed = here.filter(c => c.status === 'filed')
    const watched: Watched[] = shared.watched
    const muted = [
      ...shared.notes.map((n: DropNote) => ({ name: n.name, note: n.note })),
      ...shared.quiet.filter((q: string) => !shared.notes.some((n: DropNote) => key(n.name) === key(q))).map((q: string) => ({ name: q, note: '' })),
    ]
    const tabs: { id: Tab; label: string; n: number; color?: string }[] = [
      { id: 'new', label: 'New', n: open.length, color: AMBER },
      { id: 'watching', label: 'Watching', n: watched.length, color: watched.some(nudged) ? AMBER : BLUE },
      ...(filed.length ? [{ id: 'filed' as Tab, label: 'Filed', n: filed.length, color: GREEN }] : []),
      ...(muted.length ? [{ id: 'muted' as Tab, label: '🔇', n: muted.length }] : []),
    ]
    const picked: Tab = (await $.state.get(TAB)).value ?? 'new'
    const tab = tabs.some(t => t.id === picked) ? picked : 'new'

    const setDraft = (k: string) => (value: string) =>
      void $.state.get(DRAFTS).then((d: any) => $.state.set(DRAFTS, { ...(d.value ?? {}), [k]: value }))
    const press = (what: 'file' | 'drop' | 'watch', where: Where, name: string) => () =>
      void $.state.set(EDITING, null).then(() => act($, what, where, name))
    const unmute = (name: string) => () =>
      void load($).then(({ t, notes }) =>
        save($, { ...t, quiet: t.quiet.filter(q => key(q) !== key(name)) }, notes.filter(x => key(x.name) !== key(name))),
      )

    // One catch: the line with its dot, name, count and icons; the tip (and where from) dim under it.
    const row = (where: Where, c: { name: string; from?: string; tip?: string; status: string }, dot: string, badge: string, buttons: ('file' | 'watch' | 'drop')[], badgeColor?: string) => {
      const k = draftKey(where, c.name)
      const note = drafts[k] ?? ''
      const filing = c.status === 'filing'
      const tip = [c.tip ? `💡 ${c.tip}` : '', c.from && c.from.trim() !== 'A' ? `from ${c.from}` : ''].filter(Boolean).join(' · ')
      return (
        <Box key={`${where}:${key(c.name)}`} flexDirection="column" width={W}>
          <Box flexDirection="row" justifyContent="space-between" width={W}>
            <Box flexDirection="row" flexShrink={1}>
              <Text color={dot}>{'● '}</Text>
              <Text bold wrap="truncate">{c.name}</Text>
              {badge ? <Text color={badgeColor} dimColor={!badgeColor}>{` ${badge}`}</Text> : null}
            </Box>
            {filing ? (
              <Text color={BLUE}>{' ⏳ filing'}</Text>
            ) : (
              <Box flexDirection="row" flexShrink={0} gap={1} marginLeft={1}>
                {buttons.map(b => <Button key={`${b}:${k}`} plain label={ICON[b]} onPress={press(b, where, c.name)} />)}
                {Input ? <Button key={`edit:${k}`} plain label="✎" onPress={() => void $.state.set(EDITING, editing === k ? null : k)} /> : null}
              </Box>
            )}
          </Box>
          {tip ? <Text dimColor wrap="wrap">{`  ${tip}`}</Text> : null}
          {Input && editing === k ? (
            <Box flexDirection="row">
              <Text>{'  '}</Text>
              <Input key={`n:${k}`} placeholder="note: for the issue, or why to drop it" value={note} submitLabel="keep" onInput={setDraft(k)} onSubmit={() => void $.state.set(EDITING, null)} />
            </Box>
          ) : note ? (
            <Text italic dimColor wrap="wrap">{`  ✎ ${note}`}</Text>
          ) : null}
        </Box>
      )
    }

    const body = () => {
      if (tab === 'watching')
        return watched.length
          ? watched.map(w => {
              const again = seen.some(s => key(s) === key(w.name))
              const badge = `×${w.count} · ${chatsText(w.chats.length)}${nudged(w) ? ' ⚠ file it?' : ''}${again ? ' ↺' : ''}`
              return row('across', w, nudged(w) ? AMBER : BLUE, badge, ['file', 'drop'], nudged(w) ? AMBER : undefined)
            })
          : [<Text key="none" dimColor>{'Nothing watched. 👀 on a new catch keeps it across chats.'}</Text>]
      if (tab === 'filed')
        return filed.map(c => (
          <Box key={`f:${key(c.name)}`} flexDirection="row">
            <Link href={`${REPO}${c.issue}`}>
              <Text color={GREEN}>{`${c.security ? '🔒' : '✓'} #${c.issue} `}</Text>
            </Link>
            <Text dimColor wrap="truncate">{c.name}</Text>
          </Box>
        ))
      if (tab === 'muted')
        return [
          <Text key="why" dimColor>{'Claude skips these. ✕ lets one be caught again.'}</Text>,
          ...muted.map(m => (
            <Box key={`m:${key(m.name)}`} flexDirection="row" gap={1}>
              <Button key={`rm:${key(m.name)}`} plain label="✕" onPress={unmute(m.name)} />
              <Box flexShrink={1}>
                <Text dimColor wrap="wrap">{m.note ? `${m.name}: ${m.note}` : m.name}</Text>
              </Box>
            </Box>
          )),
        ]
      return open.length
        ? open.map(c => row('here', c, AMBER, times(c.count).trim(), ['file', 'watch', 'drop']))
        : [<Text key="none" color={GREEN}>{'Nothing new caught.'}</Text>]
    }

    return (
      <Box flexDirection="column" width={W}>
        <Box flexDirection="row" flexWrap="wrap">
          {tabs.map((t, i) => (
            <Box key={`tb:${t.id}`} flexDirection="row">
              {i ? <Text dimColor>{' │ '}</Text> : null}
              {t.id === tab ? <Text color={t.color}>{'● '}</Text> : null}
              <Button key={`tab:${t.id}`} plain dimColor={t.id !== tab} label={`${t.label} ${t.n}`} onPress={() => void $.state.set(TAB, t.id)} />
            </Box>
          ))}
        </Box>
        <Text dimColor wrap="truncate">{'─'.repeat(Math.max(0, W))}</Text>
        {body()}
      </Box>
    )
  })
}
