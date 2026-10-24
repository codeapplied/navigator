// Parking box frame (navigator #414): every line of the box built to exactly the band's width, so the
// top and bottom reach ╮ / ╯ and every right │ stays in line. The kit's own cut (wrap="truncate") always
// ends in …, and a Button is never shortened, so nothing here is left for the kit to squeeze: long text
// is cut with … inside the box first, then the line is filled out to the width.

import { calm, edges, heading, rows, wayBack, type Node, type Trail } from './trail'

// Amber and green of the box's marks.
export const GREEN = '#50c878'
export const AMBER = '#e6c83c'

const REPO = 'https://github.com/codeapplied/navigator/issues/'

// One painted piece of a line; `press` makes it a Button that marks the row to switch to (#438).
export type Seg = { text: string; color?: string; dim?: boolean; strike?: boolean; href?: string; press?: Node }

// Cells a terminal gives each character, as Claude Code counts them: emoji and East Asian wide ones 2,
// marks and controls 0. ⏸ ⚠ ▶ ✓ count 1, written without the emoji selector.
const graphemes = new Intl.Segmenter()
const WIDE = /[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-䶿一-鿿ꀀ-꓏가-힣豈-﫿︰-﹏＀-｠￠-￦\u{20000}-\u{3fffd}]/u
const cells = (g: string) =>
  /^[\p{M}\p{Cc}​-‏]*$/u.test(g) ? 0 : /\p{Emoji_Presentation}|️/u.test(g) || WIDE.test(g) ? 2 : 1
export const width = (s: string) => [...graphemes.segment(s)].reduce((n, x) => n + cells(x.segment), 0)

// The longest start of `s` that fits in `max` cells.
const take = (s: string, max: number) => {
  let out = ''
  let used = 0
  for (const { segment } of graphemes.segment(s)) {
    if (used + cells(segment) > max) break
    out += segment
    used += cells(segment)
  }
  return out
}

// Pieces cut to `room` cells: the first that doesn't fit ends in … in its own style, the rest dropped.
export const fit = (segs: Seg[], room: number): Seg[] => {
  if (room < 1) return []
  if (segs.reduce((n, s) => n + width(s.text), 0) <= room) return segs
  const out: Seg[] = []
  let left = room - 1
  for (const s of segs) {
    const kept = take(s.text, left)
    if (kept.length < s.text.length) {
      out.push({ ...s, text: kept.trimEnd() + '…' })
      break
    }
    out.push(s)
    left -= width(kept)
  }
  return out
}

// left + middle cut to the room between + `fill` out to the width + right.
const line = (left: Seg[], middle: Seg[], fill: string, right: Seg[], W: number): Seg[] => {
  const room = W - width(left.map(s => s.text).join('')) - width(right.map(s => s.text).join(''))
  const mid = fit(middle, room)
  const pad = Math.max(0, room - width(mid.map(s => s.text).join('')))
  return [...left, ...mid, ...(pad ? [{ text: fill.repeat(pad) }] : []), ...right]
}

const inside = (middle: Seg[], W: number) => line([{ text: '│ ' }], middle, ' ', [{ text: ' │' }], W)

// The whole box, top to bottom, for a band W cells wide; on a band too narrow for the heading (about 30
// cells) the heading and the way back take their short forms.
export const box = (
  t: Trail,
  W: number,
  extra: { filed?: number[]; returned?: { to: string; paused: string } | null; picked?: string | null } = {},
): Seg[][] => {
  const quiet = calm(t)
  const narrow = width(`╭─ 📋 ${heading(t)} ─╮`) > W
  const head = heading(t, narrow)
  const out: Seg[][] = [
    line([{ text: '╭─ ' }], [{ text: `📋 ${head}`, color: quiet ? GREEN : undefined, dim: head === 'no detours' }, { text: ' ' }], '─', [{ text: '─╮' }], W),
  ]
  for (const r of rows(t)) {
    if (r.kind === 'paused') {
      const pad = r.depth === 0 ? '   ' : '  '.repeat(r.depth) + '  '
      out.push(inside([{ text: `${pad}⏸ paused at: ${r.text}`, dim: true }], W))
      continue
    }
    if (r.kind === 'fold') {
      out.push(inside([{ text: `└ ${r.text}`, dim: true, strike: true }], W))
      continue
    }
    const n = r.node
    const lead = r.depth === 0 ? 'A  ' : '  '.repeat(r.depth - 1) + '└ ' + (n.kind ? `${n.kind} ` : '')
    const style = { strike: r.done, dim: r.done || (quiet && r.depth === 0) }
    const canSwitch = !r.here && !r.done && !quiet
    // The clicked row (#438): ▷ in amber and "switching" until Claude's 📍 line lands there.
    const pick = canSwitch && extra.picked === n.name
    const edge = pick ? { left: '▷ ', right: ' │' } : edges(r.here)
    const middle: Seg[] = [{ text: lead, ...style }]
    if (n.num) middle.push({ text: `#${n.num}`, href: `${REPO}${n.num}`, ...style }, { text: ' ' })
    middle.push(canSwitch ? { text: n.name, press: n } : { text: n.name, ...style })
    if (pick) middle.push({ text: ' · switching', color: AMBER })
    out.push(line([{ text: edge.left, color: r.here || pick ? AMBER : undefined }], middle, ' ', [{ text: edge.right }], W))
  }
  for (const n of extra.filed ?? []) out.push(inside([{ text: `⚠ filed #${n}, no 📍 line`, color: AMBER }], W))
  if (extra.returned) out.push(inside([{ text: `↩ back on ${extra.returned.to}: ${extra.returned.paused}`, color: GREEN }], W))
  const back = wayBack(t)
  const full = `─ ↩ when done: ${back.join(' → ')} `
  const when = back.length ? [{ text: width(`╰${full}─╯`) > W ? `─ ↩ ${back.join(' → ')} ` : full, color: GREEN }] : []
  out.push(line([{ text: '╰' }], when, '─', [{ text: '─╯' }], W))
  return out
}
