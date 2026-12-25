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

// What the engine would answer beneath the tray: a store kept in memory, this chat's id, and an empty
// band (or another mod's). `submitted` collects prompts that reach the chat; `spawned` the helpers started.
const engine = (on: any, band: any = { type: 'engine', ref: 0 }) => {
  const store = new Map<string, unknown>()
  const submitted: string[] = []
  const spawned: any[] = []
  const contexts: string[][] = []
  on('store.get', (_$: any, e: any) => ({ value: store.get(e.key) }))
  on('store.set', (_$: any, e: any) => (store.set(e.key, e.value), { value: undefined }))
  on('session.id', () => ({ value: 'chat-1' }))
  on('session.cwd', () => ({ value: '/home/joy/navigator/.claude/worktrees/issue-413-catch-tray' }))
  on('clock.now', () => ({ value: 0 }))
  on('store.delete', (_$: any, e: any) => (store.delete(e.key), { value: undefined }))
  on('prompt.submit', (_$: any, e: any) => (submitted.push(e.text), contexts.push(e.context ?? []), { text: e.text }))
  on('session.end', (_$: any, e: any) => ({ sessionId: e.sessionId }))
  on('ui.render', { component: 'AbovePrompt' }, () => band)
  const opened: any[] = []
  on('ui.open', (_$: any, e: any) => (opened.push(e), { value: { isPlaced: true } }))
  // Only the engine sets a started helper's agentId, so here none starts: the row shows its ⚠. Reading a
  // helper's answer is tested in scripts/vm/catch-tray.test.ts; matching it by agentId, live (#438).
  on('agent.spawn', (_$: any, e: any) => (spawned.push(e), { model: e.model ?? 'sonnet' }))
  return { store, submitted, spawned, contexts, opened }
}

const CATCH = '| 🔔 gh-app needs the gh word, no reply needed: gh-app wants the gh prefix · 💡 make gh-app say the right form |'

