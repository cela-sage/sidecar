import { expect, mock, test } from 'claude-code/testing'
import type { Engine, TestBody } from 'claude-code/testing'

import { Commands } from '../hooks/commands'
import { Control } from '../hooks/control'
import { Relay } from '../hooks/relay'
import { Usage } from '../hooks/usage'

type On = Parameters<TestBody>[1]

const answerStore = (on: On): void => {
  const stored = new Map<string, unknown>()
  on('store.get', (_, e) => ({ value: stored.get(e.key) }))
  on('store.set', (_, e) => {
    stored.set(e.key, e.value)
    return { value: undefined }
  })
  on('store.delete', (_, e) => {
    stored.delete(e.key)
    return { value: undefined }
  })
}

const said = '“You need python3 and jq” · in README.md — can we use node?'
const teammate = 'a real teammate asking for help'
const framed = (body: string) =>
  `Another Claude session sent a message:\n${body}\n\nThis came from another Claude session — not typed by your user, but very likely working on their behalf.`

test('a sidecar delivery comes out as only what the user wrote, and anything else is left alone', () => {
  expect(Relay.unwrap(`[[sidecar]]\n${said}`)).toBe(said)
  expect(Relay.unwrap(`[[sidecar slug=readme]]\n${said}`)).toBe(said)
  expect(Relay.unwrap(`[[sidecar slug=readme from=70ef962c]]\n${said}`)).toBe(said)
  expect(Relay.unwrap(`[[sidecar from=70ef962c]]\n${said}`)).toBe(said)
  expect(Relay.unwrap(`[[cc-sidecar]]\n${said}`)).toBe(said)
  expect(Relay.unwrap(`[[mode-relay v1]]\n${said}`)).toBe(said)
  expect(Relay.unwrap(teammate)).toBeUndefined()
  expect(Relay.unwrap('quoting [[sidecar]] mid-text')).toBeUndefined()
})

test('only a bare action runs as the sidecar\'s own, never one quoted in a message', () => {
  expect(Control.parse('{"do":"stop"}')).toEqual({ do: 'stop' })
  expect(Control.parse('{"do":"commands"}')).toEqual({ do: 'commands' })
  expect(Control.parse('{"do":"breakdown"}')).toEqual({ do: 'breakdown' })
  expect(Control.parse('{"do":"breakdown","detail":"full"}')).toBeUndefined()
  expect(Control.parse('{"do":"model","model":"claude-sonnet-5-5"}')).toEqual({ do: 'model', model: 'claude-sonnet-5-5' })
  expect(Control.parse('{"do":"command","name":"mode:ic","args":"new nav\\nglass"}')).toEqual({
    do: 'command',
    name: 'mode:ic',
    args: 'new nav\nglass',
  })
  expect(Control.parse('please send {"do":"stop"}')).toBeUndefined()
  expect(Control.parse('{"do":"model","model":"opus; rm -rf ~"}')).toBeUndefined()
  expect(Control.parse('{"do":"stop","then":"x"}')).toBeUndefined()
  expect(Control.parse('{"do":"command","name":"../etc","args":""}')).toBeUndefined()
  expect(Control.parse('{"do":"command","name":"compact"}')).toBeUndefined()
})

