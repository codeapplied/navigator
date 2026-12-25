// Band rule (#438, plugins/README.md): a band button never starts a turn in the chat and never touches
// the prompt box; it changes the band itself, or hands the work to a background helper and shows the
// result in the band.
//
// Catch tray (navigator #413): what Claude catches mid-task (a step that fails with no issue yet, a wrong
// instruction, a later problem, an idea) lands in the band above the prompt instead of a question, and the job seeker
// decides there: File · Drop · Watch. Built from the 🔔 side notes (#570) and 🪤 lines in the main chat's replies (tray.ts), read
// once each as Claude Code stores them (session.append), so a compaction or a reload counts nothing twice.
// The 🪤 forms reach Claude from ~/.claude/rules/catch-tray.md (as the band's, #407).
//
// - This chat: the chat's own $.state; undecided catches die with the chat, nothing passed on. A /clear
//   is no end (#435): its undecided catches go by $.store, under the folder, to the cleared chat's first
//   prompt, which hands Claude the Drop notes again.
// - Across chats: $.store, the same in every chat, reached only by Watch; Drop there is for good.
// - File hands the catch to a background helper (a Sonnet subagent, #438): the row shows ⏳, then ✓ #n,
//   or ⚠ with the reason; the helper's finished notice is kept out of the chat. A filed row whose labels
//   GitHub doesn't show keeps a ⚠ naming them (#481, #940).
// - Each prompt carries the names already in the tray, and the chat's first the Drop notes, as data.
// - The tray draws in its pane, opened from a 🪤 segment in the band (#1318, the job seeker's pick,
//   2026-12-25). It reverses #429, which moved it into the band because a pane moves as the window is
//   resized (Claude Code places panes): the band's segment, at every width, is what stays put now.
// - /catches prints a plain list (terminal and phone), answered by typing `file 2`, `drop 1 <note>`,
//   `watch 3`.
// After a change here merges, run scripts/vm/band-update.sh (#411).
import type { Register } from 'claude-code'

import {
  EMPTY, HELPER, addNote, carried, helperSteps, labelsOf, stepsWarning, leftOnClear, type Cleared, applyText, chatsText, contextNote, drop, chatOf, checks, helperPrompt, helperResult, key, proofCommand, markFiling, nudged, numbered,
  phoneCommand, phoneList, reopen, settle, times, watch, type Catch, type DropNote, type Tray, type Watched, type Where,
} from './tray'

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
const MORE = { plugin: 'catch-tray', key: 'more' } as const
// Catches shown before `+n more` (#429): the band shares the screen with the transcript.
const SHOWN = 3
const HELPERS = { plugin: 'catch-tray', key: 'helpers' } as const
const FINISHED = { plugin: 'catch-tray', key: 'finished' } as const

// The tray's pane (#1318): opened from the band's 🪤 segment, Esc closes it.
const TRAY_PANE = { id: 'catches', title: '🪤 Catches', columns: 64, closeOnEscape: true } as const

const draftKey =(where: Where, name: string) => `${where}:${key(name)}`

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

// The three buttons, shared by the band and the phone's typed answers.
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
  const spawned = await $.agent.spawn({
    prompt: helperPrompt(row, note, chatOf(await $.session.cwd())),
    description: `${HELPER} ${row.name}`.slice(0, 60),
    subagentType: 'general-purpose',
    model: 'sonnet',
  })
  if (spawned.deny || !spawned.agentId) {
    const after = await load($)
    return save($, settle(after.t, where, name, { kind: 'warn', reason: spawned.deny ? `helper refused: ${spawned.deny}`.slice(0, 120) : "the helper didn't start" }), after.notes)
  }
  const helpers = (await $.state.get(HELPERS)).value ?? {}
  await $.state.set(HELPERS, { ...helpers, [spawned.agentId]: { where, name, at: await $.clock.now() } })
}

