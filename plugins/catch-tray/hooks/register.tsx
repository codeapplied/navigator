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
  phoneCommand, phoneList, times, waiting, watch, type Catch, type DropNote, type Tray, type Watched, type Where,
} from './tray'

const PANE = 'catch-tray'
const TITLE = 'Catch tray'
const REPO = 'https://github.com/codeapplied/navigator/issues/'
const AMBER = '#e6c83c'
const GREEN = '#50c878'
// The buttons are icons, named once in the legend under the pane's first heading.
const ICON = { file: '📝', watch: '👀', drop: '✕' } as const
const LEGEND = '📝 file as an issue · 👀 watch across chats · ✕ drop'

const HERE = { plugin: 'catch-tray', key: 'here' } as const
const SEEN = { plugin: 'catch-tray', key: 'seen' } as const
const DRAFTS = { plugin: 'catch-tray', key: 'drafts' } as const
const SHARED = { plugin: 'catch-tray', key: 'shared' } as const
const TOLD = { plugin: 'catch-tray', key: 'told' } as const
const ARMED = { plugin: 'catch-tray', key: 'armed' } as const
const COUNTED = { plugin: 'catch-tray', key: 'counted' } as const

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
    const { t, notes } = await load($)
    await $.state.set(SHARED, { watched: t.watched, quiet: t.quiet, notes })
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

  // Another chat may have watched or dropped something: the pane redraws from the store after each turn.
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      const { t, notes } = await load($)
      await $.state.set(SHARED, { watched: t.watched, quiet: t.quiet, notes })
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

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button, Link } = $.ui.resolve(e)
    const Input = e.surface === 'mobile' ? undefined : ($.ui.resolve(e) as any).Input
    const here: Catch[] = (await $.state.get(HERE)).value ?? []
    const seen: string[] = (await $.state.get(SEEN)).value ?? []
    const drafts: Record<string, string> = (await $.state.get(DRAFTS)).value ?? {}
    const shared = (await $.state.get(SHARED)).value ?? { watched: [], quiet: [], notes: [] }
    const W = e.props.bodyColumns

    const setDraft = (k: string) => (value: string) =>
      void $.state.get(DRAFTS).then((d: any) => $.state.set(DRAFTS, { ...(d.value ?? {}), [k]: value }))
    const press = (what: 'file' | 'drop' | 'watch', where: Where, name: string) => () => void act($, what, where, name)
    const filed = (n?: number, security?: boolean) => (
      <Link href={`${REPO}${n}`}>
        <Text color={GREEN}>{`✓ filed #${n}${security ? ' · security' : ''}`}</Text>
      </Link>
    )
    // The buttons on a line of their own, the note under them: a long note wraps there and never pushes
    // a button out of the pane.
    const actions = (where: Where, name: string, k: string, buttons: ('file' | 'drop' | 'watch')[]) => (
      <Box flexDirection="column">
        <Box flexDirection="row">
          <Text>{'  '}</Text>
          {buttons.map(b => (
            <Button key={`${b}:${k}`} label={ICON[b]} variant={b === 'file' ? 'primary' : undefined} onPress={press(b, where, name)} />
          ))}
        </Box>
        {Input ? (
          <Box flexDirection="row">
            <Text>{'  '}</Text>
            <Input key={`n:${k}`} placeholder="note…" value={drafts[k] ?? ''} submitLabel="keep" onInput={setDraft(k)} onSubmit={setDraft(k)} />
          </Box>
        ) : null}
      </Box>
    )
    const hereRow = (c: Catch) => {
      const k = draftKey('here', c.name)
      return (
        <Box key={`h:${k}`} flexDirection="column" width={W}>
          <Box flexDirection="row">
            <Text bold={c.status === 'open'} dimColor={c.status !== 'open'} wrap="truncate">{`${c.name}${times(c.count)}${c.from ? ` · from ${c.from}` : ''} `}</Text>
            {c.status === 'filed' ? filed(c.issue, c.security) : c.status === 'filing' ? <Text dimColor>{'filing…'}</Text> : null}
          </Box>
          {c.tip && c.status === 'open' ? <Text dimColor wrap="wrap">{`  💡 ${c.tip}`}</Text> : null}
          {c.status === 'open' ? actions('here', c.name, k, ['file', 'drop', 'watch']) : null}
        </Box>
      )
    }
    const acrossRow = (w: Watched) => {
      const k = draftKey('across', w.name)
      const here = seen.some(s => key(s) === key(w.name))
      return (
        <Box key={`a:${k}`} flexDirection="column" width={W}>
          <Text color={nudged(w) ? AMBER : undefined} bold wrap="truncate">{`${w.name} ×${w.count} · ${chatsText(w.chats.length)}`}</Text>
          {nudged(w) ? <Text color={AMBER}>{'  seen 3 times, file it?'}</Text> : null}
          {here ? <Text inverse>{' seen in this chat '}</Text> : null}
          {w.tip ? <Text dimColor wrap="wrap">{`  💡 ${w.tip}`}</Text> : null}
          {w.status === 'filing' ? <Text dimColor>{'  filing…'}</Text> : actions('across', w.name, k, ['file', 'drop'])}
        </Box>
      )
    }
    const removeNote = (n: DropNote) => () =>
      void load($).then(({ t, notes }) => save($, t, notes.filter(x => key(x.name) !== key(n.name))))

    return (
      <Box flexDirection="column" width={W}>
        <Text bold>{'This chat'}</Text>
        <Text dimColor wrap="truncate">{LEGEND}</Text>
        {here.length ? here.map(hereRow) : <Text color={GREEN}>{'no catches waiting'}</Text>}
        <Text>{' '}</Text>
        <Text bold>{'Across chats'}</Text>
        {shared.watched.length ? shared.watched.map(acrossRow) : <Text dimColor>{'nothing watched'}</Text>}
        {shared.notes.length ? (
          <Box flexDirection="column">
            <Text>{' '}</Text>
            <Text bold>{'Drop notes Claude is told'}</Text>
            {shared.notes.map((n: DropNote) => (
              <Box key={`d:${key(n.name)}`} flexDirection="row">
                <Text dimColor wrap="truncate">{`${n.name}: ${n.note} `}</Text>
                <Button key={`rm:${key(n.name)}`} plain label="remove" onPress={removeNote(n)} />
              </Box>
            ))}
          </Box>
        ) : null}
      </Box>
    )
  })
}
