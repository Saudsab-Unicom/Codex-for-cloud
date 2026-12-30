// Every Arabic string the plugin draws. No engine calls here, so a translator
// can correct wording without touching the hooks.

type Verb = { doing: string; done: string; failed: string }

const VERBS: Record<string, Verb> = {
  Bash: { doing: 'يشغّل', done: 'شغّل', failed: 'تعذّر تشغيل' },
  Read: { doing: 'يقرأ', done: 'قرأ', failed: 'تعذّرت قراءة' },
  Edit: { doing: 'يعدّل', done: 'عدّل', failed: 'تعذّر تعديل' },
  Write: { doing: 'يكتب', done: 'كتب', failed: 'تعذّرت كتابة' },
  NotebookEdit: { doing: 'يعدّل الدفتر', done: 'عدّل الدفتر', failed: 'تعذّر تعديل الدفتر' },
  Grep: { doing: 'يبحث عن', done: 'بحث عن', failed: 'تعذّر البحث عن' },
  Glob: { doing: 'يبحث عن ملفات', done: 'بحث عن ملفات', failed: 'تعذّر البحث عن ملفات' },
  WebSearch: { doing: 'يبحث في الويب عن', done: 'بحث في الويب عن', failed: 'تعذّر البحث في الويب عن' },
  WebFetch: { doing: 'يفتح الصفحة', done: 'فتح الصفحة', failed: 'تعذّر فتح الصفحة' },
  Agent: { doing: 'يعمل وكيل فرعي على', done: 'أنهى وكيل فرعي', failed: 'تعثّر وكيل فرعي في' },
  Skill: { doing: 'يحمّل المهارة', done: 'حمّل المهارة', failed: 'تعذّر تحميل المهارة' },
}

const OTHER: Verb = { doing: 'يستخدم الأداة', done: 'استخدم الأداة', failed: 'تعذّر استخدام الأداة' }

// The input field that says what each call is about.
const TARGET: Record<string, string> = {
  Bash: 'command',
  Read: 'file_path',
  Edit: 'file_path',
  Write: 'file_path',
  NotebookEdit: 'notebook_path',
  Grep: 'pattern',
  Glob: 'pattern',
  WebSearch: 'query',
  WebFetch: 'url',
  Agent: 'description',
  Skill: 'skill',
}

export type Call = {
  tool: string
  input: unknown
  isRunning: boolean
  isErrored: boolean
  isInterrupted: boolean
}

const cut = (text: string, most: number) =>
  text.length > most ? `${text.slice(0, most - 1)}…` : text

// First-strong isolates keep a path's or command's own order inside Arabic.
const isolate = (text: string) => `\u2068${text}\u2069`

export const toolName = (tool: string) => {
  const [, server, name] = /^mcp__(.+?)__(.+)$/.exec(tool) ?? []

  return name === undefined ? tool : `${name} (${server})`
}

const targetOf = (tool: string, input: unknown) => {
  const value = (input as Record<string, unknown> | null)?.[TARGET[tool] ?? '']

  if (typeof value !== 'string' || value.trim() === '') {
    return toolName(tool)
  }
  const lines = value.trim().split('\n')

  return cut(lines[0] ?? '', 90) + (lines.length > 1 ? ' …' : '')
}

export const describeCall = (call: Call) => {
  const verb = VERBS[call.tool] ?? OTHER
  const target = isolate(targetOf(call.tool, call.input))

  if (call.isInterrupted) {
    return `أُوقف: ${verb.doing} ${target}`
  }
  if (call.isErrored) {
    return `${verb.failed} ${target}`
  }

  return `${call.isRunning ? verb.doing : verb.done} ${target}`
}

type Noun = { one: string; two: string; few: string; many: string; hundred: string }

// Arabic counts: 1 and 2 are the noun itself, 3-10 take the plural, 11-99 the
// accusative singular, and round hundreds the genitive singular.
export const count = (n: number, noun: Noun) => {
  const rest = n % 100

  if (n === 1) return noun.one
  if (n === 2) return noun.two
  if (rest >= 3 && rest <= 10) return `${n} ${noun.few}`
  if (rest >= 11) return `${n} ${noun.many}`

  return `${n} ${noun.hundred}`
}

const FILE: Noun = { one: 'ملفًا واحدًا', two: 'ملفين', few: 'ملفات', many: 'ملفًا', hundred: 'ملف' }
const COMMAND: Noun = { one: 'أمرًا واحدًا', two: 'أمرين', few: 'أوامر', many: 'أمرًا', hundred: 'أمر' }
const TOOL: Noun = { one: 'أداة واحدة', two: 'أداتين', few: 'أدوات', many: 'أداة', hundred: 'أداة' }
const TIMES: Noun = { one: 'مرة واحدة', two: 'مرتين', few: 'مرات', many: 'مرة', hundred: 'مرة' }
const FAILED: Noun = { one: 'واحدة', two: 'اثنتان', few: 'عمليات', many: 'عملية', hundred: 'عملية' }

const GROUPS = [
  { tools: ['Read'], doing: 'يقرأ', done: 'قرأ', noun: FILE },
  { tools: ['Edit', 'Write', 'NotebookEdit'], doing: 'يعدّل', done: 'عدّل', noun: FILE },
  { tools: ['Bash'], doing: 'يشغّل', done: 'شغّل', noun: COMMAND },
  { tools: ['Grep', 'Glob'], doing: 'يبحث', done: 'بحث', noun: TIMES },
]

