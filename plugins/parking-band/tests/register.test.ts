import { expect, test } from 'claude-code/testing'

// The Parking band's hooks in Claude Code's test kit: `claude plugin test plugins/parking-band`.

// What the engine would answer beneath the band: no usage, no bridge, no replies, and another mod's tree
// (the catch tray) in the band.
const engine = (on: any) => {
  on('session.usage', () => ({ value: { rateLimits: [] } }))
  on('http.fetch', () => ({ value: { ok: false } }))
  on('session.messages', () => ({ value: [] }))
  on('clock.now', () => ({ value: 0 }))
  on('ui.render', { component: 'AbovePrompt' }, () => ({ type: 'Text', props: {}, children: ['New 0'] }))
}

for (const surface of ['terminal', 'desktop'] as const) {
  test(`another mod's band draws above the usage line and the box (${surface}, #429)`, async ($, on) => {
    engine(on)
    const ui = await $.ui.mount({ plugin: 'parking-band', surface, component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 20, bodyColumns: 60 } as any })
    const all = (await ui.findAll({ type: 'Text' })).map((t: any) => t.text)
    expect(all[0]).toBe('New 0')
    expect(all.indexOf('5h ')).toBeGreaterThan(0)
  })
}
