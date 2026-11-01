import type { EngineInterface, Register, Timer } from 'claude-code'

type On = Parameters<Register>[0]

const CHECK_EVERY_MS = 3000

const isSignedIn = ($: EngineInterface): Promise<boolean> => $.session.authorize().then(Boolean, () => true)

// Claude Code reads a new login on the next message but never runs the failed one again, so the ask waits here for it.
export const registerLogin = (on: On): void => {
  let asked: string | undefined
  let failed: string | undefined
  let waiting: Timer | undefined

  const settle = (): void => {
    waiting?.cancel()
    waiting = undefined
    failed = undefined
  }

  on('prompt.submit', { text: /\S/ }, async ($, e, next) => {
    if (!e.command && !e.isMeta) asked = e.text
    return next(e)
  })

  // The engine hands this turn no text, so a turn that failed while no login is held is the one that asked for it.
  on('turn.complete', { reason: 'error' }, async ($, e, next) => {
    if (e.agentId || !asked || (await isSignedIn($))) return next(e)
    failed = asked
    waiting ??= $.clock.every(CHECK_EVERY_MS, () => {
      void isSignedIn($).then(async isIn => {
        const ask = failed
        if (!isIn || !waiting) return
        settle()
        if (ask) await $.prompt.submit({ text: ask, asUser: true })
      })
    })
    return next(e)
  })

  on('turn.complete', { reason: 'answer' }, async ($, e, next) => {
    if (!e.agentId) settle()
    return next(e)
  })
}
