import { atom, memberOf, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import {
  COMMAND_NOTES,
  GUIDE,
  SETTINGS,
  commandNote,
  describeValue,
  oneLine,
  settingNote,
} from './notes'
import type { Note } from './notes'
import * as ar from './strings'

const PANE = 'arabic-guide'

const isOn = atom({ plugin: 'arabic-interface', key: 'isOn' } as const, true)
const isOpen = atom({ plugin: 'arabic-interface', key: 'isOpen' } as const, false)

const setOn = async ($: EngineInterface, value: boolean) => {
  await update($, isOn, () => value)
  await $.store.set('isOn', value)
  $.ui.invalidate('config.describe')
  $.ui.invalidate('command.describe')
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const saved = await $.store.get('isOn')
    await update($, isOn, () => saved !== false)
    await $.command.register({
      name: 'arabic',
      description: 'الواجهة العربية: دليل الخيارات (guide)، أو تشغيل وإيقاف (on / off)',
    })
    // Shown once by itself, so a newcomer learns that it is there.
    if (saved !== false && (await $.store.get('isGuideSeen')) !== true) {
      const { isPlaced } = await $.ui.open({ id: PANE, title: GUIDE.title })
      if (isPlaced) await $.store.set('isGuideSeen', true)
    }

    return next(e)
  })

  on('command.run', { command: 'arabic' }, async ($, e) => {
    const asked = e.args.trim().toLowerCase()

    if (asked === 'guide' || asked === 'دليل') {
      const { isPlaced } = await $.ui.open({ id: PANE, title: GUIDE.title })

      return { text: isPlaced ? GUIDE.opened : GUIDE.unplaced }
    }
    const value =
      asked === 'on' ? true : asked === 'off' ? false : !(await read($, isOn))
    await setOn($, value)

    return {
      text: value
        ? 'الواجهة العربية مفعّلة. لإيقافها: `/arabic off`'
        : 'Arabic interface is off. Turn it on with `/arabic on`',
    }
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)

    if (!(await read($, isOn))) return composed

    return {
      sections: [
        ...composed.sections,
        { id: 'arabic-interface:reply', text: ar.REPLY_IN_ARABIC, scope: 'session' },
      ],
    }
  })

  // The `/config` menu's own rows: an Arabic name, the English one kept beside
  // it for searching, and the note as its help
  // text. The menu draws no help text for these rows today; the guide does.
  on('config.describe', async ($, e, next) => {
    const note = settingNote(e.key)

    if (note === undefined || !(await read($, isOn))) return next(e)

    return next({ ...e, label: `${note.label} (${e.label})`, description: oneLine(note) })
  })

  // `init` is also a skill: its description is what the model picks it by, so
  // it stays as written. The guide still explains it.
  on('command.describe', async ($, e, next) => {
    const isMenuOnly = e.provider.plugin === 'engine' && e.command !== 'init'
    const note = isMenuOnly ? commandNote(e.command) : undefined

    if (note === undefined || !(await read($, isOn))) return next(e)

    return next({ ...e, description: oneLine(note) })
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const values = new Map((await $.config.list()).map(row => [row.key, row.value]))

    const drawRow = async (id: string, note: Note, name: string, value?: string) => {
      const scope = `note:${id}`.slice(0, 64)
      const open = memberOf(isOpen, { requestId: scope })
      const isShown = await read($, open)

      return (
        <Box flexDirection="column">
          <Box flexDirection="row-reverse" gap={2}>
            <Text dir="rtl">
              <Text weight="semibold">{note.label}</Text>
              {value !== undefined && <Text dimColor>{`: ${value}`}</Text>}
            </Text>
            <Box flexShrink={0} hover={{ scope }}>
              <Button key={scope} plain dimColor onPress={() => update($, open, was => !was)}>
                {GUIDE.note}
              </Button>
            </Box>
          </Box>
          <Box
            flexDirection="column"
            borderStyle="round"
            borderColor="promptBorder"
            paddingX={1}
            display={isShown ? 'flex' : 'none'}
            {...(isShown ? {} : { hover: { scope, display: 'flex' as const } })}
          >
            <Text dir="rtl">{GUIDE.does + note.does}</Text>
            <Text dir="rtl">{GUIDE.helps + note.helps}</Text>
            <Text dimColor>{name}</Text>
          </Box>
        </Box>
      )
    }

    const sections = await Promise.all(
      SETTINGS.map(async section => ({
        title: section.title,
        rows: await Promise.all(
          Object.entries(section.notes)
            // A row this build or account does not have is not explained.
            .filter(([key]) => values.has(key))
            .map(([key, note]) => drawRow(key, note, key, describeValue(values.get(key)))),
        ),
      })),
    )
    const commands = await Promise.all(
      Object.entries(COMMAND_NOTES).map(([name, note]) => drawRow(`/${name}`, note, `/${name}`)),
    )

    return (
      <Box flexDirection="column" gap={1}>
        <Text dir="rtl">{GUIDE.intro}</Text>
        <Text dir="rtl" dimColor>
          {GUIDE.change}
        </Text>
        {[...sections, { title: GUIDE.commands, rows: commands }]
          .filter(section => section.rows.length > 0)
          .map(section => (
            <Box flexDirection="column">
              <Text dir="rtl" weight="bold" color="claude">
                {section.title}
              </Text>
              {section.rows}
            </Box>
          ))}
      </Box>
    )
  })

  // A call's row in Arabic. The terminal keeps its full row under ctrl+o; the
  // apps have no such view, so there the row is a button that opens it.
  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (e.props.isExpanded || !(await read($, isOn))) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const words = ar.describeCall(e.props)
    const isBad = e.props.isErrored || e.props.isInterrupted

    if (e.surface === 'terminal') {
      return (
        <Text dir="rtl" wrap="truncate-end" {...(isBad ? { color: 'error' as const } : {})}>
          {words}
        </Text>
      )
    }
    const open = memberOf(isOpen, e)
    const isShown = await read($, open)

    return (
      <Box flexDirection="column">
        <Box justifyContent="flex-end">
          <Button key="toggle" plain onPress={() => update($, open, was => !was)}>
            {isShown ? ar.HIDE : words}
          </Button>
        </Box>
        {isShown && (await next(e))}
      </Box>
    )
  })

  on('ui.render', { component: 'ToolGroup' }, async ($, e, next) => {
    if (e.props.isExpanded || !(await read($, isOn))) return next(e)

    const { Box, Button, Text } = $.ui.resolve(e)
    const words = ar.describeGroup(e.props.calls, e.props.isActive)

    if (e.surface === 'terminal') {
      // A group with more than calls in it says things these words would drop.
      if (e.props.isCallsOnly !== true) return next(e)

      return (
        <Text dir="rtl" dimColor wrap="truncate-end">
          {words}
        </Text>
      )
    }
    const open = memberOf(isOpen, e)
    const isShown = await read($, open)

    return (
      <Box flexDirection="column">
        <Box justifyContent="flex-end">
          <Button key="toggle" plain onPress={() => update($, open, was => !was)}>
            {isShown ? ar.HIDE : words}
          </Button>
        </Box>
        {isShown && (await next(e))}
      </Box>
    )
  })

  on('ui.render', { component: 'Spinner' }, async ($, e, next) => {
    // A message is a state the engine must say (a retry, a limit): left alone.
    if (e.props.message !== null || !(await read($, isOn))) return next(e)
    const word =
      e.surface === 'desktop' ? ar.describeStep(e.props.word) : ar.MODES[e.props.mode]

    return next({ ...e, props: { ...e.props, word } })
  })

  on('ui.render', { component: 'PromptHint' }, async ($, e, next) => {
    const hint = ar.describeHint(e.props.hint)

    if (hint === undefined || !(await read($, isOn))) return next(e)

    return next({ ...e, props: { ...e.props, hint } })
  })

  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => {
    if (!(await read($, isOn))) return next(e)

    return next({ ...e, props: { ...e.props, modes: e.props.modes.map(ar.describeMode) } })
  })

  on('ui.render', { component: 'TurnDuration' }, async ($, e, next) => {
    const isPlain = !e.props.isExpanded && e.props.waitingFor === undefined

    if (!isPlain || !(await read($, isOn))) return next(e)
    const { Text } = $.ui.resolve(e)

    return (
      <Text dir="rtl" dimColor>
        {ar.duration(e.props.durationMs)}
      </Text>
    )
  })

  on('ui.render', { component: 'Placeholder' }, async ($, e, next) => {
    if (!(await read($, isOn))) return next(e)

    return next({ ...e, props: { ...e.props, text: ar.PLACEHOLDER } })
  })

  // Words above the terminal's permission prompt; the prompt itself stays.
  on('ui.render', { component: 'Ask' }, async ($, e, next) => {
    if (!(await read($, isOn))) return next(e)
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        <Text dir="rtl">{ar.describeAsk(e.props.tool, e.props.input)}</Text>
        {await next(e)}
      </Box>
    )
  })

  on('ui.render', { component: 'CommandRow' }, async ($, e, next) => {
    const label = e.props.source === 'builtin' ? commandNote(e.props.name)?.label : undefined

    if (label === undefined || !(await read($, isOn))) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text>{label}</Text>
  })
}
