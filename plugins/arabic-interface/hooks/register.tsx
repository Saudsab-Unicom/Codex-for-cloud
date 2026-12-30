import { atom, memberOf, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import * as ar from './strings'

const isOn = atom({ plugin: 'arabic-interface', key: 'isOn' } as const, true)
const isOpen = atom({ plugin: 'arabic-interface', key: 'isOpen' } as const, false)

const setOn = async ($: EngineInterface, value: boolean) => {
  await update($, isOn, () => value)
  await $.store.set('isOn', value)
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const saved = await $.store.get('isOn')
    await update($, isOn, () => saved !== false)
    await $.command.register({
      name: 'arabic',
      description: 'الواجهة العربية: تشغيل أو إيقاف (on / off)',
    })

    return next(e)
  })

  on('command.run', { command: 'arabic' }, async ($, e) => {
    const asked = e.args.trim().toLowerCase()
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
    const label =
      e.props.source === 'builtin' && Object.hasOwn(ar.COMMANDS, e.props.name)
        ? ar.COMMANDS[e.props.name]
        : undefined

    if (label === undefined || !(await read($, isOn))) return next(e)
    const { Text } = $.ui.resolve(e)

    return <Text>{label}</Text>
  })
}
