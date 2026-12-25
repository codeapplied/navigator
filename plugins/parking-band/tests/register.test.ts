import { expect, test } from 'claude-code/testing'

// The Parking band's hooks in Claude Code's test kit: `claude plugin test plugins/parking-band`.

// What the engine would answer beneath the band: this chat's replies (`replies`),
// and another mod's tree (the catch tray) in the band. `prompts` collects what reaches the chat.
const engine = (on: any, replies: string[] = []) => {
  const prompts: { text: string; context?: readonly string[] }[] = []
  const fills: string[] = []
  on('session.messages', () => ({ value: replies.map(text => ({ role: 'assistant', text })) }))
  on('turn.complete', () => ({ text: '' }))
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
  test(`the band shows one 📍 segment beside another mod's; a press opens the trail pane, no turn (${surface}, #1318)`, async ($, on) => {
    const { opened, prompts, fills } = engine(on, [TRAIL])
    await $.turn.complete({ reason: 'answer', answer: TRAIL, durationMs: 1, isAborted: false, turnId: 't1' } as any)
    const ui = await band($, surface)
    expect(await texts(ui)).toContain('New 0')
    expect(await texts(ui)).not.toContain('step 3 of the tray')
    await ui.press({ key: 'trail' })
    expect(opened.map(o => o.id)).toEqual(['trail'])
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