export const describeGroup = (calls: readonly Call[], isActive: boolean) => {
  const named = new Set(GROUPS.flatMap(group => group.tools))
  const parts = GROUPS.map(group => ({
    ...group,
    n: calls.filter(call => group.tools.includes(call.tool)).length,
  }))
  const other = calls.filter(call => !named.has(call.tool)).length
  const words = [...parts, { doing: 'يستخدم', done: 'استخدم', noun: TOOL, n: other }]
    .filter(part => part.n > 0)
    .map(part => `${isActive ? part.doing : part.done} ${count(part.n, part.noun)}`)
  const failed = calls.filter(call => call.isErrored).length
  const stopped = calls.filter(call => call.isInterrupted && !call.isErrored).length

  if (failed > 0) words.push(`فشلت ${count(failed, FAILED)}`)
  if (stopped > 0) words.push(`أُوقفت ${count(stopped, FAILED)}`)

  return words.join('، ')
}

export const MODES = {
  requesting: 'يتواصل',
  responding: 'يكتب الرد',
  thinking: 'يفكّر',
  'tool-input': 'يجهّز الأداة',
  'tool-use': 'يستخدم أداة',
} as const

const STEP: Record<string, string> = {
  Working: 'يعمل',
  Thinking: 'يفكّر',
  Creating: 'ينشئ',
  Writing: 'يكتب',
  Reading: 'يقرأ',
  Editing: 'يعدّل',
  Updating: 'يحدّث',
  Running: 'يشغّل',
  Searching: 'يبحث',
}

// The desktop says what the step is doing (`Creating notes.md`). A step this
// does not know is left in English: a generic word would hide it.
export const describeStep = (word: string) => {
  const [first = '', ...rest] = word.split(' ')
  const verb = STEP[first]

  if (verb === undefined) return word

  return rest.length === 0 ? verb : `${verb} ${isolate(rest.join(' '))}`
}

const HINTS: [RegExp, string][] = [
  [/^\? for shortcuts$/, '? للاختصارات'],
  [/^(\S+) to interrupt$/, '$1 للإيقاف'],
  [/^(\S+) to cycle$/, '$1 للتبديل'],
  [/^(\S+) to run in background$/, '$1 للتشغيل في الخلفية'],
  [/^accept edits on$/, 'قبول التعديلات مفعّل'],
  [/^plan mode on$/, 'وضع التخطيط مفعّل'],
  [/^auto mode on$/, 'الوضع التلقائي مفعّل'],
  [/^bypass permissions on$/, 'تجاوز الأذونات مفعّل'],
]

const hintPart = (part: string): string | undefined => {
  const [, mark = '', body = '', key] = /^([⏵⏸]*\s*)(.*?)(?:\s+\((.+)\))?$/u.exec(part) ?? []
  const found = HINTS.find(([from]) => from.test(body))

  if (found === undefined) return undefined
  const words = mark + body.replace(found[0], found[1])

  if (key === undefined) return words
  const inner = hintPart(key)

  return inner === undefined ? undefined : `${words} (${inner})`
}

// The whole line or nothing: a half-translated line reads worse than English,
// and a dropped part could be the permission mode.
export const describeHint = (hint: string) => {
  const parts = hint.split(' · ').map(part => hintPart(part.trim()))

  return parts.includes(undefined) ? undefined : parts.join(' · ')
}

export const describeMode = (mode: string) =>
  ({ focus: 'تركيز', 'memory paused': 'الذاكرة متوقفة' })[mode] ?? mode

export const describeAsk = (tool: string, input: unknown) => {
  const doing = VERBS[tool]?.doing ?? OTHER.doing

  return `يطلب Claude إذنك لأنه يريد أن ${doing} ${isolate(targetOf(tool, input))}`
}

export const duration = (ms: number) => {
  const seconds = Math.max(1, Math.round(ms / 1000))
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const parts = [
    hours > 0 && `${hours} س`,
    minutes > 0 && `${minutes} د`,
    seconds % 60 > 0 && `${seconds % 60} ث`,
  ]

  return `استغرق ${parts.filter(Boolean).join(' و')}`
}

export const COMMANDS: Record<string, string> = {
  help: 'المساعدة',
  clear: 'محادثة جديدة',
  compact: 'تلخيص المحادثة',
  config: 'الإعدادات',
  model: 'اختيار النموذج',
  resume: 'متابعة محادثة سابقة',
  cost: 'التكلفة',
  usage: 'الاستخدام',
  context: 'حجم السياق',
  memory: 'الذاكرة',
  permissions: 'الأذونات',
  plugin: 'الإضافات',
  mcp: 'خوادم MCP',
  init: 'تهيئة المشروع',
  login: 'تسجيل الدخول',
  logout: 'تسجيل الخروج',
}

export const PLACEHOLDER = 'جرّب: "اشرح لي هذا المشروع"'
export const HIDE = 'إخفاء التفاصيل'

export const REPLY_IN_ARABIC =
  'The person has turned on an Arabic interface. Write to them in clear Modern Standard Arabic, unless they write in another language or ask for one. Keep code, commands, paths, identifiers and error text exactly as they are, and follow the project\'s own language for code comments, commit messages and files.'
