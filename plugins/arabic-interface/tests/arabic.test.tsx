import { describe, expect, mock, test } from 'claude-code/testing'

import { settingNote } from '../hooks/notes'
import { count, describeHint, describeStep, duration } from '../hooks/strings'

const APPS = ['desktop', 'vscode', 'mobile'] as const
const CALL = {
  tool_use_id: 't1',
  tool: 'Read',
  input: { file_path: 'src/app.ts' },
  isRunning: false,
  isErrored: false,
  isInterrupted: false,
}
const ROW = { plugin: 'arabic-interface', component: 'ToolUse', requestId: 't1', props: CALL } as const

const PROMPT = {
  model: 'm',
  promptModel: 'm',
  surfaces: [],
  tools: [],
  outputStyle: null,
  traits: [],
} as const

const engine = (on: any) =>
  on('ui.render', ($: any, e: any) => {
    const { Text } = $.ui.resolve(e)

    return <Text>{`engine ${JSON.stringify(e.props)}`}</Text>
  })

describe('words', () => {
  test('Arabic counts', () => {
    const file = { one: 'ملفًا واحدًا', two: 'ملفين', few: 'ملفات', many: 'ملفًا', hundred: 'ملف' }
    expect([1, 2, 3, 10, 11, 99, 100, 103].map(n => count(n, file))).toEqual([
      'ملفًا واحدًا', 'ملفين', '3 ملفات', '10 ملفات', '11 ملفًا', '99 ملفًا', '100 ملف', '103 ملفات',
    ])
  })

  test('a hint is translated whole or left', () => {
    expect(describeHint('? for shortcuts')).toBe('? للاختصارات')
    expect(describeHint('⏵⏵ accept edits on (shift+tab to cycle) · esc to interrupt')).toBe(
      '⏵⏵ قبول التعديلات مفعّل (shift+tab للتبديل) · esc للإيقاف',
    )
    expect(describeHint('bypass permissions on · something new')).toBeUndefined()
  })

  test('steps and durations', () => {
    expect(describeStep('Creating notes.md')).toBe('ينشئ \u2068notes.md\u2069')
    expect(describeStep('Compiling x')).toBe('Compiling x')
    expect(duration(64000)).toBe('استغرق 1 د و4 ث')
    expect(duration(60000)).toBe('استغرق 1 د')
  })
})

test('the terminal draws a call right to left', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount({ ...ROW, surface: 'terminal' })
  const row = await ui.find({ type: 'Text' })
  expect(row?.text).toMatch(/^قرأ .*src\/app\.ts/)
  await ui.unmount()
})

test('in the apps a press opens the original row and closes it', async ($, on) => {
  engine(on)
  for (const surface of APPS) {
    const ui = await $.ui.mount({ ...ROW, requestId: surface, surface })
    expect((await ui.find({ key: 'toggle' }))?.text).toMatch(/قرأ/)
    expect(await ui.find({ type: 'Text', text: /engine/ })).toBeUndefined()
    await ui.press({ key: 'toggle' })
    expect(await ui.find({ type: 'Text', text: /engine/ })).toBeDefined()
    await ui.press({ key: 'toggle' })
    expect(await ui.find({ type: 'Text', text: /engine/ })).toBeUndefined()
    await ui.unmount()
  }
})

test('a failed call says so', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount({ ...ROW, surface: 'terminal', props: { ...CALL, isErrored: true } })
  expect((await ui.find({ type: 'Text' }))?.text).toMatch(/^تعذّرت قراءة/)
  await ui.unmount()
})

test('a group is counted', async ($, on) => {
  engine(on)
  const calls = [CALL, CALL, CALL, { ...CALL, tool: 'Bash', input: { command: 'ls' }, isErrored: true }]
  const ui = await $.ui.mount({
    plugin: 'arabic-interface',
    component: 'ToolGroup',
    requestId: 'g',
    surface: 'mobile',
    props: { calls, isActive: false, isExpanded: false },
  })
  expect((await ui.find({ key: 'toggle' }))?.text).toBe('قرأ 3 ملفات، شغّل أمرًا واحدًا، فشلت واحدة')
  await ui.unmount()
})