const key = (name: string) => name.replace(/`/g, '').replace(/\s+/g, ' ').trim().toLowerCase()
const NAME = 'gh-app needs the gh word · gh-app wants the gh prefix'
const pane = ($: any, surface: any) =>
  $.ui.mount({ plugin: 'catch-tray', surface, component: 'Pane', requestId: 'catches', props: { bodyColumns: 60 } } as any)
const band = ($: any, surface: any) =>
  $.ui.mount({ plugin: 'catch-tray', surface, component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 20, bodyColumns: 60 } as any })
const texts = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((t: any) => t.text).join('\n')
const labels = async (ui: any) => (await ui.findAll({ type: 'Button' })).map((b: any) => b.props?.label ?? b.text)

for (const surface of ['terminal', 'desktop'] as const) {
  test(`a reply's 🪤 lines fill New, the tip under each row; a repeat after the next prompt bumps it, one in the same turn doesn't; a subagent's are left out (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(`Working.\n${CATCH}`), $)
    await append(reply(`The reply again, as a Stop hook makes it.\n${CATCH}`), $)
    await $.prompt.submit({ text: 'go on' } as any)
    await append(reply(CATCH), $)
    await append(reply('| 🔔 from a subagent, no reply needed: s |', 'agent-1'), $)
    const ui = await pane($, surface)
    const all = await texts(ui)
    expect(await labels(ui)).toContain('New 1')
    expect(all).toContain(NAME)
    expect(all).toContain('×2')
    expect(all).toContain('💡 make gh-app say the right form')
        expect(all).not.toContain('from a subagent')
  })

  test(`📝 hands the catch to a Sonnet helper, no turn in the chat; ✕ removes the row (${surface})`, async ($, on) => {
    const { submitted, spawned } = engine(on)
    await append(reply(`${CATCH}\n| 🔔 second one, no reply needed: s |`), $)
    const ui = await pane($, surface)
    await ui.press({ key: `file:here:${NAME}` })
    expect(submitted).toEqual([])
    expect(spawned).toHaveLength(1)
    expect(spawned[0].model).toBe('sonnet')
    expect(spawned[0].prompt).toContain('yaarjoy-navi-issue-file')
    expect(spawned[0].prompt).toContain(NAME)
    expect(spawned[0].prompt).toContain('RESULT: unsure')
    expect(spawned[0].prompt).toContain('caught in the chat working on #413')
    await ui.press({ key: 'drop:here:second one · s' })
    const all = await texts(ui)
    expect(all).toContain("⚠ the helper didn't start")
    expect(all).not.toContain('second one')
  })

  test(`the band shows one 🪤 segment beside another mod's, and a press opens the tray pane, no turn (${surface}, #1318)`, async ($, on) => {
    const { opened, submitted } = engine(on, { type: 'Text', props: {}, children: ['📍 no detours'] })
    await append(reply(CATCH), $)
    const ui = await band($, surface)
    expect(await labels(ui)).toEqual(['🪤 New 1'])
    const all = (await ui.findAll({ type: 'Text' })).map((t: any) => t.text)
    expect(all).toContain('📍 no detours')
    expect(all.join('\n')).not.toContain(NAME)
    await ui.press({ key: 'tray' })
    expect(opened.map(o => o.id)).toEqual(['catches'])
    expect(submitted).toEqual([])
  })

  test(`with nothing caught the tray still shows its tabs and "Nothing new caught." (${surface})`, async ($, on) => {
    engine(on)
    const ui = await pane($, surface)
    expect(await labels(ui)).toContain('New 0')
    expect(await texts(ui)).toContain('Nothing new caught.')
  })

  test(`at most 3 catches show, then +n more, which shows the rest (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(['one', 'two', 'three', 'four', 'five'].map(n => `| 🔔 catch ${n}, no reply needed: s |`).join('\n')), $)
    const ui = await pane($, surface)
    expect(await texts(ui)).toContain('catch three')
    expect(await texts(ui)).not.toContain('catch four')
    expect(await labels(ui)).toContain('+2 more')
    await ui.press({ key: 'more' })
    expect(await texts(ui)).toContain('catch five')
    expect(await labels(ui)).not.toContain('+2 more')
  })

  test(`/catches lists the catches as text, and a typed \`drop 1\` answers it (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(CATCH), $)
    const listed: any = await $.command.run({ command: 'catches', args: '' } as any)
    expect(listed.text).toContain(`1. ${NAME}`)
    const answered: any = await $.prompt.submit({ text: 'drop 1 not now' } as any)
    expect(answered.drop).toContain('drop 1')
  })

  test(`/catches watch 1 moves the catch to the Watching tab, kept in the store (${surface})`, async ($, on) => {
    const { store } = engine(on)
    await append(reply(CATCH), $)
    await $.command.run({ command: 'catches', args: 'watch 1' } as any)
    expect(store.get('watched')).toEqual([expect.objectContaining({ name: NAME, count: 1, chats: ['chat-1'] })])
    const ui = await pane($, surface)
    expect(await texts(ui)).toContain('Nothing new caught.')
    await ui.press({ key: 'tab:watching' })
    const all = await texts(ui)
    expect(all).toContain(NAME)
    expect(all).toContain('×1 · 1 chat')
    expect(all).not.toContain('↺')
  })

  test(`✎ opens the note box; a note typed before 👀 goes along to Watching (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(CATCH), $)
    const ui = await pane($, surface)
    expect(await ui.find({ key: `n:here:${NAME}` })).toBeUndefined()
    await ui.press({ key: `edit:here:${NAME}` })
    await ui.input({ key: `n:here:${NAME}`, text: 'keep an eye on this', kind: 'change' } as any)
    await ui.press({ key: `watch:here:${NAME}` })
    await ui.press({ key: 'tab:watching' })
    expect(await texts(ui)).toContain('✎ keep an eye on this')
  })

  test(`a watch dropped for good shows in the 🔇 tab, and ✕ there lets it be caught again (${surface})`, async ($, on) => {
    engine(on)
    await append(reply(CATCH), $)
    await $.command.run({ command: 'catches', args: 'watch 1' } as any)
    await $.command.run({ command: 'catches', args: 'drop 1 not worth it' } as any)
    const ui = await pane($, surface)
    expect(await labels(ui)).toContain('🔇 1')
    await ui.press({ key: 'tab:muted' })
    expect(await texts(ui)).toContain(`${NAME}: not worth it`)
    await ui.press({ key: `rm:${key(NAME)}` })
    expect(await labels(ui)).not.toContain('🔇 1')
  })

  test(`a task notice that only names the helper, with no helper's id, reaches the chat (${surface}, security review #438)`, async ($, on) => {
    const { submitted } = engine(on)
    // Dropping by a helper's own id needs an id only the engine sets: checked live.
    const named = '<task-notification><task-id>zz9</task-id> output quotes "Catch tray: file x" and a1b2c3</task-notification>'
    await $.prompt.submit({ text: named, origin: { kind: 'task-notification' }, wait: false } as any)
    // A hand-back from an agent that is no helper of the tray's, and the job seeker's own typing.
    const other = 'Another Claude session sent a message:\n<agent-message from="zz9">\n[Subagent hand-back] RESULT: filed #1</agent-message>'
    await $.prompt.submit({ text: other, origin: { kind: 'peer-send-message' }, wait: false } as any)
    await $.prompt.submit({ text: other, origin: { kind: 'composer' }, wait: false } as any)
    expect(submitted).toEqual([named, other, other])
  })

  test(`a typed \`file 1\` after /catches also goes to the helper (${surface})`, async ($, on) => {
    const { spawned } = engine(on)
    await append(reply(CATCH), $)
    await $.command.run({ command: 'catches', args: '' } as any)
    const answered: any = await $.prompt.submit({ text: 'file 1', origin: { kind: 'bridge' }, wait: false } as any)
    expect(answered.drop).toContain('filing in the background')
    expect(spawned).toHaveLength(1)
  })
}

