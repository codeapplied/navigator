import { expect, test } from 'claude-code/testing'

// The what's-waiting band's hooks in Claude Code's test kit (#553): `claude plugin test plugins/whats-waiting`.
// The report logic itself is tested by plain bun: scripts/vm/whats-waiting.test.ts.

const REPORT = 'Inbox\n- a (new) → b\nRead-backs\nnothing waiting\nApplications\nnothing waiting\nIssues\n- Azure: ₹1,911 spent this month of a ₹16 budget → x\nParked\nnothing waiting'

const engine = (on: any) => {
  const store = new Map<string, unknown>()
  const submitted: string[] = []
  const spawned: any[] = []
  on('store.get', (_$: any, e: any) => ({ value: store.get(e.key) }))
  on('store.set', (_$: any, e: any) => (store.set(e.key, e.value), { value: undefined }))
  on('clock.now', () => ({ value: 0 }))
  on('session.start', (_$: any, e: any) => e)
  on('prompt.submit', (_$: any, e: any) => (submitted.push(e.text), { text: e.text }))
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'engine', ref: 0 }))
  on('agent.spawn', (_$: any, e: any) => (spawned.push(e), { model: e.model ?? 'haiku' }))
  const opened: any[] = []
  on('ui.open', (_$: any, e: any) => (opened.push(e), { value: { isPlaced: true } }))
  return { store, submitted, spawned, opened }
}

const pane = ($: any, surface: any) =>
  $.ui.mount({ plugin: 'whats-waiting', surface, component: 'Pane', requestId: 'waiting', props: { bodyColumns: 80 } } as any)
const band = ($: any, surface: any) =>
  $.ui.mount({ plugin: 'whats-waiting', surface, component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 20, bodyColumns: 80 } as any })
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join('\n')
const labels = async (ui: any) => (await ui.findAll({ type: 'Button' })).map((b: any) => b.props?.label ?? b.text)

for (const surface of ['terminal', 'desktop'] as const) {
  test(`before any check the band says so and offers Check (${surface})`, async ($, on) => {
    engine(on)
    const ui = await pane($, surface)
    expect(await labels(ui)).toEqual(['Check'])
    expect(await texts(ui)).toContain('not checked yet')
  })

  test(`Check hands the run to the whats-waiting agent on Haiku and starts no turn (${surface})`, async ($, on) => {
    const { submitted, spawned } = engine(on)
    const ui = await pane($, surface)
    await ui.press({ key: 'check' })
    expect(submitted).toEqual([])
    expect(spawned).toHaveLength(1)
    expect(spawned[0].subagent_type).toBe('whats-waiting')
    expect(spawned[0].run_in_background).toBe(true)
    expect(spawned[0].model).toBe('haiku')
    // Only the engine sets a started helper's agentId, so here none starts: the band shows the ⚠.
    expect(await texts(ui)).toContain("⚠ the helper didn't start")
  })

  test(`a stored report shows one counts line; a click opens the full report (${surface})`, async ($, on) => {
    const { store } = engine(on)
    store.set('report', { text: REPORT, at: 0 })
    const ui = await pane($, surface)
    expect(await labels(ui)).toContain('▸ Inbox 1 · Read-backs 0 · Apps 0 · Issues 0 · Azure ₹1,911 this month')
    expect(await texts(ui)).not.toContain('Read-backs\n')
    await ui.press({ key: 'counts' })
    expect(await texts(ui)).toContain('- a (new) → b')
  })

  test(`a stored report is published as the band's summary, which parking-band draws; no band row of its own (${surface}, #1319)`, async ($, on) => {
    const { store } = engine(on)
    const sets: any[] = []
    on('state.set', async (_$: any, e: any, next: any) => (sets.push(e), next(e)))
    store.set('report', { text: REPORT, at: 0 })
    await $.session.start({ source: 'startup', cwd: '/home/joy/navigator' } as any)
    expect(sets.filter(x => x.key === 'summary').at(-1)?.value).toEqual({ total: 1, at: 0 })
    expect(await labels(await band($, surface))).toEqual([])
  })

  test(`a notice from any other agent reaches the chat (${surface})`, async ($, on) => {
    const { submitted } = engine(on)
    const other = 'Another Claude session sent a message:\n<agent-message from="zz9">\nRESULT: x</agent-message>'
    await $.prompt.submit({ text: other, origin: { kind: 'peer-send-message' }, wait: false } as any)
    expect(submitted).toEqual([other])
  })
}