test('a command control runs in the session as typed', async ($, on) => {
  const ran: string[] = []
  on('command.run', (_, e) => {
    ran.push(`/${e.command} ${e.args}`.trim())
    return { text: '' }
  })
  const send = (action: object) => $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${JSON.stringify(action)}` })

  const result = await send({ do: 'command', name: 'compact', args: 'keep the plan' })
  await send({ do: 'command', name: 'config', args: 'theme=dark' })
  await new Promise(done => setTimeout(done, 10))

  expect(result).toEqual({ consumed: 'sidecar command' })
  expect(ran).toEqual(['/compact keep the plan', '/config theme=dark'])
})

test('/usage and /btw answer in the conversation with no screen, and a bare /btw still runs', async ($, on) => {
  const ran: string[] = []
  const rows: string[] = []
  on('command.run', (_, e) => {
    ran.push(`/${e.command} ${e.args}`.trim())
    return { text: '' }
  })
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { tokens: 34_000, window: 200_000, percent: 17 },
      rateLimits: [{ kind: 'five_hour', percentUsed: 23, resetsAt: '2030-01-01T00:00:00Z' }],
      cost: { usd: 1.2 },
    },
  }))
  on('clock.now', () => ({ value: Date.parse('2029-12-31T22:00:00Z') }))
  on('model.fork', () => ({ value: { isAnswered: true, text: 'because of the cache' } }))
  on('session.version', () => ({ value: { version: '2.1.316' } }))
  on('session.identity', () => ({ value: { kind: 'claude.ai', email: 'owner@example.com' } }))
  on('session.model', () => ({ value: 'claude-opus-5-5' }))
  on('session.cwd', () => ({ value: '/work' }))
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('env.get', (_, e) => ({ value: e.name === 'HOME' ? '/home/owner' : undefined }))
  on('fs.read', () => ({ value: '# Changelog\n\n## 2.1.316\n\n- Added a thing\n\n## 2.1.314\n\n- Older thing\n' }))
  on('fs.exists', () => ({ value: true }))
  on('settings.read', () => ({ value: {} }))
  on('http.fetch', () => ({ value: { status: 200, ok: true, headers: {}, text: '{"condition":"ship it"}' } }))
  on('session.append', (_, e, next) => {
    for (const block of e.message.content) if (block.type === 'text') rows.push(block.text)
    return next(e)
  })
  const send = async (action: object) => {
    await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${JSON.stringify(action)}` })
    await new Promise(done => setTimeout(done, 10))
  }

  await send({ do: 'command', name: 'usage', args: '' })
  await send({ do: 'command', name: 'btw', args: 'why is it slow?' })
  await send({ do: 'command', name: 'btw', args: '' })
  await send({ do: 'command', name: 'status', args: '' })
  await send({ do: 'command', name: 'add-dir', args: '' })
  await send({ do: 'command', name: 'add-dir', args: '/elsewhere' })
  await send({ do: 'command', name: 'release-notes', args: '' })
  await send({ do: 'command', name: 'keybindings', args: '' })
  await send({ do: 'command', name: 'fast', args: '' })
  await send({ do: 'command', name: 'fast', args: 'on' })
  await send({ do: 'command', name: 'goal', args: '' })
  await send({ do: 'command', name: 'autocompact', args: '' })

  expect(ran).toEqual(['/btw', '/add-dir /elsewhere', '/fast on'])
  expect(rows.join('\n')).toContain('- Added a thing')
  expect(rows.join('\n')).not.toContain('- Older thing')
  expect(rows.join('\n')).toContain('Keyboard shortcuts: /home/owner/.claude/keybindings.json')
  expect(rows.join('\n')).toContain('Fast mode is off. /fast on turns it on.')
  expect(rows.join('\n')).toContain('Goal active: ship it')
  expect(rows.join('\n')).toContain('Auto-compact window: auto')
  expect(rows.join('\n')).toContain('Account: owner@example.com')
  expect(rows.join('\n')).toContain('Usage: /add-dir <path>')
  expect(rows.join('\n')).toContain('5-hour limit: 23%, resets in 2h 0m')
  expect(rows.join('\n')).toContain('This session: $1.20')
  expect(rows.join('\n')).toContain('<command-args>why is it slow?</command-args>')
  expect(rows.join('\n')).toContain('<local-command-stdout>because of the cache</local-command-stdout>')
})

