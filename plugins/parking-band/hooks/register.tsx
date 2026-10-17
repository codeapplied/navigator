// Parking box band (navigator #397, #401): the chat's trail of detours, drawn above the prompt inside
// Claude's own screen, so tmux zoom, splits and windows never hide it. Built only from the 📍 lines in
// this chat's replies ($.session.messages): no file, nothing from GitHub or other chats. The full box shows
// from the chat's start, `no detours` until the first (#410); all done and back on A, one calm line.
// It also (1) tells Claude the 📍 line forms in every chat, (2) hands Claude the paused-at point when a
// detour is done, (3) lets a click on a row fill "back to <row>" into the prompt, and (4) keeps the
// trail across a compaction. Its top line shows Claude's 5h and 7d usage with the time left until each
// resets (#406), and the browser bridge (VM ✓/✗).
// After a change here merges, run scripts/vm/band-update.sh (#411): Claude Code loads the band from the
// main folder, which nothing else brings up to date.
import type { Register } from 'claude-code'

import { KEPT, build, calm, edges, heading, pinLines, ref, returnNote, rows, trailTexts, wayBack, type Node, type Trail } from './trail'
import { AMBER, GREEN, RED, level, percent, timeLeft, type Limit } from './usage'

const REPO = 'https://github.com/codeapplied/navigator/issues/'

const RULE = `# Parking box
A band above the prompt shows this chat's trail of detours, built only from 📍 lines in your replies. When the trail changes, end that reply's final message with one 📍 line per change, each at the start of a line:
- \`📍 A: <purpose>\`: once, in the chat's first reply (the chat's issue, else its first ask)
- \`📍 detour <kind> <name> · from <ref> · paused at: <where you stopped>\`: the chat turns aside. Kind: 🐛 filed as an issue, 🔧 quick fix here, ❓ a question, ↗ handed to its own pane (done here once handed off)
- \`📍 done <ref>\`: a detour's task is done (filing counts); the chat steps back to where it came from
- \`📍 back to <ref>\`: the chat goes back or switches
<name> may start with #<n>; <ref> is A, #<n> or the name. A detour is anything that pulls the chat off what it was doing. A reply where the trail did not change has no 📍 line.`

let lines: string[] = []
let returned: { to: string; paused: string } | null = null // set when a detour was just done
let handedOff = false
let usage: { five?: Limit; seven?: Limit; vm?: boolean } = {}

// The 5h and 7d usage from Claude, and whether the browser bridge (port 9222) answers: the band's top line.
async function refreshUsage($: any) {
  const u = await $.session.usage()
  const of = (kind: string): Limit | undefined => u.rateLimits.find((r: any) => r.kind === kind)
  let vm = false
  try {
    vm = (await $.http.fetch("http://127.0.0.1:9222/json/version")).ok
  } catch {}
  usage = { five: of("five_hour"), seven: of("seven_day"), vm }
}

const chain = (n?: Node) => {
  const out: Node[] = []
  for (let c = n; c; c = c.parent) out.push(c)
  return out
}