test('the spinner says what the turn does, and keeps an override', async ($, on) => {
  engine(on)
  const spin = { plugin: 'arabic-interface', component: 'Spinner', requestId: 's', surface: 'terminal' } as const
  const props = { word: 'Sauteing', message: null, suffix: '…', mode: 'thinking' } as const
  const a = await $.ui.mount({ ...spin, props })
  expect((await a.find({ type: 'Text' }))?.text).toMatch(/يفكّر/)
  await a.unmount()
  const b = await $.ui.mount({ ...spin, props: { ...props, message: 'Retrying' } })
  expect((await b.find({ type: 'Text' }))?.text).toMatch(/Sauteing/)
  await b.unmount()
})

test('the permission prompt stays under the Arabic line', async $ => {
  // The engine refuses an `Ask` tree that lacks its own prompt, so a drawing
  // that lands holds both.
  const ui = await $.ui.mount({
    plugin: 'arabic-interface',
    component: 'Ask',
    requestId: 'a',
    surface: 'terminal',
    props: { tool: 'Bash', input: { command: 'rm -rf build' }, tool_use_id: 'a' },
  })
  expect(await ui.find({ type: 'Text', text: /يطلب Claude إذنك.*rm -rf build/ })).toBeDefined()
  await ui.unmount()
})

test('/arabic off gives every site back and is remembered', async ($, on) => {
  engine(on)
  mock.store(on)
  on('command.register', () => ({ value: { command: 'arabic' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('prompt.compose', () => ({ sections: [{ id: 'intro', text: 'x', scope: 'shared' }] }))
  const start = () => $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })
  await start()
  expect((await $.prompt.compose(PROMPT)).sections.map(s => s.id)).toEqual(['intro', 'arabic-interface:reply'])

  await $.command.run({
    command: 'arabic',
    args: 'off',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: false, columns: 80 },
  })
  await start()
  expect((await $.prompt.compose(PROMPT)).sections.map(s => s.id)).toEqual(['intro'])
  const ui = await $.ui.mount({ ...ROW, surface: 'mobile' })
  expect(await ui.find({ type: 'Text', text: /engine/ })).toBeDefined()
  await ui.unmount()
})

const row = (key: string, value: boolean | string) => ({
  key,
  label: key,
  kind: 'boolean' as const,
  value,
  provider: { plugin: 'engine', tier: 'core' as const },
  isLocked: false,
})
const GUIDE_PANE = {
  plugin: 'arabic-interface',
  component: 'Pane',
  requestId: 'arabic-guide',
  props: {
    title: 'x',
    isFocused: false,
    bodyColumns: 50,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 40 },
    view: {},
  },
} as const

test('the guide shows a note under the pointer, and a press keeps it', async ($, on) => {
  on('config.list', () => ({ value: [row('theme', 'dark'), row('tips', true)] }))
  for (const surface of ['terminal', ...APPS] as const) {
    const ui = await $.ui.mount({ ...GUIDE_PANE, surface })
    const card = async () =>
      (await ui.findAll({ type: 'Box' })).find(
        box => box.props.borderStyle === 'round' && box.text.includes(settingNote('theme')!.does),
      )
    expect((await card())?.props.display).toBe('none')
    expect(JSON.stringify(await ui.drawn())).toMatch(/"hover":\{[^}]*note:theme[^}]*"display":"flex"|"hover":\{[^}]*"display":"flex"[^}]*note:theme/)
    await ui.press({ key: 'note:theme' })
    expect((await card())?.props.display).toBe('flex')
    await ui.press({ key: 'note:theme' })
    expect((await card())?.props.display).toBe('none')
    // `model` is not a row of this menu, so it has no note.
    expect(await ui.find({ key: 'note:model' })).toBeUndefined()
    await ui.unmount()
  }
})

test('a command is described in Arabic, but not one the model reads', async ($, on) => {
  on('command.describe', (_, e) => ({ description: e.description, isHidden: e.isHidden }))
  const describe = (command: string) =>
    $.command.describe({
      command,
      description: 'English',
      isHidden: false,
      immediate: false,
      provider: { plugin: 'engine', tier: 'core' },
    })
  expect((await describe('clear')).description).toMatch(/الفائدة/)
  expect((await describe('init')).description).toBe('English')
})