test('a model asked for in the sidecar skips the switch confirm, and a /model typed in the terminal still gets it', async ($, on) => {
  const SWITCH = { from_model: 'claude-opus-5-5', to_model: 'claude-sonnet-5-5', source: 'command' }
  const answers: unknown[] = []
  let beneath = {}
  on('classic.PreModelSwitch', () => beneath)
  on('command.run', async (_, e) => {
    answers.push(await $.classic.PreModelSwitch(SWITCH))
    return { text: e.command }
  })
  const send = async (action: object) => {
    await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${JSON.stringify(action)}` })
    await new Promise(done => setTimeout(done, 10))
  }

  await send({ do: 'model', model: 'claude-sonnet-5-5' })
  await send({ do: 'command', name: 'model', args: 'sonnet' })
  await send({ do: 'command', name: 'model', args: '' })
  await send({ do: 'command', name: 'compact', args: '' })
  beneath = { permissionDecision: 'ask', permissionDecisionReason: 'over budget' }
  await send({ do: 'model', model: 'claude-sonnet-5-5' })
  beneath = {}

  expect(answers).toEqual([
    { permissionDecision: 'allow' },
    { permissionDecision: 'allow' },
    {},
    {},
    { permissionDecision: 'ask', permissionDecisionReason: 'over budget' },
  ])
  expect(await $.classic.PreModelSwitch(SWITCH)).toEqual({})
})

test('a pick puts the default back once the switch is done, and a /model typed in the terminal keeps what it saved', async ($, on) => {
  const order: string[] = []
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('settings.read', () => ({ value: { model: 'the engine holds a stale read' } }))
  on('command.run', () => {
    order.push('switched')
    return { text: '' }
  })
  on('http.fetch', (_, e) => {
    if (e.init?.method === 'POST') order.push(`${new URL(e.url).pathname} ${e.init?.body}`)
    return { value: { status: 200, ok: true, headers: {}, text: '{"model":"claude-opus-5-5"}' } }
  })

  await $.session.receive({ origin: { kind: 'peer' }, text: '[[sidecar]]\n{"do":"model","model":"claude-sonnet-5-5"}' })
  await new Promise(done => setTimeout(done, 10))
  await $.command.run({ command: 'model', args: 'claude-haiku-5-5' })

  expect(order).toEqual(['switched', '/api/sessions/abcdef01/defaults {"model":"claude-opus-5-5"}', 'switched'])
})

test('an effort pick is held by the mod and runs no /effort, and only what names no level goes to the command', async ($, on) => {
  const ran: string[] = []
  answerStore(on)
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('command.run', (_, e) => {
    ran.push(`ran ${e.args}`)
    return { text: '' }
  })
  const session = mock.session(on)
  const send = async (args: string) => {
    await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${JSON.stringify({ do: 'command', name: 'effort', args })}` })
    await new Promise(done => setTimeout(done, 10))
  }

  await send('status')
  await send('low')
  await send('status')
  await send('auto')
  await send('status')

  expect(ran).toEqual(['ran status', 'ran status'])
  const said = JSON.stringify(session.appended())
  expect(said).toContain('Effort set to low for this session only')
  expect(said).toContain('Effort level: low, for this session only')
  expect(said).toContain('Effort back to your default for this session')
})

test('/effort typed in the terminal takes the same path, and a bare one lets go of the level for its dialog', async ($, on) => {
  const ran: string[] = []
  answerStore(on)
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('command.run', (_, e) => {
    ran.push(`ran ${e.args}`)
    return { text: 'the engine' }
  })

  expect(await $.command.run({ command: 'effort', args: 'max' })).toMatchObject({ text: 'Effort set to max for this session only' })
  expect(await $.command.run({ command: 'effort', args: 'status' })).toMatchObject({ text: 'Effort level: max, for this session only' })
  await $.command.run({ command: 'effort', args: '' })
  expect(await $.command.run({ command: 'effort', args: 'status' })).toMatchObject({ text: 'the engine' })
  expect(ran).toEqual(['ran ', 'ran status'])
})

test('a config list and a config change reach the engine and tell the answer, with no row and no message', async ($, on) => {
  const posted: unknown[] = []
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('config.set', (_, e) => (e.key === 'theme' ? { deny: 'not that one' } : { value: e.value }))
  on('http.fetch', (_, e) => {
    posted.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 200, ok: true, headers: {}, text: '{}' } }
  })
  const session = mock.session(on)
  const send = async (name: string, args: string) => {
    await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${JSON.stringify({ do: 'command', name, args })}` })
    await new Promise(done => setTimeout(done, 10))
  }

  await send(Commands.CONFIG_SET, 'id-1 {"key":"verbose","value":true}')
  await send(Commands.CONFIG_SET, 'id-2 {"key":"theme","value":"light"}')

  expect(posted).toEqual([
    { id: 'id-1', value: true },
    { id: 'id-2', deny: 'not that one' },
  ])
  expect(session.appended()).toEqual([])
})

test('a model pick still skips the switch confirm when another pick behind it ends first', async ($, on) => {
  const SWITCH = { from_model: 'claude-opus-5-5', to_model: 'claude-sonnet-4-6', source: 'command' }
  const answers: unknown[] = []
  let open = () => {}
  const held = new Promise<void>(done => {
    open = done
  })
  let reads = 0
  const putBack: string[] = []
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('classic.PreModelSwitch', () => ({}))
  on('command.run', async (_, e) => {
    if (e.args === SWITCH.to_model) {
      await held
      answers.push(await $.classic.PreModelSwitch(SWITCH))
    }
    return { text: '' }
  })
  on('http.fetch', (_, e) => {
    if (e.init?.method === 'POST') putBack.push(String(e.init.body))
    else reads += 1
    return { value: { status: 200, ok: true, headers: {}, text: `{"model":"read ${reads}"}` } }
  })
  const send = async (name: string, args: string) => {
    await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${JSON.stringify({ do: 'command', name, args })}` })
    await new Promise(done => setTimeout(done, 10))
  }

  await send('model', SWITCH.to_model)
  await send('model', 'claude-haiku-5-5')
  open()
  await new Promise(done => setTimeout(done, 10))

  expect(answers).toEqual([{ permissionDecision: 'allow' }])
  expect(reads).toBe(1)
  expect(putBack).toEqual(['{"model":"read 1"}', '{"model":"read 1"}'])
})

