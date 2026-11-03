import { atom, read, update } from 'claude-code'
import type { ConfigSetArgs, EngineInterface, Register, Settings } from 'claude-code'

import { answerOf } from './answers'
import { Commands } from './commands'
import { Control } from './control'
import { Door } from './door'
import { answerEffort, heldLevel, letGoOfLevel } from './effort'
import { registerLogin } from './login'
import { OWN_FLOW, Permission } from './permission'
import { Question } from './question'
import { Relay } from './relay'
import { receiveReview, registerReview, startReview, stopTurn } from './review/hooks'
import { EMPTY_LEDGER } from './review/ledger'
import { Usage } from './usage'
import type { UsageReport } from './usage'
import type { AgentTurn } from '../types'

const reviewLedger = atom({ plugin: 'sidecar', key: 'review' } as const, EMPTY_LEDGER)
// Held by the host rather than the module, since a reload between a delivery and its row resets module variables.
const relayed = atom({ plugin: 'sidecar', key: 'relayed' } as const, [] as string[])
const typed = atom({ plugin: 'sidecar', key: 'typed' } as const, [] as string[])
const spent = (body: string) => (list: string[]): string[] => list.filter((one, at) => at !== list.indexOf(body))

// Each call takes the live session id, since a /clear moves the process to a new one without a session.start.
type Sidecar = {
  point: (id: string) => Promise<void>
  run: (args: string, id: string) => Promise<string>
  hear: (kind: 'turn' | 'message', text: string, id: string) => Promise<unknown>
  turned: (turn: AgentTurn, id: string) => Promise<void>
}

// A burst of keys points once, and a keystroke never waits on the network.
const POINT_EVERY_MS = 2000
const REPORT_AGAIN_S = 15

let sidecar: Sidecar | undefined
let door: Door | undefined
let pointed = 0
let rule: string | undefined
let isCompacting = false
let picking = 0
// From the file, since $.settings.read misses a put back that follows the engine's own write, so a second pick would save the first.
let heldDefaults: Settings | undefined
// The command's output row lands after its run settles, so this outlasts the pick.
let owesRow = false

const tell = async ($: EngineInterface, api: string, path: string, body: unknown): Promise<void> => {
  const id = await $.session.id()
  await $.http
    .fetch(`${api}/api/sessions/${id.slice(0, 8)}/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    .catch(() => undefined)
}

const defaultsOf = async ($: EngineInterface, api: string): Promise<Settings | undefined> => {
  const id = await $.session.id()
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/defaults`)
  return reply.ok ? (JSON.parse(reply.text) as Settings) : undefined
}

// Claude Code's /model saves the default and cannot run for one session, so what stood before goes back after.
const whilePicking = async <T,>($: EngineInterface, api: string, run: () => Promise<T>): Promise<T> => {
  picking += 1
  heldDefaults ??= await defaultsOf($, api).catch(() => undefined)
  const user = heldDefaults
  owesRow = !!user
  try {
    return await run()
  } finally {
    picking -= 1
    if (!picking) heldDefaults = undefined
    if (user) await tell($, api, 'defaults', user)
  }
}

const tellVerdict = async ($: EngineInterface, api: string, args: string): Promise<void> => {
  const [, id, command = ''] = /^(\S+) ([\s\S]*)$/.exec(args) ?? []
  const verdict = await $.tool.check({ tool: 'Bash', input: { command } }).catch(() => undefined)
  await tell($, api, 'answer', { id, ...verdict })
}

const tellConfig = async ($: EngineInterface, api: string, name: string, args: string): Promise<void> => {
  const [, id, body = ''] = /^(\S+) ?([\s\S]*)$/.exec(args) ?? []
  const list = async () => ({ rows: Commands.configRows(await $.config.list()) })
  const change = () => $.config.set(JSON.parse(body) as ConfigSetArgs)
  const answer = await (name === Commands.CONFIG_LIST ? list() : change()).catch((error: unknown) => ({
    deny: error instanceof Error ? error.message : 'It did not change',
  }))
  await tell($, api, 'answer', { id, ...answer })
}

const tellCommands = async ($: EngineInterface, api: string): Promise<void> =>
  tell($, api, 'commands', Commands.describe(await $.command.list()))

// The server delivers to a process only once its mod has reported, so a first report the server missed while down goes again.
const reportUntilHeard = async ($: EngineInterface, api: string): Promise<void> => {
  const id = await $.session.id()
  const body = JSON.stringify(Commands.describe(await $.command.list()))
  const send = () =>
    $.http
      .fetch(`${api}/api/sessions/${id.slice(0, 8)}/commands`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body,
      })
      .catch(() => undefined)
  while (!(await send()))
    await $.process.run(['sleep', String(REPORT_AGAIN_S)], { timeoutMs: 2000 * REPORT_AGAIN_S }).catch(() => undefined)
}

