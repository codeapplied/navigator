// Band rule (#438, plugins/README.md): a band button never starts a turn in the chat and never touches
// the prompt box; it changes the band itself, or hands the work to a background helper and shows the
// result in the band.
//
// What's waiting (navigator #553): a 📋 segment in the band opens its pane (#1318), which holds the Check button. A press hands the run to the `whats-waiting`
// agent (Haiku) as a background helper; its report fills the band as one counts line, and a click on the
// line opens the full report. On demand only: no timer. Report only: nothing is fixed or removed.
// - The counts are counted from the report's lines here (report.ts), never taken from the helper's word.
// - The last report is kept in $.store with its time, so a new chat shows it with its age.
// - The helper's finished notice is kept out of the chat, by its exact agent id (the catch tray's rule,
//   security review #444).
// - Drawn above whatever another mod draws beneath (the catch tray, the Parking band).
// After a change here merges, run scripts/vm/band-update.sh (#411).
import type { Register } from 'claude-code'

import { LOST_MS, PROMPT, age, countsLine, ist, parseReport, settle, waitingTotal, type Report } from './report'

const AMBER = '#e6c83c'
const GREEN = '#50c878'
const BLUE = '#5fa8e6'

const HELPER = { plugin: 'whats-waiting', key: 'helper' } as const
const FINISHED = { plugin: 'whats-waiting', key: 'finished' } as const
const OPEN = { plugin: 'whats-waiting', key: 'open' } as const
const WARN = { plugin: 'whats-waiting', key: 'warn' } as const

// The pane (#1318): opened from the band's 📋 segment, Esc closes it.
const WAITING_PANE = { id: 'waiting', title: "📋 What's waiting", columns: 64, closeOnEscape: true } as const

// What the band segment and the pane both draw from.
async function view($: any) {
  const now = await $.clock.now()
  const held = (await $.state.get(HELPER)).value ?? null
  const helper = held && now - held.at < LOST_MS ? held : null
  const open: boolean = (await $.state.get(OPEN)).value ?? false
  const warn: string | null = (await $.state.get(WARN)).value ?? null
  const report = ((await $.store.get('report')) as Report | undefined) ?? undefined
  return { now, helper, open, warn, report, sections: parseReport(report?.text) }
}

// The press: one helper at a time; no turn in the chat.
async function check($: any) {
  const at = await $.clock.now()
  const live = (await $.state.get(HELPER)).value
  if (live && at - live.at < LOST_MS) return
  await $.state.set(WARN, null)
  const spawned = await $.agent.spawn({ prompt: PROMPT, description: "what's waiting report", subagentType: 'whats-waiting', model: 'haiku' })
  if (spawned.deny || !spawned.agentId) {
    await $.state.set(WARN, spawned.deny ? `helper refused: ${spawned.deny}`.slice(0, 120) : "the helper didn't start")
    return
  }
  await $.state.set(HELPER, { id: spawned.agentId, at })
}

export const register: Register = on => {
  // A helper left on a chat that ended is gone: Check can be pressed again.
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await $.state.set(HELPER, null)
    return r
  })

  // The helper's answer (its turn.complete) becomes the stored report, or a ⚠.
  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) return r
    const helper: { id: string; at: number } | null = (await $.state.get(HELPER)).value ?? null
    if (!helper || helper.id !== e.agentId) return r
    const done = settle((e as any).answer, await $.clock.now())
    if ('report' in done) await $.store.set('report', done.report)
    await $.state.set(WARN, 'warn' in done ? done.warn : null)
    await $.state.set(HELPER, null)
    await $.state.set(FINISHED, [...((await $.state.get(FINISHED)).value ?? []), e.agentId].slice(-20))
    return r
  })

  // The helper's finished notice would start a turn in the chat: kept out. Only one whose own id is
  // exactly this mod's helper's; any other passes, so no other task's notice is hidden from Claude (#444).
  on('prompt.submit', async ($, e, next) => {
    const typed = e.origin?.kind === 'composer' || e.origin?.kind === 'bridge'
    if (typed) return next(e)
    const sender =
      e.text.match(/^(?:Another Claude session sent a message:\s*)?<agent-message from="([^"]+)">/)?.[1] ??
      (e.origin?.kind === 'task-notification' ? e.text.match(/<task-id>([^<]+)<\/task-id>/)?.[1]?.trim() : undefined)
    if (sender) {
      const live: { id: string } | null = (await $.state.get(HELPER)).value ?? null
      const ids: string[] = [...(live ? [live.id] : []), ...((await $.state.get(FINISHED)).value ?? [])]
      if (ids.includes(sender)) return { drop: "What's waiting: the report helper finished; the band shows the result." }
    }
    return next(e)
  })

  // The band keeps one short segment, on one line with the other mods' (#1318): ⏳ while checking, else
  // how many things wait and how old the report is, ⚠ on a failed run. A press opens the pane; no turn.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const drawn = await next(e)
    if (e.props.hasSurvey) return drawn
    // The engine's own band is empty without a survey: only another mod's tree is kept.
    const below = drawn && (drawn as any).type !== 'engine' ? drawn : null
    const { Box, Button } = $.ui.resolve(e) as any
    const { now, helper, warn, report, sections } = await view($)
    const label = helper
      ? '📋 ⏳ checking…'
      : `📋 ${sections && report ? `${waitingTotal(sections)} waiting · ${age(report.at, now)}` : 'not checked'}${warn ? ' ⚠' : ''}`
    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={3} width={e.props.bodyColumns}>
        <Button key="waiting" plain label={label} onPress={() => void $.ui.open(WAITING_PANE)} />
        {below}
      </Box>
    )
  })

  // The pane (#1318): what the band drew before, Check, the counts line and the full report under it.
  on('ui.render', { component: 'Pane', requestId: WAITING_PANE.id }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e) as any
    const W = Math.max(20, e.props.bodyColumns ?? 60)
    const { now, helper, open, warn, report, sections } = await view($)
    const lines = (report?.text ?? '').split('\n')
    return (
      <Box flexDirection="column" width={W}>
        <Box flexDirection="column" width={W} paddingX={1}>
          <Box flexDirection="row" gap={1}>
            <Text>{'📋'}</Text>
            {helper ? (
              <Text color={BLUE}>{'⏳ checking…'}</Text>
            ) : (
              <Button key="check" plain label="Check" onPress={() => void check($)} />
            )}
            {sections && report ? (
              <Button key="counts" plain label={`${open ? '▾' : '▸'} ${countsLine(sections)}`} onPress={() => void $.state.set(OPEN, !open)} />
            ) : (
              <Text dimColor>{'not checked yet'}</Text>
            )}
          </Box>
          {report ? <Text dimColor wrap="truncate">{`  checked ${ist(report.at)} · ${age(report.at, now)}`}</Text> : null}
          {warn ? <Text color={AMBER} wrap="wrap">{`  ⚠ ${warn}`}</Text> : null}
          {open && sections
            ? lines.map((l, i) => {
                const head = /^[A-Z][A-Za-z-]+$/.test(l.trim())
                return <Text key={`r:${i}`} bold={head} color={head ? GREEN : undefined} dimColor={!head && /nothing waiting/.test(l)} wrap="wrap">{l || ' '}</Text>
              })
            : null}
        </Box>
      </Box>
    )
  })
}