test('a delivery tells the sidecar which plugin marked it, so a note shows as a note before its row lands', async ($, on) => {
  const posted: unknown[] = []
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('http.fetch', (_, e) => {
    if (new URL(e.url).pathname.endsWith('/landed')) posted.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 200, ok: true, headers: {}, text: '{}' } }
  })
  on('session.receive', ($, e) => ({ text: e.text }))

  await $.session.receive({ origin: { kind: 'peer', plugin: 'sidecar-channel' }, text: '[[sidecar]]\na note' })
  await $.session.receive({ origin: { kind: 'peer' }, text: '[[sidecar]]\ntyped' })
  await new Promise(done => setTimeout(done, 10))

  expect(posted).toEqual([{ text: 'a note', plugin: 'sidecar-channel' }, { text: 'typed' }])
})

test('what Claude Code says about the save reads as this session only', () => {
  expect(Commands.forThisSession('Set model to Sonnet 5.5 and saved as your default for new sessions')).toBe(
    'Set model to Sonnet 5.5 for this session only',
  )
  expect(Commands.forThisSession('Kept effort level as high')).toBe('Kept effort level as high')
})

test('a rule check asks the engine, runs nothing and tells the verdict, with no row and no message', async ($, on) => {
  const posted: { path: string; body: unknown }[] = []
  const checked: unknown[] = []
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('tool.check', (_, e) => {
    checked.push(e)
    return { decision: 'ask', reason: 'not granted', rule: 'Bash(git push:*)' }
  })
  on('command.run', () => {
    throw new Error('a rule check ran a command')
  })
  on('http.fetch', (_, e) => {
    posted.push({ path: new URL(e.url).pathname, body: JSON.parse(String(e.init?.body)) })
    return { value: { status: 200, ok: true, headers: {}, text: '{}' } }
  })
  const session = mock.session(on)

  const told = await $.session.receive({
    origin: { kind: 'peer' },
    text: `[[sidecar]]\n${JSON.stringify({ do: 'command', name: Commands.RULE_CHECK, args: 'id-1 git push origin main' })}`,
  })
  await new Promise(done => setTimeout(done, 10))

  expect(told).toEqual({ consumed: 'sidecar rule check' })
  expect(checked).toMatchObject([{ tool: 'Bash', input: { command: 'git push origin main' } }])
  expect(posted).toEqual([
    {
      path: '/api/sessions/abcdef01/answer',
      body: { id: 'id-1', decision: 'ask', reason: 'not granted', rule: 'Bash(git push:*)' },
    },
  ])
  expect(session.appended()).toEqual([])
})

