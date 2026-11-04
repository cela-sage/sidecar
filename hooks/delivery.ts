import { atom, read, update } from 'claude-code'
import type { ConfigSetArgs, EngineInterface, Register } from 'claude-code'

import { answerOf } from './answers'
import { retryBlocked } from './blocked'
import { Commands } from './commands'
import { Control } from './control'
import { whilePicking } from './pick'
import { Relay } from './relay'
import { tellUsage } from './report-usage'
import { receiveReview, stopTurn } from './review/hooks'
import { actOnMcp, stopTask, tellMcpTools } from './sheets'
import { landShell, readyShell } from './shell'
import { tell } from './tell'

type On = Parameters<Register>[0]

// Held by the host rather than the module, since a reload between a delivery and its row resets module variables.
const relayed = atom({ plugin: 'sidecar', key: 'relayed' } as const, [] as string[])
const typed = atom({ plugin: 'sidecar', key: 'typed' } as const, [] as string[])
const spent = (body: string) => (list: string[]): string[] => list.filter((one, at) => at !== list.indexOf(body))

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

export const registerDelivery = (on: On, api: string): void => {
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
      if (name === Commands.MCP_TOOLS || name === Commands.MCP_ACT) {
        void (name === Commands.MCP_TOOLS ? tellMcpTools($, api, args) : actOnMcp($, api, args)).catch(() => undefined)
        return { consumed: 'sidecar mcp' }
      }
      if (name === Commands.TASK_STOP) {
        void stopTask($, api, args).catch(() => undefined)
        return { consumed: 'sidecar task stop' }
      }
      if (name === Commands.BLOCKED_RETRY) {
        void retryBlocked($, api, args).catch(() => undefined)
        return { consumed: 'sidecar blocked retry' }
      }
      if (name === Commands.SHELL_READY || name === Commands.SHELL_LAND) {
        void (name === Commands.SHELL_READY ? readyShell($, api, args) : landShell($, api, args)).catch(() => undefined)
        return { consumed: 'sidecar shell' }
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
    if (Relay.isHis(plugin)) await update($, typed, list => [...list, body])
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
    const said = typeof text === 'string' ? Relay.unframeMidTurn(text) : undefined
    if (!said) return next(e)
    const isSaid = (one: string): boolean => Relay.asFramed(one) === said.words
    const kept = (await read($, relayed)).find(isSaid)
    // Left behind, the entry would take the frame off a stranger's same words at the next idle prompt.
    if (kept) await update($, relayed, spent(kept))
    const his = (await read($, typed)).find(isSaid)
    if (!his) return next(e)
    await update($, typed, spent(his))
    return next({ ...e, message: { ...e.message, content: [{ type: 'text', text: Relay.typedMidTurn(said) }] } })
  })
}