// /clear (#435): the chat ends with reason clear and goes on in the same pane under a new id, with no
// session.start. Whether $.state lives on is the engine's: the catches go by $.store either way.
const CWD = '/home/joy/navigator/.claude/worktrees/issue-413-catch-tray'
const clear = ($: any) => $.session.end({ reason: 'clear', sessionId: 'chat-1', resume: { id: 'chat-1' } } as any)

test('a /clear keeps the undecided catches and hands the Drop notes over again with the next prompt', async ($, on) => {
  const { store, contexts } = engine(on)
  store.set('notes', [{ name: 'flaky wifi', note: 'not ours' }])
  await append(reply(`${CATCH}\n🪤 filed: filed one · #12`), $)
  await $.prompt.submit({ text: 'first' } as any)
  await $.prompt.submit({ text: 'second' } as any)
  expect(contexts[0]!.join('\n')).toContain('flaky wifi')
  expect(contexts[1]!.join('\n')).not.toContain('flaky wifi')
  await clear($)
  expect((store.get(`cleared:${CWD}`) as any).here.map((c: any) => c.name)).toEqual([NAME])
  await $.prompt.submit({ text: 'after clear' } as any)
  const told = contexts[2]!.join('\n')
  expect(told).toContain('flaky wifi')
  expect(told).toContain(NAME)
  expect(store.has(`cleared:${CWD}`)).toBe(false)
  const ui = await pane($, 'terminal')
  expect(await texts(ui)).toContain(NAME)
})

test('any other end leaves nothing to carry over', async ($, on) => {
  const { store } = engine(on)
  await append(reply(CATCH), $)
  await $.session.end({ reason: 'prompt_input_exit', sessionId: 'chat-1', resume: { id: 'chat-1' } } as any)
  expect(store.has(`cleared:${CWD}`)).toBe(false)
})