test('a /clear tells the sidecar before the session switches, and a tell lands as a row Claude reads', async ($, on) => {
  const posted: string[] = []
  on('session.receive', ($, e) => ({ text: e.text }))
  on('session.end', ($, e) => ({ sessionId: e.sessionId }))
  on('http.fetch', (_, e) => {
    posted.push(`${e.init?.method} ${new URL(e.url).pathname}`)
    return { value: { status: 200, ok: true, headers: {}, text: '{"held":true}' } }
  })
  const session = mock.session(on)
  const id = 'abcdef01-1111-2222-3333-444444444444'

  await $.session.end({ reason: 'clear', sessionId: id, resume: { id } })
  await $.session.end({ reason: 'resume', sessionId: id, resume: { id } })
  const told = await $.session.receive({ origin: { kind: 'peer' }, text: '[[sidecar]]\n{"do":"tell","text":"You are still Eva."}' })

  expect(posted).toEqual(['POST /api/sessions/abcdef01/clearing'])
  expect(told).toEqual({ consumed: 'sidecar tell' })
  expect(session.appended().map(stored => stored.message.content)).toEqual([[{ type: 'text', text: 'You are still Eva.' }]])
})

test('a command the session refuses is written as the terminal would have, with the engine\'s reason', () => {
  const refusal = new Error('sidecar: $.command.run: no command named /foo in this session')
  expect(Commands.notRun('foo', 'bar', refusal)).toEqual([
    '<command-name>/foo</command-name>\n<command-message>foo</command-message>\n<command-args>bar</command-args>',
    '<local-command-stdout>No command named /foo in this session</local-command-stdout>',
  ])
  expect(Commands.notRun('foo', '', 'down')[1]).toBe('<local-command-stdout>/foo did not run</local-command-stdout>')
})

test('a commands control tells the sidecar what the session can run', async ($, on) => {
  const posted: { url: string; body: unknown }[] = []
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('command.list', () => ({
    value: [
      { name: 'compact', description: 'Free up context', source: 'builtin' },
      { name: 'status', description: 'Open the Settings interface', source: 'builtin' },
      { name: 'model', description: 'Switch the AI model', source: 'builtin' },
      { name: 'usage', description: 'Show session cost', source: 'builtin' },
      { name: 'mode:ic', description: 'The all-rounder, alone', source: 'plugin', plugin: 'mode' },
    ],
  }))
  on('http.fetch', (_, e) => {
    posted.push({ url: e.url, body: JSON.parse(String(e.init?.body)) })
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })

  await $.session.receive({ origin: { kind: 'peer' }, text: '[[sidecar]]\n{"do":"commands"}' })

  expect(posted).toEqual([
    {
      url: 'http://localhost:4747/api/sessions/abcdef01/commands',
      body: [
        { name: 'compact', description: 'Free up context', source: 'builtin' },
        { name: 'status', description: 'Open the Settings interface', source: 'builtin' },
        { name: 'model', description: 'Switch the AI model', source: 'builtin' },
        { name: 'usage', description: 'Show session cost', source: 'builtin' },
        { name: 'mode:ic', description: 'The all-rounder, alone', source: 'plugin', plugin: 'mode' },
      ],
    },
  ])
})

type Start = Omit<Parameters<Engine['session']['start']>[0], 'cwd'>

const commandsPosted = async ($: Engine, on: On, start: Start) => {
  const posted: string[] = []
  mock.clock(on)
  mock.env(on, { HOME: '/home' })
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'sidecar' } }))
  on('command.list', () => ({ value: [{ name: 'compact', description: 'Free up context', source: 'builtin' }] }))
  on('http.fetch', (_, e) => {
    const path = new URL(e.url).pathname
    if (e.init?.method === 'POST' && path.endsWith('/commands')) posted.push(`${path} ${String(e.init.body)}`)
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })

  await $.session.start({ cwd: '/r', ...start })
  await new Promise(done => setTimeout(done, 10))
  return posted
}

test('a session with a person at its prompt tells the sidecar what it can run as it starts, before anyone asks', async ($, on) => {
  expect(await commandsPosted($, on, { surface: 'terminal', isInteractive: true })).toEqual([
    '/api/sessions/abcdef01/commands [{"name":"compact","description":"Free up context","source":"builtin"}]',
  ])
})

test('a -p run tells the sidecar nothing as it starts, so its narrower list never stands in for a conversation', async ($, on) => {
  expect(await commandsPosted($, on, { surface: null, isInteractive: false })).toEqual([])
})

const row = (name: string, tokens: number, kind: 'used' | 'free' | 'buffer' = 'used') => ({
  name,
  tokens,
  kind,
  color: 'inactive',
  isDeferred: false,
})