// Re-reads this chat's replies (and a trail kept across compaction); redraws when the 📍 lines changed.
async function refresh($: any) {
  const msgs = await $.session.messages()
  const fresh = pinLines(trailTexts(msgs))
  if (fresh.join('\n') === lines.join('\n')) return
  const before: Trail = build(lines)
  const after: Trail = build(fresh)
  // Stepped back to a line it had left: Claude gets that line's paused-at with the next prompt.
  const was = before.current ? chain(before.current).map(n => n.name) : []
  const now = after.current
  if (now && was.length > 1 && was.slice(1).includes(now.name) && now.paused) {
    returned = { to: now === after.root ? `A ${ref(now)}` : ref(now), paused: now.paused }
    handedOff = false
  }
  lines = fresh
  $.ui.invalidate('ui.render')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const r = await next(e)
    await refreshUsage($)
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
      await refreshUsage($)
      await refresh($)
      $.ui.invalidate('ui.render')
    }
    return r
  })

  // (1) The line forms, in Claude's instructions in every chat.
  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    return { sections: [...r.sections, { id: 'parking-band:rule', text: RULE, scope: 'session' as const }] }
  })

  // (2) Back from a detour: Claude is told where the chat paused, with the next prompt.
  on('prompt.submit', async ($, e, next) => {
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

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const t = build(lines)
    const quiet = calm(t)
    const now = await $.clock.now()

    const { Box, Text, Link, Button } = $.ui.resolve(e)
    const W = e.props.bodyColumns
    const fill = '─'.repeat(W)
    const head = heading(t)
    // One limit: `5h 66% · 2h 10m left`, the time left only when Claude gives a reset time.
    const limit = (label: string, l?: Limit) => {
      const left = timeLeft(l?.resetsAt, now)
      return [
        <Text key={`${label}l`} dimColor>{`${label} `}</Text>,
        <Text key={`${label}p`} color={level(l?.percentUsed)}>{percent(l?.percentUsed)}</Text>,
        left ? <Text key={`${label}t`} dimColor>{` · ${left}`}</Text> : null,
      ]
    }
    const back = wayBack(t)
    // (3) A click on an open row that isn't the current one fills "back to <row>" into the prompt.
    const switchTo = (n: Node) => () => {
      void $.prompt.fill({ text: `back to ${n === t.root ? 'A' : ref(n)}` })
    }

    return (
      <Box flexDirection="column" width={W}>
        <Box flexDirection="row">
          <Text>{"  "}</Text>
          {limit("5h", usage.five)}
          <Text dimColor>{" │ "}</Text>
          {limit("7d", usage.seven)}
          <Text dimColor>{" │ "}</Text>
          <Text color={usage.vm ? GREEN : RED}>{usage.vm ? "VM ✓" : "VM ✗"}</Text>
        </Box>
        <Box flexDirection="row">
          <Text>╭─ 📋 Parking lot · </Text>
          <Text color={quiet ? GREEN : undefined} dimColor={head === 'no detours'}>{head}</Text>
          <Text> </Text>
          <Box flexGrow={1}>
            <Text wrap="truncate">{fill}</Text>
          </Box>
          <Text>╮</Text>
        </Box>
        {rows(t).map((r, i) => {
          if (r.kind === 'paused') {
            const pad = r.depth === 0 ? '   ' : '  '.repeat(r.depth) + '  '
            return (
              <Box key={`p${i}`} flexDirection="row">
                <Text>│ </Text>
                <Box flexGrow={1}>
                  <Text dimColor wrap="truncate">{`${pad}⏸ paused at: ${r.text}`}</Text>
                </Box>
                <Text> │</Text>
              </Box>
            )
          }
          if (r.kind === 'fold') {
            return (
              <Box key={`f${i}`} flexDirection="row">
                <Text>│ </Text>
                <Box flexGrow={1}>
                  <Text dimColor strikethrough wrap="truncate">{`└ ${r.text}`}</Text>
                </Box>
                <Text> │</Text>
              </Box>
            )
          }
          const n = r.node
          const lead = r.depth === 0 ? 'A  ' : '  '.repeat(r.depth - 1) + '└ ' + (n.kind ? `${n.kind} ` : '')
          const style = { strikethrough: r.done, dimColor: r.done || (quiet && r.depth === 0) }
          const canSwitch = !r.here && !r.done && !quiet
          const edge = edges(r.here)
          return (
            <Box key={`n${i}`} flexDirection="row">
              <Text color={r.here ? AMBER : undefined}>{edge.left}</Text>
              <Box flexGrow={1} flexDirection="row">
                <Text {...style}>{lead}</Text>
                {n.num ? (
                  <Link href={`${REPO}${n.num}`}>
                    <Text {...style}>{`#${n.num}`}</Text>
                  </Link>
                ) : null}
                {n.num ? <Text> </Text> : null}
                {canSwitch ? (
                  <Button key={`go${i}`} plain label={n.name} onPress={switchTo(n)} />
                ) : (
                  <Text {...style} wrap="truncate">{n.name}</Text>
                )}
              </Box>
              <Text>{edge.right}</Text>
            </Box>
          )
        })}
        {returned ? (
          <Box flexDirection="row">
            <Text>│ </Text>
            <Box flexGrow={1}>
              <Text color={GREEN} wrap="truncate">{`↩ back on ${returned.to}: ${returned.paused}`}</Text>
            </Box>
            <Text> │</Text>
          </Box>
        ) : null}
        <Box flexDirection="row">
          <Text>╰</Text>
          {back.length ? <Text color={GREEN}>{`─ ↩ when done: ${back.join(' → ')} `}</Text> : null}
          <Box flexGrow={1}>
            <Text wrap="truncate">{fill}</Text>
          </Box>
          <Text>╯</Text>
        </Box>
      </Box>
    )
  })
}
