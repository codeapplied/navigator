// Band rule (#438, plugins/README.md): a band button never starts a turn in the chat and never touches
// the prompt box; it changes the band itself, or hands the work to a background helper and shows the
// result in the band.
//
// Parking box (navigator #397, #401): the chat's trail of detours, inside Claude's own screen, so tmux
// zoom, splits and windows never hide it: one 📍 segment in the band, the whole box in its pane (#1318). Built only from the 📍 lines in
// this chat's replies ($.session.messages): no file, nothing from GitHub or other chats. The full box shows
// from the chat's start, `no detours` until the first (#410); all done and back on A, one calm line.
// The 📍 line forms reach Claude from ~/.claude/rules/parking-band.md, not from a prompt.compose hook:
// Claude Code's built-in security plugin bypasses that hook (#407). An issue filed in a reply with no
// 📍 line shows an amber row until a 📍 line names it (#407).
// It also (2) hands Claude the paused-at point when a detour is done, (3) lets a click on a row switch to it in
// the band, Claude told with the next prompt (#438; it filled "back to <row>" into the prompt before), and (4) keeps the trail across a compaction.
// The usage line (5h, 7d, VM) that sat above the box moved to the status line (#445, #576). The box's lines
// are laid out in frame.ts, each to the band's exact width (#414).
// After a change here merges, run scripts/vm/band-update.sh (#411): Claude Code loads the band from the
// main folder, which nothing else brings up to date.
import type { Register } from 'claude-code'

import { box, type Seg } from './frame'
import { KEPT, build, pinLines, ref, returnNote, switchNote, trailTexts, unpinnedFilings, type Node, type Trail } from './trail'

// The trail's pane (#1318): opened from the band's 📍 segment, Esc closes it.
const TRAIL_PANE = { id: 'trail', title: '📍 Trail', columns: 64, closeOnEscape: true } as const

let lines: string[] = []
let filed: number[] = [] // issues filed in a reply with no 📍 line (#407)
let returned: { to: string; paused: string } | null = null // set when a detour was just done
let handedOff = false
let picked: string | null = null // the row the job seeker clicked, until Claude's 📍 line lands there (#438)
let pickTold = false

const chain = (n?: Node) => {
  const out: Node[] = []
  for (let c = n; c; c = c.parent) out.push(c)
  return out
}

// Re-reads this chat's replies (and a trail kept across compaction); redraws when the 📍 lines changed.
async function refresh($: any) {
  const msgs = await $.session.messages()
  const unpinned = unpinnedFilings(msgs)
  if (unpinned.join() !== filed.join()) {
    filed = unpinned
    $.ui.invalidate('ui.render')
  }
  const fresh = pinLines(trailTexts(msgs))
  if (fresh.join('\n') === lines.join('\n')) return
  const before: Trail = build(lines)
  const after: Trail = build(fresh)
  // Stepped back to a line it had left: Claude gets that line's paused-at with the next prompt.
  const was = before.current ? chain(before.current).map(n => n.name) : []
  const now = after.current
  // Landed on the clicked row: the click's note already carried its paused-at.
  const landed = !!picked && now?.name === picked
  if (landed) {
    picked = null
    pickTold = false
  }
  if (now && !landed && was.length > 1 && was.slice(1).includes(now.name) && now.paused) {
    returned = { to: now === after.root ? `A ${ref(now)}` : ref(now), paused: now.paused }
    handedOff = false
  }
  lines = fresh
  $.ui.invalidate('ui.render')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await refresh($)
    return r
  })

  on('turn.complete', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined) {
      if (handedOff) {
        returned = null // Claude has had it for one turn
        handedOff = false
        $.ui.invalidate('ui.render')
      }
      await refresh($)
      // Told of a click, Claude wrote no 📍 line landing there: the band goes back to the trail.
      if (pickTold) {
        picked = null
        pickTold = false
      }
      $.ui.invalidate('ui.render')
    }
    return r
  })

  // (3) A clicked row: Claude is told with the job seeker's next prompt, its paused-at alongside.
  // (2) Back from a detour: Claude is told where the chat paused, with the next prompt.
  on('prompt.submit', async ($, e, next) => {
    const own = e.origin?.kind === 'composer' || e.origin?.kind === 'bridge'
    if (picked && !pickTold && own) {
      const t = build(lines)
      const n = t.nodes.find(x => x.name === picked)
      if (n) {
        pickTold = true
        return next({ ...e, context: [...(e.context ?? []), switchNote(n === t.root ? 'A' : ref(n), n.paused)] })
      }
      picked = null
    }
    if (!returned || handedOff) return next(e)
    handedOff = true
    const note = returnNote(returned.to, returned.paused)
    return next({ ...e, context: [...(e.context ?? []), note] })
  })

  // (4) Compaction drops old replies: keep the trail as one row Claude and the band can read.
  on('session.compact', async ($, e, next) => {
    const r = await next(e)
    if (e.agentId === undefined && lines.length) {
      await $.session.append({ message: { type: 'user', content: [{ type: 'text', text: `${KEPT}\n${lines.join('\n')}` }] } })
      await refresh($)
    }
    return r
  })

  // The band keeps one short segment, on one line with the other mods' (#1318, reversing #397/#401's
  // whole box in the band): where the chat is now, and ⚠ while an issue was filed with no 📍 line. A press
  // opens the trail pane; it starts no turn and types nothing (#438).
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const drawn = await next(e)
    if (e.props.hasSurvey) return drawn
    const below = drawn && (drawn as any).type !== 'engine' ? drawn : null
    const { Box, Button } = $.ui.resolve(e)
    const t = build(lines)
    const at = t.current ? (t.current === t.root ? 'A' : ref(t.current)) : 'no detours'
    const flag = filed.length ? ` ⚠ filed #${filed.join(', #')}` : returned ? ' ↩' : picked ? ' · switching' : ''
    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={3} width={e.props.bodyColumns}>
        <Button key="trail" plain label={`📍 ${at}${flag}`} onPress={() => void $.ui.open(TRAIL_PANE)} />
        {below}
      </Box>
    )
  })

  // The trail pane (#1318): the whole box the band drew before, at the pane's width. Claude Code docks it
  // beside the chat in fullscreen from 110 columns, else above the prompt.
  on('ui.render', { component: 'Pane', requestId: TRAIL_PANE.id }, async ($, e) => {
    const t = build(lines)
    const { Box, Text, Link, Button } = $.ui.resolve(e)
    const W = Math.max(20, e.props.bodyColumns ?? 60)
    // (3) A click on an open row that isn't the current one marks it in the pane; nothing is typed. A
    // second click on it takes the mark back.
    const switchTo = (n: Node) => () => {
      picked = picked === n.name ? null : n.name
      pickTold = false
      $.ui.invalidate('ui.render')
    }
    // Each box line comes built to exactly W cells (frame.ts, #414): painted as is, nothing cut here.
    const paint = (s: Seg, k: string) => {
      if (s.press) return <Button key={k} plain label={s.text} onPress={switchTo(s.press)} />
      const text = <Text key={k} color={s.color} dimColor={s.dim} strikethrough={s.strike}>{s.text}</Text>
      return s.href ? <Link key={k} href={s.href}>{text}</Link> : text
    }

    return (
      <Box flexDirection="column" width={W}>
        {box(t, W, { filed, returned, picked }).map((segs, i) => (
          <Box key={`b${i}`} flexDirection="row">
            {segs.map((s, j) => paint(s, `${i}.${j}`))}
          </Box>
        ))}
      </Box>
    )
  })
}
