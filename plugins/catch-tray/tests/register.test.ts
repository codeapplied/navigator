import { expect, test } from 'claude-code/testing'

// The catch tray's hooks in Claude Code's test kit (#413): `claude plugin test plugins/catch-tray`.
// The logic itself is tested by plain bun: scripts/vm/catch-tray.test.ts.

const reply = (text: string, agentId?: string) => ({
  message: { type: 'assistant' as const, role: 'assistant' as const, content: [{ type: 'text' as const, text }] },
  door: 'response' as const,
  origin: { kind: 'model' as const, model: 'test' },
  uuid: crypto.randomUUID(),
  ...(agentId ? { agentId } : {}),
})

// The kit has nothing beneath session.append to store the row, so the call rejects once the tray has
// read it; the tray reads a row before passing it on.
const append = (r: ReturnType<typeof reply>, $: any) => $.session.append(r).catch(() => undefined)

// What the engine would answer beneath the tray: a store kept in memory, this chat's id, no pane shown,
// and an empty band. `submitted` collects the prompts the tray starts.
const engine = (on: any, band: any = { type: 'engine', ref: 0 }) => {
  const store = new Map<string, unknown>()
  const submitted: string[] = []
  on('store.get', (_$: any, e: any) => ({ value: store.get(e.key) }))
  on('store.set', (_$: any, e: any) => (store.set(e.key, e.value), { value: undefined }))
  on('session.id', () => ({ value: 'chat-1' }))
  on('ui.panes', () => ({ value: [] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('prompt.submit', (_$: any, e: any) => (submitted.push(e.text), { text: e.text }))
  on('ui.render', { component: 'AbovePrompt' }, () => band)
  return { store, submitted }
}

const CATCH = '🪤 catch: gh-app needs the gh word · from A · 💡 make gh-app say the right form'

for (const surface of ['terminal', 'desktop'] as const) {
  test(`a reply's 🪤 lines fill the pane; a repeat after the next prompt bumps the row, one in the same turn doesn't; a subagent's are left out (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(`Working.\n${CATCH}`), $)
    await append(reply(`The reply again, as a Stop hook makes it.\n${CATCH}`), $)
    await $.prompt.submit({ text: 'go on' } as any)
    await append(reply(CATCH), $)
    await append(reply('🪤 catch: from a subagent', 'agent-1'), $)
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catch-tray', props: { title: 'Catch tray', bodyColumns: 60 } as any })
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
    expect(texts).toContain('To decide')
    expect(texts).toContain('gh-app needs the gh word')
    expect(texts).toContain('×2')
    expect(texts).toContain('from the main task')
    expect(texts).toContain('💡 make gh-app say the right form')
    expect(texts).not.toContain('from a subagent')
  })

  test(`File starts its own turn with the catch as data; Drop removes the row (${surface})`, async ($, on) => {
    const { submitted } = engine(on)
    await append(reply(`${CATCH}\n🪤 catch: second one`), $)
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catch-tray', props: { title: 'Catch tray', bodyColumns: 60 } as any })
    await ui.press({ key: 'file:here:gh-app needs the gh word' })
    expect(submitted.at(-1)).toContain('pressed File on a catch')
    expect(submitted.at(-1)).toContain('🪤 filed: gh-app needs the gh word · #<number>')
    await ui.press({ key: 'drop:here:second one' })
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
    expect(texts).toContain('⏳ filing as an issue…')
    expect(texts).not.toContain('second one')
  })

  test(`the band row counts what waits, beneath another mod's band (${surface})`, async ($, on) => {
    engine(on, { type: 'Text', props: {}, children: ['📋 no detours'] })
    await append(reply(CATCH), $)
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 60 } as any })
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    expect(texts[0]).toBe('📋 no detours')
    expect(texts.join('\n')).toContain('🪤 1 catch waiting')
  })

  test(`/catches watch 1 moves the catch to Across chats, kept in the store (${surface})`, async ($, on) => {
    const { store } = engine(on)
    await append(reply(CATCH), $)
    await $.command.run({ command: 'catches', args: 'watch 1' } as any)
    expect(store.get('watched')).toEqual([expect.objectContaining({ name: 'gh-app needs the gh word', count: 1, chats: ['chat-1'] })])
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catch-tray', props: { title: 'Catch tray', bodyColumns: 60 } as any })
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
    expect(texts).toContain('Watching')
    expect(texts).toContain('×1 · 1 chat')
    expect(texts).not.toContain('↺ caught again in this chat')
    expect(texts).not.toContain('To decide')
  })

  test(`a note typed before Watch goes along to Across chats (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(CATCH), $)
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catch-tray', props: { title: 'Catch tray', bodyColumns: 60 } as any })
    expect(await ui.find({ key: 'n:here:gh-app needs the gh word' })).toBeUndefined()
    await ui.press({ key: 'edit:here:gh-app needs the gh word' })
    await ui.input({ key: 'n:here:gh-app needs the gh word', text: 'keep an eye on this', kind: 'change' } as any)
    await ui.press({ key: 'watch:here:gh-app needs the gh word' })
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text)
    expect(texts).toContain('✎ keep an eye on this')
  })

  test(`an empty tray says so in one place; a dropped watch shows under Claude skips these (${surface})`, async ($, on) => {
    engine(on)
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catch-tray', props: { title: 'Catch tray', bodyColumns: 60 } as any })
    expect((await ui.findAll({ type: 'Text' })).map(t => t.text)).toContain('Nothing caught.')
    await append(reply(CATCH), $)
    await $.command.run({ command: 'catches', args: 'watch 1' } as any)
    await $.command.run({ command: 'catches', args: 'drop 1 not worth it' } as any)
    await ui.press({ key: 'muted' })
    const texts = (await ui.findAll({ type: 'Text' })).map(t => t.text).join('\n')
    expect(texts).toContain('gh-app needs the gh word: not worth it')
    await ui.press({ key: 'rm:gh-app needs the gh word' })
    expect((await ui.findAll({ type: 'Text' })).map(t => t.text)).toContain('Nothing caught.')
  })

  test(`a File turn that ends with nothing filed puts the card back to decide (${surface})`, async ($, on) => {
    const { submitted } = engine(on)
    const submittedText = (_: any) => submitted.at(-1) ?? ''
    on('turn.complete', () => ({ text: '' }))
    on('turn.start', (_$: any, e: any) => ({ turnId: e.turnId }))
    await append(reply(CATCH), $)
    const ui = await $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catch-tray', props: { title: 'Catch tray', bodyColumns: 60 } as any })
    await ui.press({ key: 'file:here:gh-app needs the gh word' })
    expect((await ui.findAll({ type: 'Text' })).map(t => t.text)).toContain('⏳ filing as an issue…')
    await $.turn.start({ text: submittedText($), turnId: 't1' } as any)
    await $.turn.complete({ reason: 'answer', answer: 'Not filed: asked first.', durationMs: 1, isAborted: false, turnId: 't1' } as any)
    expect((await ui.findAll({ type: 'Text' })).map(t => t.text)).not.toContain('⏳ filing as an issue…')
    expect(await ui.find({ key: 'file:here:gh-app needs the gh word' })).toBeDefined()
  })
}
