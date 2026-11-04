import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import { openDoor, registerAsks } from './asks'
import { Commands } from './commands'
import { registerDelivery } from './delivery'
import { registerEffort } from './effort'
import { registerLogin } from './login'
import { registerPick } from './pick'
import { registerUsage, tellUsage } from './report-usage'
import { registerReview, startReview } from './review/hooks'
import { EMPTY_LEDGER } from './review/ledger'
import type { AgentTurn } from '../types'

const reviewLedger = atom({ plugin: 'sidecar', key: 'review' } as const, EMPTY_LEDGER)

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
// Past the 30 s the CLI waits for a server that is down, and no turn or prompt ever awaits it.
const HEARD_MS = 40_000

let sidecar: Sidecar | undefined
let pointed = 0
let rule: string | undefined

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

export const register: Register = (on, options) => {
  const url = String(options.url ?? 'http://sidecar.localhost:4747').replace(/\/$/, '')
  // Chrome reads the named *.localhost; the mod's own calls take bare localhost, the loopback host it is known to reach.
  const api = url.replace(/^(https?:\/\/)[^/:]+\.localhost\b/, '$1localhost')
  registerReview(on, {
    api,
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
        const argv = ['env', `SIDECAR_URL=${url}`, `CLAUDE_CODE_SESSION_ID=${id}`, 'SIDECAR_TYPED=1', cli, ...args.split(/\s+/).filter(Boolean)]
        const ran = await $.process.run(argv, { timeoutMs: 120_000 }).catch(() => undefined)
        if (!ran) return `The sidecar CLI did not run: ${cli}`
        return [ran.stdout, ran.stderr].map(text => text.trim()).filter(Boolean).join('\n')
      },
      hear: (kind, text, id) =>
        $.process
          .run(['env', `SIDECAR_URL=${url}`, `CLAUDE_CODE_SESSION_ID=${id}`, cli, 'task', '--heard', kind], {
            stdin: text,
            timeoutMs: HEARD_MS,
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
    openDoor($, api)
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

  registerUsage(on, api)

  // The server follows any move by the pid, and this report earns a clear its note and witnesses a hop shorter than a poll.
  on('session.end', async ($, e, next) => {
    if (e.reason === 'clear')
      await $.http
        .fetch(`${api}/api/sessions/${e.sessionId.slice(0, 8)}/clearing`, { method: 'POST' })
        .catch(() => undefined)
    return next(e)
  })

  registerPick(on)
  registerDelivery(on, api)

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

  registerAsks(on, api)
  registerEffort(on)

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
