import { expect, test } from 'claude-code/testing'

// The Parking band's hooks in Claude Code's test kit: `claude plugin test plugins/parking-band`.

// What the engine would answer beneath the band: this chat's replies (`replies`),
// and another mod's tree (the catch tray) in the band. `prompts` collects what reaches the chat.
const engine = (on: any, replies: string[] = []) => {
  const prompts: { text: string; context?: readonly string[] }[] = []
  const fills: string[] = []
  on('session.messages', () => ({ value: replies.map(text => ({ role: 'assistant', text })) }))
  on('turn.complete', () => ({ text: '' }))
  on('clock.now', () => ({ value: 0 }))
  on('prompt.submit', (_$: any, e: any) => (prompts.push({ text: e.text, context: e.context }), { text: e.text }))
  on('prompt.fill', (_$: any, e: any) => (fills.push(e.text), { value: undefined }))
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Text', props: {}, children: ['New 0'] }))
  const opened: any[] = []
  on('ui.open', (_$: any, e: any) => (opened.push(e), { value: { isPlaced: true } }))
  return { prompts, fills, opened }
}

const band = ($: any, surface: any) =>
  $.ui.mount({ plugin: 'parking-band', surface, component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 20, bodyColumns: 60 } as any })
const pane = ($: any, surface: any) =>
  $.ui.mount({ plugin: 'parking-band', surface, component: 'Pane', requestId: 'trail', props: { bodyColumns: 60 } } as any)
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text)

const TRAIL = '📍 A: build the tray\n📍 detour 🔧 fix the hook · from A · paused at: step 3 of the tray'

for (const surface of ['terminal', 'desktop'] as const) {
  test(`one band line: 📍, then 🪤 and 📋 read from the other two mods; each press opens its pane, no turn (${surface}, #1319)`, async ($, on) => {
    const { opened, prompts, fills } = engine(on, [TRAIL])
    const other: Record<string, unknown> = {
      'catch-tray:here': [{ status: 'open' }, { status: 'open' }, { status: 'filed' }],
      'catch-tray:shared': { watched: [{ status: 'open' }], quiet: [], notes: [] },
      'whats-waiting:summary': { total: 4, at: 0 },
    }
    on('state.get', async (_$: any, e: any) => {
      const k = `${e.plugin}:${e.key}`
      return { value: k in other ? { value: other[k], version: 1 } : { value: undefined, version: 0 } }
    })
    await $.turn.complete({ reason: 'answer', answer: TRAIL, durationMs: 1, isAborted: false, turnId: 't1' } as any)
    const ui = await band($, surface)
    const labels = (await ui.findAll({ type: 'Button' })).map((x: any) => x.props?.label ?? x.text)
    expect(labels).toEqual(['📍 fix the hook', '🪤 New 2 · 👀 1', '📋 4 waiting · just now'])
    expect(await texts(ui)).not.toContain('step 3 of the tray')
    for (const k of ['trail', 'tray', 'waiting']) await ui.press({ key: k })
    expect(opened.map(o => o.id)).toEqual(['trail', 'catches', 'waiting'])
    expect(prompts).toEqual([])
    expect(fills).toEqual([])
    expect((await texts(await pane($, surface))).join('')).toContain('paused at: step 3 of the tray')
  })

  test(`a row click marks it in the pane, types nothing, and Claude is told with the next prompt (${surface}, #438)`, async ($, on) => {
    const { prompts, fills } = engine(on, [TRAIL])
    await $.turn.complete({ reason: 'answer', answer: TRAIL, durationMs: 1, isAborted: false, turnId: 't1' } as any)
    const ui = await pane($, surface)
    const row = (await ui.findAll({ type: 'Button' })).find((b: any) => (b.props?.label ?? b.text) === 'build the tray')
    expect(row).toBeDefined()
    await ui.press({ key: row.key })
    expect(fills).toEqual([])
    expect(prompts).toEqual([])
    expect((await texts(ui)).join('')).toContain('· switching')
    await $.prompt.submit({ text: 'carry on', origin: { kind: 'composer' }, wait: false } as any)
    const note = prompts.at(-1)?.context?.join('\n') ?? ''
    expect(note).toContain('📍 back to A')
    expect(note).toContain('step 3 of the tray')
  })
}