const tellUsage = async (
  $: EngineInterface,
  api: string,
  {
    breakdown = false,
    compactedFrom,
    compactedTo,
  }: { breakdown?: boolean; compactedFrom?: number; compactedTo?: number } = {},
): Promise<UsageReport> => {
  const figures = await $.session.usage()
  const usage = breakdown || compactedTo || !figures.context.tokens ? await $.session.usage({ breakdown: 'summary' }) : figures
  const report = Usage.describe(usage, { compactedFrom, compactedTo, isCompacting })
  await tell($, api, 'usage', report)
  return report
}

export const register: Register = (on, options) => {
  const url = String(options.url ?? 'http://sidecar.localhost:4747').replace(/\/$/, '')
  // Chrome reads the named *.localhost; the mod's own calls take bare localhost, the loopback host it is known to reach.
  const api = url.replace(/^(https?:\/\/)[^/:]+\.localhost\b/, '$1localhost')
  registerReview(on, {
    answered: async (id, answer) => sidecar?.hear('turn', answer, id),
    turned: async (id, turn) => sidecar?.turned(turn, id),
  })
  registerLogin(on, api)

  on('session.start', async ($, e, next) => {
    const id = await $.session.id()
    const home = (await $.env.get('HOME')) ?? ''
    const cli = `${$.plugin.root}/bin/sidecar`
    sidecar = {
      point: async id => {
        await $.http
          .fetch(`${api}/api/follow`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ key: id.slice(0, 8), source: 'prompt' }),
          })
          .catch(() => undefined)
      },
      // The session id is what the CLI reads inside a session, so /sidecar <args> is exactly `sidecar <args>` run here.
      run: async (args, id) => {
        const argv = ['env', `SIDECAR_URL=${url}`, `CLAUDE_CODE_SESSION_ID=${id}`, cli, ...args.split(/\s+/).filter(Boolean)]
        const ran = await $.process.run(argv, { timeoutMs: 120_000 }).catch(() => undefined)
        if (!ran) return `The sidecar CLI did not run: ${cli}`
        return [ran.stdout, ran.stderr].map(text => text.trim()).filter(Boolean).join('\n')
      },
      hear: (kind, text, id) =>
        $.process
          .run(['env', `SIDECAR_URL=${url}`, `CLAUDE_CODE_SESSION_ID=${id}`, cli, 'task', '--heard', kind], {
            stdin: text,
            timeoutMs: 20_000,
          })
          .catch(() => undefined),
      turned: async (turn, id) => {
        await $.http
          .fetch(`${api}/api/sessions/${id.slice(0, 8)}/agents`, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify(turn),
          })
          .catch(() => undefined)
      },
    }
    door = Door.create(api, {
      id: () => $.session.id(),
      fetch: (url, init) => $.http.fetch(url, init),
      rest: async ms => void (await $.process.run(['sleep', String(ms / 1000)], { timeoutMs: 2 * ms })),
    })
    await $.command.register({
      name: 'sidecar',
      description: 'The sidecar CLI: bare opens the sidecar on this conversation, starting it when it is down',
      argumentHint: '[open|comments|task|status|start|stop|restart|setup|uninstall|import|help]',
    })
    await startReview({
      cwd: e.cwd,
      sessionId: id,
      port: {
        ledger: { get: () => read($, reviewLedger), update: change => update($, reviewLedger, change) },
        read: path => $.fs.read(path),
        write: (path, text) => $.fs.write(path, text),
        exists: path => $.fs.exists(path),
        run: (argv, init) => $.process.run(argv, init),
        now: () => $.clock.now(),
        home: async () => home,
        tell: text => $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } }),
        toast: text => $.ui.toast(text),
      },
    })
    if (e.isInteractive) {
      void reportUntilHeard($, api).catch(() => undefined)
      void tellUsage($, api).catch(() => undefined)
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    void tellUsage($, api).catch(() => undefined)
    return next(e)
  })

  // The engine measures nothing after a compaction until the next response, so the sizes come from the compaction itself.
  on('session.compact', async ($, e, next) => {
    if (e.trigger === 'precompute' || e.agentId) return next(e)
    isCompacting = true
    const begun = await tellUsage($, api).catch(() => undefined)
    let compacted: Awaited<ReturnType<typeof next>> | undefined
    try {
      compacted = await next(e)
      return compacted
    } finally {
      isCompacting = false
      const compactedTo = compacted?.skip ? undefined : compacted?.tokensAfter
      await tellUsage($, api, { compactedFrom: begun?.context.tokens, compactedTo }).catch(() => undefined)
    }
  })

  // The server follows any move by the pid, and this report earns a clear its note and witnesses a hop shorter than a poll.
  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear')
      await $.http
        .fetch(`${api}/api/sessions/${e.sessionId.slice(0, 8)}/clearing`, { method: 'POST' })
        .catch(() => undefined)
    return next(e)
  })

  // The sidecar's popover already warned about the re-read, and Claude Code's own confirm would wait in a terminal nobody has open.
  on('classic.PreModelSwitch', async ($, e, next) => {
    const answer = await next(e)
    return picking && !answer.block && !answer.permissionDecision ? { ...answer, permissionDecision: 'allow' } : answer
  })
  on('session.append', { door: 'command' }, async ($, e, next) => {
    const said = e.message.content.some(block => block.type === 'text' && Commands.forThisSession(block.text) !== block.text)
    if (!owesRow || !said) return next(e)
    owesRow = false
    const content = e.message.content.map(block =>
      block.type === 'text' ? { ...block, text: Commands.forThisSession(block.text) } : block,
    )
    return next({ ...e, message: { ...e.message, content } })
  })

  // A delivery from the sidecar lands as the user's own words, or runs here as Stop, a model or a Review button Claude never sees.
  on('session.receive', async ($, e, next) => {
    const body = Relay.unwrap(e.text)
    if (!body) return next(e)
    const control = Control.parse(body)
    if (control?.do === 'stop') {
      await stopTurn($)
      return { consumed: 'sidecar stop' }
    }
    if (control?.do === 'model') {
      void whilePicking($, api, () => $.command.run({ command: 'model', args: control.model })).catch(() =>
        $.ui.toast(`The sidecar could not switch to ${control.model}`),
      )
      return { consumed: 'sidecar model' }
    }
    if (control?.do === 'command') {
      const { name, args } = control
      if (name === Commands.RULE_CHECK) {
        void tellVerdict($, api, args).catch(() => undefined)
        return { consumed: 'sidecar rule check' }
      }
      if (name === Commands.CONFIG_LIST || name === Commands.CONFIG_SET) {
        void tellConfig($, api, name, args).catch(() => undefined)
        return { consumed: 'sidecar config' }
      }
      const print = async (rows: string[]): Promise<void> => {
        for (const text of rows) await $.session.append({ message: { type: 'system', content: [{ type: 'text', text }] } })
      }
      const run = async (): Promise<unknown> => {
        const said = await answerOf($, { api, name, args })
        return said ? print(Commands.printed(name, args, said)) : $.command.run({ command: name, args })
      }
      void (Commands.isPick(name, args) ? whilePicking($, api, run) : run())
        .catch((error: unknown) => print(Commands.notRun(name, args, error)))
        .catch(() => $.ui.toast(`The sidecar could not run /${name}`))
      return { consumed: 'sidecar command' }
    }
    if (control?.do === 'tell') {
      await $.session.append({ message: { type: 'user', content: [{ type: 'text', text: control.text }] } })
      return { consumed: 'sidecar tell' }
    }
    if (control?.do === 'commands') {
      await tellCommands($, api)
      return { consumed: 'sidecar commands' }
    }
    if (control?.do === 'breakdown') {
      await tellUsage($, api, { breakdown: true })
      return { consumed: 'sidecar breakdown' }
    }
    if (await receiveReview({ text: body, sessionId: () => $.session.id() })) return { consumed: 'sidecar review action' }
    await update($, relayed, list => [...list, body])
    const plugin = e.origin.kind === 'peer' ? e.origin.plugin : undefined
    if (plugin === Relay.PAGE) await update($, typed, list => [...list, body])
    void tell($, api, 'landed', { text: body, ...(plugin ? { plugin } : {}) }).catch(() => undefined)
    return next({ ...e, text: body })
  })

  // Claude Code frames the delivery as another session's only when it stores the row, after session.receive.
  on('session.append', { door: 'prompt', origin: { kind: 'peer' } }, async ($, e, next) => {
    const [block, ...rest] = e.message.content
    const text = block?.type === 'text' && !rest.length ? block.text : undefined
    const body = typeof text === 'string' ? Relay.unframe(text) : undefined
    if (!body || !(await read($, relayed)).includes(body)) return next(e)
    await update($, relayed, spent(body))
    await update($, typed, spent(body))
    return next({ ...e, message: { ...e.message, content: [{ type: 'text', text: body }] } })
  })

  // During a turn the frame comes by this door instead, whose origin no longer says who sent it, so what session.receive saw decides.
  on('session.append', { door: 'delivery', origin: { kind: 'peer' } }, async ($, e, next) => {
    const [block, ...rest] = e.message.content
    const text = block?.type === 'text' && !rest.length ? block.text : undefined
    const body = typeof text === 'string' ? Relay.unframeMidTurn(text) : undefined
    if (!body) return next(e)
    // Left behind, the entry would take the frame off a stranger's same words at the next idle prompt.
    await update($, relayed, spent(body))
    if (!(await read($, typed)).includes(body)) return next(e)
    await update($, typed, spent(body))
    return next({ ...e, message: { ...e.message, content: [{ type: 'text', text: Relay.typedMidTurn(body) }] } })
  })

  // Only what the user typed at this prompt, since a relayed message reads the same and may be another lead's.
  on('prompt.submit', async ($, e, next) => {
    const own = e.origin.kind === 'composer' || e.origin.kind === 'bridge'
    if (sidecar && own && !e.command && !e.isMeta && e.text.trim()) {
      const { hear } = sidecar
      void $.session.id().then(id => hear('message', e.text, id))
    }
    return next(e)
  })

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    rule ??= (await $.fs.read(`${$.plugin.root}/rules/sidecar.md`).catch(() => ''))
      .trim()
      .replaceAll('{{cli}}', `${$.plugin.root}/bin/sidecar`)
    if (!rule) return composed
    return { sections: [...composed.sections, { id: 'sidecar:rule', text: rule, scope: 'session' }] }
  })

  on('tool.call', { tool: 'AskUserQuestion' }, async ($, e, next) => {
    if (!e.tool_use_id || !door) return next(e)
    const opened = await door.open({ ref: e.tool_use_id, questions: e.questions, signal: next.signal })
    const raced = await Question.race(next(e), opened.port)
    opened.close()
    if (raced.from === 'dialog') return raced.result
    if (raced.from === 'gone') return { deny: 'The question was dismissed.' }
    return { result: { questions: e.questions, answers: raced.answers } }
  })

  // The engine runs this beside the terminal's dialog and ignores it once the dialog is answered, so it only waits.
  on('classic.PermissionRequest', async ($, e, next) => {
    if (!door || OWN_FLOW.has(e.tool_name)) return next(e)
    const beneath = await next(e)
    if (beneath.decision) return beneath
    const answered = new AbortController()
    next.signal.addEventListener('abort', () => answered.abort(), { once: true })
    const forget = Permission.wait(e, () => answered.abort())
    const opened = await door.open({
      ref: `permission-${crypto.randomUUID()}`,
      questions: [Permission.askOf(e)],
      signal: answered.signal,
    })
    const answers = await Question.hear(opened.port)
    opened.close()
    forget()
    return answers ? { decision: Permission.decide(e, answers) } : beneath
  })

  on('classic.PostToolUse', async ($, e, next) => {
    Permission.ran(e)
    return next(e)
  })

  on('classic.PostToolUseFailure', async ($, e, next) => {
    Permission.ran(e)
    return next(e)
  })

  on('classic.Stop', async ($, e, next) => {
    Permission.turnEnded()
    return next(e)
  })

  // A subagent keeps its own level, and a model without effort carries none to rewrite.
  on('turn.step', async function* ($, e, next) {
    const level = e.effort && !e.agentId ? await heldLevel($) : undefined
    yield* next(level ? { ...e, effort: level } : e)
  })

  // A bare /effort in the terminal draws Claude Code's own dialog, whose pick a held level would silently override.
  on('command.run', { command: 'effort' }, async ($, e, next) => {
    const said = await answerEffort($, e.args)
    if (said) return { text: said }
    if (!e.args) await letGoOfLevel($)
    return next(e)
  })

  on('command.run', { command: 'sidecar' }, async ($, e) => ({
    text: sidecar ? await sidecar.run(e.args, await $.session.id()) :'The sidecar mod is still starting, try again in a moment.',
  }))

  on('prompt.edit', async ($, e, next) => {
    const now = await $.clock.now()
    if (sidecar && now - pointed >= POINT_EVERY_MS) {
      pointed = now
      const { point } = sidecar
      void $.session.id().then(point)
    }
    return next(e)
  })
}
