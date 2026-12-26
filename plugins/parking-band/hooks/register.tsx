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

// The trail's pane (#1318): opened from the band's 📍 piece, Esc closes it.
const TRAIL_PANE = { id: 'trail', title: '📍 Trail', columns: 64, closeOnEscape: true } as const
// The other two mods' panes, opened from their pieces of the one band line (#1319). Their ids and titles
// must match catch-tray's TRAY_PANE and whats-waiting's WAITING_PANE.
const TRAY_PANE = { id: 'catches', title: '🪤 Catches', columns: 64, closeOnEscape: true } as const
const WAIT_PANE = { id: 'waiting', title: "📋 What's waiting", columns: 64, closeOnEscape: true } as const
// The values the band reads from them (each owner's types/index.d.ts says what they hold).
const TRAY_HERE = { plugin: 'catch-tray', key: 'here' } as const
const TRAY_SHARED = { plugin: 'catch-tray', key: 'shared' } as const
const WAIT_HELPER = { plugin: 'whats-waiting', key: 'helper' } as const
const WAIT_WARN = { plugin: 'whats-waiting', key: 'warn' } as const
const WAIT_SUMMARY = { plugin: 'whats-waiting', key: 'summary' } as const
// Backgrounds: the band black (the job seeker's ask, 2026-12-25); every pane dark green (#1319, look 3).
const BAND_BG = '#000000' // black, the job seeker's ask (2026-12-25), replacing look 3's forest green
const PANE_BG = '#16261d'
// Text on the black band, the job seeker's pick from six looks (2026-12-26, look 3): one colour per piece,
// none dim, since dim and the theme's own text colour didn't read on black.
const INK = { trail: '#5fd7ff', tray: '#ffd75f', wait: '#87d787' } as const
// 📋 turns orange once the last report is older than a day: time to press Check (2026-12-26).
const STALE = '#ffaf5f'
const STALE_MS = 24 * 3600_000
// A Check helper not back by then is lost; equal to whats-waiting's LOST_MS (scripts/vm/band-mods-match.test.ts).
const HELPER_LOST_MS = 10 * 60_000

// "5 min ago", as whats-waiting's report.ts says it.
const age = (ms: number, now: number) => {
  const m = Math.max(0, Math.floor((now - ms) / 60_000))
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : `${Math.floor(m / 1440)} d ago`
}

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

  // The one band line (#1319): Claude Code gives each mod its own band row, so this mod draws all three
  // pieces and the catch tray and what's waiting draw none. 📍 where the chat is now (⚠ while an issue
  // was filed with no 📍 line); 🪤 the tray's New and Watching counts, read from catch-tray's values;
  // 📋 the last report's total and age, read from whats-waiting's. Any mod may read another's values, and
  // a read while drawing redraws when they change. A press opens that mod's pane (its id): no turn,
  // nothing typed (#438). On a black background (the job seeker's ask, 2026-12-25).
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const drawn = await next(e)
    if (e.props.hasSurvey) return drawn
    const { Box, Text, Button } = $.ui.resolve(e)
    const t = build(lines)
    const at = t.current ? (t.current === t.root ? 'A' : ref(t.current)) : 'no detours'
    const flag = filed.length ? ` ⚠ filed #${filed.join(', #')}` : returned ? ' ↩' : picked ? ' · switching' : ''
    const here: { status: string }[] = (await ($.state as any).get(TRAY_HERE)).value ?? []
    const watched: { status: string }[] = ((await ($.state as any).get(TRAY_SHARED)).value ?? { watched: [] }).watched ?? []
    const fresh = here.filter(c => c.status !== 'filed').length
    const filing = [...here, ...watched].some(c => c.status === 'filing')
    const tray = `🪤 New ${fresh}${watched.length ? ` · 👀 ${watched.length}` : ''}${filing ? ' ⏳' : ''}`
    const now = await $.clock.now()
    const held: { at: number } | null = (await ($.state as any).get(WAIT_HELPER)).value ?? null
    const warn: string | null = (await ($.state as any).get(WAIT_WARN)).value ?? null
    const sum: { total: number; at: number } | null = (await ($.state as any).get(WAIT_SUMMARY)).value ?? null
    const checking = !!held && now - held.at < HELPER_LOST_MS
    const waiting =
      checking
        ? '📋 ⏳ checking…'
        : `📋 ${sum ? `${sum.total} waiting · ${age(sum.at, now)}` : 'not checked'}${warn ? ' ⚠' : ''}`
    return (
      <Box flexDirection="row" flexWrap="wrap" columnGap={4} backgroundColor={BAND_BG} paddingX={1} width={e.props.bodyColumns}>
        <Button key="trail" plain label={`📍 ${at}${flag}`} onPress={() => void $.ui.open(TRAIL_PANE)}>
          <Text color={INK.trail}>{`📍 ${at}${flag}`}</Text>
        </Button>
        <Box flexDirection="row">
          {fresh ? <Text color={INK.tray}>{'● '}</Text> : null}
          <Button key="tray" plain label={tray} onPress={() => void $.ui.open(TRAY_PANE)}>
            <Text color={INK.tray}>{tray}</Text>
          </Button>
        </Box>
        <Button key="waiting" plain label={waiting} onPress={() => void $.ui.open(WAIT_PANE)}>
          <Text color={!checking && sum && now - sum.at > STALE_MS ? STALE : INK.wait}>{waiting}</Text>
        </Button>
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
      <Box flexDirection="column" width={W} backgroundColor={PANE_BG}>
        {box(t, W, { filed, returned, picked }).map((segs, i) => (
          <Box key={`b${i}`} flexDirection="row">
            {segs.map((s, j) => paint(s, `${i}.${j}`))}
          </Box>
        ))}
      </Box>
    )
  })
}
