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
// The buttons are icons, named once in the key on the pane's header.
const ICON = { file: '📝', watch: '👀', drop: '✕' } as const

const HERE = { plugin: 'catch-tray', key: 'here' } as const
const SEEN = { plugin: 'catch-tray', key: 'seen' } as const
const DRAFTS = { plugin: 'catch-tray', key: 'drafts' } as const
const SHARED = { plugin: 'catch-tray', key: 'shared' } as const
const TOLD = { plugin: 'catch-tray', key: 'told' } as const
const ARMED = { plugin: 'catch-tray', key: 'armed' } as const
const COUNTED = { plugin: 'catch-tray', key: 'counted' } as const
const EDITING = { plugin: 'catch-tray', key: 'editing' } as const
const MUTED_OPEN = { plugin: 'catch-tray', key: 'mutedOpen' } as const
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

  // The pane (#413, redrawn after the job seeker's test run): a header with the icon key, then cards
  // grouped by what they need, each group only when it holds something: To decide (this chat, amber),
  // Watching (all chats, blue; amber once seen 3 times), Filed (one line each), and Muted folded at the
  // foot. A card's note box opens only on ✎.
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e) as any
    const { Box, Text, Button, Link } = els
    const Input = e.surface === 'mobile' ? undefined : els.Input
    const here: Catch[] = (await $.state.get(HERE)).value ?? []
    const seen: string[] = (await $.state.get(SEEN)).value ?? []
    const drafts: Record<string, string> = (await $.state.get(DRAFTS)).value ?? {}
    const editing: string | null = (await $.state.get(EDITING)).value ?? null
    const mutedOpen: boolean = (await $.state.get(MUTED_OPEN)).value ?? false
    const shared = (await $.state.get(SHARED)).value ?? { watched: [], quiet: [], notes: [] }
    const W = e.props.bodyColumns
    const card = W - 2 // inside the card's border

    const setDraft = (k: string) => (value: string) =>
      void $.state.get(DRAFTS).then((d: any) => $.state.set(DRAFTS, { ...(d.value ?? {}), [k]: value }))
    const closeEditor = () => void $.state.set(EDITING, null)
    const press = (what: 'file' | 'drop' | 'watch', where: Where, name: string) => () =>
      void $.state.set(EDITING, null).then(() => act($, what, where, name))
    const toggleEditor = (k: string) => () => void $.state.set(EDITING, editing === k ? null : k)

    const open = here.filter(c => c.status !== 'filed')
    const filed = here.filter(c => c.status === 'filed')
    const watched: Watched[] = shared.watched
    const muted = [
      ...shared.notes.map((n: DropNote) => ({ name: n.name, note: n.note })),
      ...shared.quiet.filter((q: string) => !shared.notes.some((n: DropNote) => key(n.name) === key(q))).map((q: string) => ({ name: q, note: '' })),
    ]

    const heading = (label: string, scope: string, n: number, color?: string) => (
      <Box flexDirection="row" marginTop={1}>
        <Text bold color={color}>{label}</Text>
        <Text dimColor>{` · ${scope} (${n})`}</Text>
      </Box>
    )
    // The card's foot: the buttons, ✎ for the note, and the note itself (or its box while ✎ is open).
    const foot = (where: Where, name: string, buttons: ('file' | 'watch' | 'drop')[]) => {
      const k = draftKey(where, name)
      const note = drafts[k] ?? ''
      return (
        <Box flexDirection="column">
          <Box flexDirection="row" gap={1}>
            {buttons.map(b => (
              <Button key={`${b}:${k}`} label={ICON[b]} variant={b === 'file' ? 'primary' : undefined} onPress={press(b, where, name)} />
            ))}
            {Input ? <Button key={`edit:${k}`} label={editing === k ? '✎ done' : note ? '✎ edit note' : '✎ note'} onPress={toggleEditor(k)} /> : null}
          </Box>
          {Input && editing === k ? (
            <Input key={`n:${k}`} placeholder="a note for the issue, or why to drop it" value={note} submitLabel="keep" onInput={setDraft(k)} onSubmit={closeEditor} />
          ) : note ? (
            <Text italic dimColor wrap="wrap">{`✎ ${note}`}</Text>
          ) : null}
        </Box>
      )
    }
    const top = (name: string, badge: string, badgeColor?: string) => (
      <Box flexDirection="row" justifyContent="space-between" width={card - 2}>
        <Box flexShrink={1}><Text bold wrap="wrap">{name}</Text></Box>
        {badge ? <Text color={badgeColor} dimColor={!badgeColor}>{` ${badge}`}</Text> : null}
      </Box>
    )
    const decideCard = (c: Catch) => (
      <Box key={`h:${key(c.name)}`} flexDirection="column" borderStyle="round" borderColor={AMBER} paddingX={1} width={W}>
        {top(c.name, times(c.count).trim())}
        {c.tip ? <Text wrap="wrap">{`💡 ${c.tip}`}</Text> : null}
        {c.from ? <Text dimColor wrap="truncate">{fromText(c.from)}</Text> : null}
        {c.status === 'filing' ? <Text color={BLUE}>{'⏳ filing as an issue…'}</Text> : foot('here', c.name, ['file', 'watch', 'drop'])}
      </Box>
    )
    const watchCard = (w: Watched) => {
      const hot = nudged(w)
      const again = seen.some(s => key(s) === key(w.name))
      return (
        <Box key={`a:${key(w.name)}`} flexDirection="column" borderStyle="round" borderColor={hot ? AMBER : BLUE} paddingX={1} width={W}>
          {top(w.name, `×${w.count} · ${chatsText(w.chats.length)}`, hot ? AMBER : undefined)}
          {hot ? <Text color={AMBER}>{`⚠ seen ${w.count} times: file it?`}</Text> : null}
          {again ? <Text color={BLUE}>{'↺ caught again in this chat'}</Text> : null}
          {w.tip ? <Text wrap="wrap">{`💡 ${w.tip}`}</Text> : null}
          {w.status === 'filing' ? <Text color={BLUE}>{'⏳ filing as an issue…'}</Text> : foot('across', w.name, ['file', 'drop'])}
        </Box>
      )
    }
    const filedLine = (c: Catch) => (
      <Box key={`f:${key(c.name)}`} flexDirection="row">
        <Link href={`${REPO}${c.issue}`}>
          <Text color={GREEN}>{`${c.security ? '🔒' : '✓'} #${c.issue} `}</Text>
        </Link>
        <Text dimColor wrap="truncate">{c.name}</Text>
      </Box>
    )
    const unmute = (name: string) => () =>
      void load($).then(({ t, notes }) =>
        save($, { ...t, quiet: t.quiet.filter(q => key(q) !== key(name)) }, notes.filter(x => key(x.name) !== key(name))),
      )

    const empty = !open.length && !watched.length && !filed.length
    return (
      <Box flexDirection="column" width={W}>
        <Box flexDirection="row" justifyContent="space-between" flexWrap="wrap" width={W}>
          <Text bold>{'🪤 Catches'}</Text>
          <Text dimColor>{'📝 file · 👀 watch · ✕ drop'}</Text>
        </Box>
        {empty ? (
          <Box flexDirection="column" marginTop={1}>
            <Text color={GREEN}>{'Nothing caught.'}</Text>
            <Text dimColor wrap="wrap">{'When Claude spots something that may deserve an issue, it lands here for you to file, watch or drop, whenever suits you.'}</Text>
          </Box>
        ) : null}
        {open.length ? heading('To decide', 'this chat', open.length, AMBER) : null}
        {open.map(decideCard)}
        {watched.length ? heading('Watching', 'all chats', watched.length, BLUE) : null}
        {watched.map(watchCard)}
        {filed.length ? heading('Filed', 'this chat', filed.length, GREEN) : null}
        {filed.map(filedLine)}
        {muted.length ? (
          <Box flexDirection="column" marginTop={1}>
            <Button key="muted" plain label={`${mutedOpen ? '▾' : '▸'} 🔇 Claude skips these (${muted.length})`} onPress={() => void $.state.set(MUTED_OPEN, !mutedOpen)} />
            {mutedOpen
              ? muted.map(m => (
                  <Box key={`m:${key(m.name)}`} flexDirection="row" gap={1}>
                    <Button key={`rm:${key(m.name)}`} plain label="✕" onPress={unmute(m.name)} />
                    <Box flexShrink={1}>
                      <Text dimColor wrap="wrap">{m.note ? `${m.name}: ${m.note}` : m.name}</Text>
                    </Box>
                  </Box>
                ))
              : null}
          </Box>
        ) : null}
      </Box>
    )
  })
}
