import { test, expect } from 'bun:test'

// The parking band's trail logic (#397, #401), run by plain bun so the repo's own test run covers it.

import { build, calm, isDone, pinLines, rows, wayBack } from '../../plugins/parking-band/hooks/trail'

const STORY = pinLines([
  'Sure.\n📍 A: #397 Parking box: build\n📍 detour 🔧 #398 Ctrl+b j jumps to the wrong pane · from A · paused at: choosing where ◀ sits',
  'see `📍 not a line start`\n📍 done #398\n📍 detour ↗ #402 Usage strip colours\n📍 detour 🐛 #401 Links don\'t open',
  '📍 detour ❓ Terminal must reconnect for links · from #401 · paused at: testing Ctrl+click',
])

test('only 📍 lines at a line start count', () => {
  expect(STORY.length).toBe(6)
})

test('the trail nests, marks done, and knows the way back', () => {
  const t = build(STORY)
  expect(t.root!.num).toBe(397)
  expect(t.root!.kids.map(k => k.num)).toEqual([398, 402, 401])
  expect(isDone(t.root!.kids[0])).toBe(true)
  expect(isDone(t.root!.kids[1])).toBe(true)
  expect(t.current!.name).toBe('Terminal must reconnect for links')
  expect(wayBack(t)).toEqual(['#401', 'A #397'])
  const r = rows(t)
  expect(r.map(x => x.kind)).toEqual(['node', 'paused', 'node', 'node', 'node', 'paused', 'node'])
})

test('a parent waits for its children; all done and back on A is calm', () => {
  const t = build(pinLines(['📍 A: x\n📍 detour 🐛 #8 B\n📍 detour 🔧 B1 thing\n📍 back to #8\n📍 done #8']))
  expect(isDone(t.root!.kids[0])).toBe(false)
  const c = build(pinLines(['📍 A: x\n📍 detour 🔧 Fix\n📍 done Fix']))
  expect(calm(c)).toBe(true)
  expect(rows(c)).toHaveLength(1)
})