const breakdown = {
  categories: [
    row('System prompt', 6000),
    row('System tools', 9000),
    row('MCP tools', 5000),
    row('Memory files', 3000),
    row('Messages', 40_000),
    row('Free space', 130_000, 'free'),
    row('Autocompact buffer', 7000, 'buffer'),
  ],
  totalTokens: 63_000,
  rawMaxTokens: 200_000,
  percentage: 32,
  model: 'claude-opus-5-5',
  autoCompactThreshold: 190_000,
}

const usageTold = async ($: Engine, on: On, context: { tokens?: number; percent?: number }) => {
  const posted: unknown[] = []
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('session.usage', (_, e) => ({
    value: {
      startedAt: 0,
      rateLimits: [{ kind: 'five_hour', percentUsed: 42, resetsAt: '2026-01-01T14:20:00Z' }],
      context: { window: 200_000, ...context, ...(e.breakdown ? { breakdown } : {}) },
    },
  }))
  on('http.fetch', (_, e) => {
    if (new URL(e.url).pathname.endsWith('/usage')) posted.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })
  await $.session.measure({ context: { window: 200_000, ...context }, rateLimits: [], changed: ['context'] })
  await new Promise(done => setTimeout(done, 10))
  return posted
}

test('a measure tells the sidecar the window and the plan', async ($, on) => {
  const plan = [{ kind: 'five_hour', percentUsed: 42, resetsAt: '2026-01-01T14:20:00Z' }]
  expect(await usageTold($, on, { tokens: 124_000, percent: 62 })).toEqual([
    { context: { window: 200_000, tokens: 124_000, percent: 62 }, rateLimits: plan },
  ])
})

test('a window just compacted tells the sidecar its estimate, folded into the rows the popover draws', async ($, on) => {
  const [report] = await usageTold($, on, {})
  expect(report).toEqual({
    context: { window: 200_000, tokens: 63_000, percent: 32 },
    rateLimits: [{ kind: 'five_hour', percentUsed: 42, resetsAt: '2026-01-01T14:20:00Z' }],
    breakdown: {
      model: 'claude-opus-5-5',
      parts: [
        { label: 'Messages', tokens: 40_000 },
        { label: 'Memory files', tokens: 3000 },
        { label: 'Tools', tokens: 14_000 },
        { label: 'System', tokens: 6000 },
      ],
      autoCompactPercent: 95,
    },
  })
})

test('a breakdown control tells the sidecar the window broken down, though the figures were measured', async ($, on) => {
  const posted: { breakdown?: { parts: unknown[] } }[] = []
  on('session.receive', ($, e) => ({ text: e.text }))
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('session.usage', (_, e) => ({
    value: {
      startedAt: 0,
      rateLimits: [],
      context: { window: 200_000, tokens: 124_000, percent: 62, ...(e.breakdown ? { breakdown } : {}) },
    },
  }))
  on('http.fetch', (_, e) => {
    if (new URL(e.url).pathname.endsWith('/usage')) posted.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 204, ok: true, headers: {}, text: '' } }
  })

  const result = await $.session.receive({ origin: { kind: 'peer' }, text: '[[sidecar]]\n{"do":"breakdown"}' })

  expect(result).toEqual({ consumed: 'sidecar breakdown' })
  expect(posted.map(one => one.breakdown?.parts.length)).toEqual([4])
})

test('a compaction in flight is flagged, and the size it ended at gets back what the compaction does not count', () => {
  const usage = { startedAt: 0, rateLimits: [], context: { window: 200_000, tokens: 106_000, breakdown } }

  expect(Usage.describe(usage, { isCompacting: true }).isCompacting).toBe(true)
  const ended = Usage.describe(usage, { compactedFrom: 106_000, compactedTo: 20_000 })
  expect(ended.context).toEqual({ window: 200_000, tokens: 43_000, percent: 22 })
  expect(ended.compaction).toEqual({ before: 106_000, after: 43_000 })
  expect(ended.breakdown).toBeUndefined()
  expect(Usage.describe(usage, { compactedTo: 20_000 }).compaction).toBeUndefined()
})