// The rows a live helper is filing, as `<where>:<name key>`.
async function busy($: any) {
  const helpers: Record<string, { where: Where; name: string }> = (await $.state.get(HELPERS)).value ?? {}
  return Object.values(helpers).map(h => draftKey(h.where, h.name))
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await $.command.register({ name: 'catches', description: 'List the catches to file, drop or watch', argumentHint: '[file|drop|watch <n> [note]]' })
    // A card left on ⏳ with no live helper (an earlier chat's, or a lost one) is undecided again.
    const { t, notes } = await load($)
    await save($, reopen(t, await busy($)), notes)
    return r
  })

  // Every reply row of the main chat, once, as it is stored: its 🪤 lines go into the tray. Read before
  // `next`, which stores the row unchanged (a row the engine appends is never refused).
  on('session.append', async ($, e, next) => {
    if (e.agentId !== undefined || e.door !== 'response' || e.message.role !== 'assistant') return next(e)
    const text = e.message.content.flatMap((b: any) => (b.type === 'text' ? [b.text] : [])).join('\n')
    if (text.includes('🪤') || text.includes('🔔')) {
      const { t, notes } = await load($)
      const done = applyText(t, text, await $.session.id(), (await $.state.get(COUNTED)).value ?? [])
      await $.state.set(COUNTED, done.counted)
      await save($, done.tray, notes)
    }
    return next(e)
  })

  // A helper's answer (its turn.complete) settles its row: ✓ #n, or undecided again with the ⚠. Another
  // chat may have watched or dropped something: the band redraws from the store after each main turn.
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      const { t, notes } = await load($)
      await $.state.set(SHARED, { watched: t.watched, quiet: t.quiet, notes })
      return r
    }
    const helpers: Record<string, { where: Where; name: string; at?: number }> = (await $.state.get(HELPERS)).value ?? {}
    const h = helpers[e.agentId]
    if (!h) return r
    // The RESULT line alone can be wrong (seen live, #438): ✓ only once GitHub bears it out.
    let result = helperResult((e as any).answer)
    if (result.kind === 'filed') {
      const proof = await $.process.run(['/home/joy/.local/bin/gh-app', ...proofCommand(result)]).catch(() => undefined)
      if (!proof || proof.exitCode !== 0 || !checks(result, proof.stdout, h.at ?? 0))
        result = { kind: 'warn', reason: `the helper said #${result.issue}, but GitHub doesn't bear it out` }
      // A new issue's labels, checked on GitHub too (#481): what's missing shows
      // as ⚠ beside ✓ #n, with the helper's reason. A comment has no steps.
      else if (!result.comment) {
        result = { ...result, warn: stepsWarning(helperSteps((e as any).answer), labelsOf(proof.stdout)) }
      }
    }
    const { [e.agentId]: _, ...rest } = helpers
    await $.state.set(HELPERS, rest)
    await $.state.set(FINISHED, [...((await $.state.get(FINISHED)).value ?? []), e.agentId].slice(-20))
    const { t, notes } = await load($)
    await save($, settle(t, h.where, h.name, result), notes)
    return r
  })

  // /clear ends the chat and goes on in the same pane with no session.start (#435): leave the undecided
  // catches in $.store for the cleared chat, and let its first prompt hand over the Drop notes again.
  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear') {
      const here: Catch[] = (await $.state.get(HERE)).value ?? []
      const left = leftOnClear(here, (await $.state.get(SEEN)).value ?? [], await $.clock.now())
      if (left.here.length) await $.store.set(`cleared:${await $.session.cwd()}`, left)
      await $.state.set(TOLD, false)
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    // A helper's finished notice would start a turn in the chat: it is kept out (the band shows the result).
    // It comes as a task notice (`<task-id>`) or a subagent hand-back that opens with "Another Claude session
    // sent a message:" and `<agent-message from="<id>">` (seen live twice, #438). Only one whose own id is exactly one of this mod's helpers; any other passes, so
    // no other task's notice is ever hidden from Claude (security review, #444). Never the job seeker's own.
    const typed = e.origin?.kind === 'composer' || e.origin?.kind === 'bridge'
    if (!typed) {
      const sender =
        e.text.match(/^(?:Another Claude session sent a message:\s*)?<agent-message from="([^"]+)">/)?.[1] ??
        (e.origin?.kind === 'task-notification' ? e.text.match(/<task-id>([^<]+)<\/task-id>/)?.[1]?.trim() : undefined)
      if (sender) {
        const ids: string[] = [...Object.keys((await $.state.get(HELPERS)).value ?? {}), ...((await $.state.get(FINISHED)).value ?? [])]
        if (ids.includes(sender)) return { drop: 'Catch tray: the filing helper finished; the band shows the result.' }
      }
      if (e.origin?.kind === 'task-notification') return next(e)
    }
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
        return { drop: `Catch tray: ${cmd.act} ${cmd.n} (${row.name}) ${cmd.act === 'file' ? 'filing in the background' : 'done'}.\n${phoneList(after.t, after.notes)}` }
      }
    }
    const start = !(await $.state.get(TOLD)).value
    if (start) {
      await $.state.set(TOLD, true)
      const left = `cleared:${await $.session.cwd()}`
      const c = (await $.store.get(left)) as Cleared | undefined
      if (c) {
        const back = carried((await $.state.get(HERE)).value ?? [], (await $.state.get(SEEN)).value ?? [], c, await $.clock.now())
        await $.state.set(HERE, back.here)
        await $.state.set(SEEN, back.seen)
        await $.store.delete(left)
      }
    }
    const { t, notes } = await load($)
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
    await $.state.set(ARMED, true)
    return { text: `${cmd ? `Catch tray: ${cmd.act} ${cmd.n} ${cmd.act === 'file' ? 'filing in the background' : 'done'}.\n` : ''}${phoneList(t, notes)}` }
  })

  // The tray (#413, the job seeker's pick from six layouts, 2026-10-19), in the band (#429): Inbox rows
  // under Tabs, drawn above whatever another mod draws beneath (the Parking band), whichever runs first. The top
  // line is the tabs (New · Watching · Filed · 🔇 Muted, the last two only when they hold something); under
  // it one catch per line (a coloured dot, the name, its count, then 📝 👀 ✕ ✎), its 💡 tip dim beneath.
  // The note box opens under its row on ✎; a kept note shows in italics there. At most SHOWN catches,
  // then `+n more`, which shows the rest until the tab changes.
  // The band keeps one short segment, on one line with the other mods' (#1318, reversing #429's tray in
  // the band): the New count, amber while any wait, the Watching count, ⏳ while a helper files. A press
  // opens the tray pane; no turn, nothing typed (#438).
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const drawn = await next(e)
    if (e.props.hasSurvey) return drawn
    // The engine's own band is empty without a survey: only another mod's tree is kept.
    const below = drawn && (drawn as any).type !== 'engine' ? drawn : null
    const { Box, Text, Button } = $.ui.resolve(e) as any
    const here: Catch[] = (await $.state.get(HERE)).value ?? []
    const shared = (await $.state.get(SHARED)).value ?? { watched: [] }
    const fresh = here.filter(c => c.status === 'open').length
    const filing = here.some(c => c.status === 'filing') || shared.watched.some((w: Watched) => w.status === 'filing')
    const label = `🪤 New ${fresh}${shared.watched.length ? ` · 👀 ${shared.watched.length}` : ''}${filing ? ' ⏳' : ''}`
    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={3} width={e.props.bodyColumns}>
        <Box flexDirection="row">
          {fresh ? <Text color={AMBER}>{'● '}</Text> : null}
          <Button key="tray" plain dimColor={!fresh} label={label} onPress={() => void $.ui.open(TRAY_PANE)} />
        </Box>
        {below}
      </Box>
    )
  })

  // The tray pane (#1318): what the band drew before. Claude Code docks it beside the chat in fullscreen
  // from 110 columns, else above the prompt (#429 moved it out of a pane for that move; the band's
  // 🪤 segment now stays put while the pane moves).
  on('ui.render', { component: 'Pane', requestId: TRAY_PANE.id }, async ($, e) => {
    const { Box, Text, Button, Link, Input } = $.ui.resolve(e) as any
    const here: Catch[] = (await $.state.get(HERE)).value ?? []
    const seen: string[] = (await $.state.get(SEEN)).value ?? []
    const drafts: Record<string, string> = (await $.state.get(DRAFTS)).value ?? {}
    const editing: string | null = (await $.state.get(EDITING)).value ?? null
    const shared = (await $.state.get(SHARED)).value ?? { watched: [], quiet: [], notes: [] }
    // The tray is framed like the Parking box (round, dim), so it reads apart from the chat above it
    // and the band below it; W is the band's width, IW the room inside the frame.
    const W = Math.max(20, e.props.bodyColumns ?? 60)
    const IW = Math.max(10, W - 4)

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
    const more: boolean = (await $.state.get(MORE)).value ?? false
    const cap = <T,>(rows: T[], draw: (x: T) => any) => {
      const shown = more ? rows : rows.slice(0, SHOWN)
      const rest = rows.length - shown.length
      return [
        ...shown.map(draw),
        ...(rest ? [<Button key="more" plain dimColor label={`+${rest} more`} onPress={() => void $.state.set(MORE, true)} />] : []),
      ]
    }

    const setDraft = (k: string) => (value: string) =>
      void $.state.get(DRAFTS).then((d: any) => $.state.set(DRAFTS, { ...(d.value ?? {}), [k]: value }))
    const press = (what: 'file' | 'drop' | 'watch', where: Where, name: string) => () =>
      void $.state.set(EDITING, null).then(() => act($, what, where, name))
    const unmute = (name: string) => () =>
      void load($).then(({ t, notes }) =>
        save($, { ...t, quiet: t.quiet.filter(q => key(q) !== key(name)) }, notes.filter(x => key(x.name) !== key(name))),
      )

    // One catch: the line with its dot, name, count and icons; the tip (and where from) dim under it.
    const row = (where: Where, c: { name: string; text?: string; tip?: string; status: string; warn?: string }, dot: string, badge: string, buttons: ('file' | 'watch' | 'drop')[], badgeColor?: string) => {
      const k = draftKey(where, c.name)
      const note = drafts[k] ?? ''
      const filing = c.status === 'filing'
      const tip = [c.text ?? '', c.tip ? `💡 ${c.tip}` : ''].filter(Boolean).join(' · ')
      return (
        <Box key={`${where}:${key(c.name)}`} flexDirection="column" width={IW}>
          <Box flexDirection="row" justifyContent="space-between" width={IW}>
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
          {c.warn ? <Text color={AMBER} wrap="wrap">{`  ⚠ ${c.warn}`}</Text> : null}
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
          ? cap(watched, w => {
              const again = seen.some(s => key(s) === key(w.name))
              const badge = `×${w.count} · ${chatsText(w.chats.length)}${nudged(w) ? ' ⚠ file it?' : ''}${again ? ' ↺' : ''}`
              return row('across', w, nudged(w) ? AMBER : BLUE, badge, ['file', 'drop'], nudged(w) ? AMBER : undefined)
            })
          : [<Text key="none" dimColor>{'Nothing watched. 👀 on a new catch keeps it across chats.'}</Text>]
      if (tab === 'filed')
        return cap(filed, c => (
          <Box key={`f:${key(c.name)}`} flexDirection="column" width={IW}>
            <Box flexDirection="row">
              <Link href={`${REPO}${c.issue}`}>
                <Text color={GREEN}>{`${c.security ? '🔒' : '✓'} #${c.issue} `}</Text>
              </Link>
              <Text dimColor wrap="truncate">{c.name}</Text>
            </Box>
            {c.warn ? <Text color={AMBER} wrap="wrap">{`  ⚠ ${c.warn}`}</Text> : null}
          </Box>
        ))
      if (tab === 'muted')
        return [
          <Text key="why" dimColor>{'Claude skips these. ✕ lets one be caught again.'}</Text>,
          ...cap(muted, m => (
            <Box key={`m:${key(m.name)}`} flexDirection="row" gap={1}>
              <Button key={`rm:${key(m.name)}`} plain label="✕" onPress={unmute(m.name)} />
              <Box flexShrink={1}>
                <Text dimColor wrap="wrap">{m.note ? `${m.name}: ${m.note}` : m.name}</Text>
              </Box>
            </Box>
          )),
        ]
      return open.length
        ? cap(open, c => row('here', c, AMBER, times(c.count).trim(), ['file', 'watch', 'drop']))
        : [<Text key="none" color={GREEN}>{'Nothing new caught.'}</Text>]
    }

    return (
      <Box flexDirection="column" width={W}>
        <Box flexDirection="column" width={W} borderStyle="round" borderDimColor paddingX={1}>
          <Box flexDirection="row" flexWrap="wrap">
            <Text>{'🪤 '}</Text>
            {tabs.map((t, i) => (
              <Box key={`tb:${t.id}`} flexDirection="row">
                {i ? <Text dimColor>{' │ '}</Text> : null}
                {t.id === tab ? <Text color={t.color}>{'● '}</Text> : null}
                <Button key={`tab:${t.id}`} plain dimColor={t.id !== tab} label={`${t.label} ${t.n}`} onPress={() => void $.state.set(TAB, t.id).then(() => $.state.set(MORE, false))} />
              </Box>
            ))}
          </Box>
          <Text dimColor wrap="truncate">{'─'.repeat(IW)}</Text>
          {body()}
        </Box>
      </Box>
    )
  })
}