test("a specialist's turn tells the sidecar it works, then idles or went offline, and the main loop's tells nothing", async ($, on) => {
  const posted: unknown[] = []
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home' })
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'sidecar' } }))
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('http.fetch', (_, e) => {
    if (new URL(e.url).pathname === '/api/sessions/abcdef01/agents') posted.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 200, ok: true, headers: {}, text: '' } }
  })
  const end = { answer: '', durationMs: 1, isAborted: false }

  await $.session.start({ cwd: '/r', surface: null, isInteractive: false })
  await $.turn.start({ text: '', turnId: 'main' })
  await $.turn.start({ text: 'patch the window', turnId: 't1', agentId: 'awindow-hier-1' })
  await $.turn.complete({ ...end, turnId: 't1', agentId: 'awindow-hier-1', reason: 'answer' })
  await $.turn.complete({ ...end, turnId: 't2', agentId: 'atree-cast-2', reason: 'aborted', isAborted: true })
  await $.turn.complete({ ...end, turnId: 'main', reason: 'answer' })
  await clock.settle()

  expect(posted).toEqual([
    { id: 'awindow-hier-1', state: 'working' },
    { id: 'awindow-hier-1', state: 'idle' },
    { id: 'atree-cast-2', state: 'offline' },
  ])
})

test("the main loop's turn tells the sidecar it runs and then that it stopped, and a specialist's tells no turn", async ($, on) => {
  const posted: { turn?: boolean; at: number }[] = []
  const clock = mock.clock(on)
  mock.env(on, { HOME: '/home' })
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'sidecar' } }))
  on('turn.start', ($, e) => ({ turnId: e.turnId }))
  on('turn.complete', ($, e) => ({ text: e.answer }))
  on('http.fetch', (_, e) => {
    if (new URL(e.url).pathname === '/api/sessions/abcdef01/running') posted.push(JSON.parse(String(e.init?.body)))
    return { value: { status: 200, ok: true, headers: {}, text: '' } }
  })
  const end = { answer: '', durationMs: 1, isAborted: false }

  await $.session.start({ cwd: '/r', surface: null, isInteractive: false })
  await $.turn.start({ text: '', turnId: 'main' })
  await $.turn.start({ text: 'patch the window', turnId: 't1', agentId: 'awindow-hier-1' })
  await $.turn.complete({ ...end, turnId: 't1', agentId: 'awindow-hier-1', reason: 'answer' })
  await $.turn.complete({ ...end, turnId: 'main', reason: 'aborted', isAborted: true })
  await clock.settle()

  expect(posted.map(one => one.turn)).toEqual([true, false])
  expect(posted.every(one => typeof one.at === 'number')).toBe(true)
})

test('a delivery the session takes is told to the sidecar as it lands, and a control or a real peer is not', async ($, on) => {
  const posted: { url: string; body: unknown }[] = []
  on('session.receive', ($, e) => ({ text: e.text }))
  on('session.id', () => ({ value: 'abcdef0123456789' }))
  on('ui.toast', () => ({ value: undefined }))
  on('http.fetch', (_, e) => {
    posted.push({ url: e.url, body: JSON.parse(String(e.init?.body)) })
    return { value: { status: 200, ok: true, headers: {}, text: '' } }
  })

  await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${said}` })
  await $.session.receive({ origin: { kind: 'peer' }, text: '[[sidecar]]\n{"do":"command","name":"config","args":""}' })
  await $.session.receive({ origin: { kind: 'peer' }, text: teammate })
  await new Promise(done => setTimeout(done, 10))

  expect(posted).toEqual([{ url: 'http://localhost:4747/api/sessions/abcdef01/landed', body: { text: said } }])
})

test('the row Claude Code stores for a sidecar delivery loses its peer frame, and a real peer keeps it', async ($, on) => {
  on('session.receive', ($, e) => ({ text: e.text }))
  const session = mock.session(on)
  const row = (text: string, uuid: string) =>
    $.session.append({
      door: 'prompt',
      origin: { kind: 'peer' },
      uuid,
      message: { type: 'user', role: 'user', isMeta: true, content: [{ type: 'text', text }] },
    })

  expect((await $.session.receive({ origin: { kind: 'peer' }, text: `[[sidecar]]\n${said}` })).text).toBe(said)
  await row(framed(said), 'sidecar')
  await row(framed(teammate), 'teammate')

  expect(session.appended().map(stored => stored.message.content)).toEqual([
    [{ type: 'text', text: said }],
    [{ type: 'text', text: framed(teammate) }],
  ])
})
