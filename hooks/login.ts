import type { EngineInterface, Register, Timer } from 'claude-code'

type On = Parameters<Register>[0]

const CHECK_EVERY_MS = 3000

const isSignedIn = ($: EngineInterface): Promise<boolean> => $.session.authorize().then(Boolean, () => true)

const tell = async ($: EngineInterface, api: string, method: 'POST' | 'DELETE'): Promise<void> => {
  const key = await $.session.id().then(id => id.slice(0, 8), () => undefined)
  if (key) await $.http.fetch(`${api}/api/logins/${key}`, { method }).catch(() => undefined)
}

// Claude Code reads a new login on the next message but never runs the failed one again, so the ask waits here for it.
export const registerLogin = (on: On, api: string): void => {
  let asked: string | undefined
  let failed: string | undefined
  let waiting: Timer | undefined

  const settle = (): boolean => {
    const was = !!waiting
    waiting?.cancel()
    waiting = undefined
    failed = undefined
    return was
  }

  on('prompt.submit', { text: /\S/ }, async ($, e, next) => {
    if (!e.command && !e.isMeta) asked = e.text
    return next(e)
  })

  // The engine hands this turn no text, so a turn that failed while no login is held is the one that asked for it.
  on('turn.complete', { reason: 'error' }, async ($, e, next) => {
    if (e.agentId || !asked || (await isSignedIn($))) return next(e)
    failed = asked
    void tell($, api, 'POST')
    waiting ??= $.clock.every(CHECK_EVERY_MS, () => {
      void isSignedIn($).then(async isIn => {
        const ask = failed
        if (!waiting) return
        if (!isIn) return tell($, api, 'POST')
        settle()
        void tell($, api, 'DELETE')
        if (ask) await $.prompt.submit({ text: ask, asUser: true })
      })
    })
    return next(e)
  })

  on('turn.complete', { reason: 'answer' }, async ($, e, next) => {
    if (!e.agentId && settle()) void tell($, api, 'DELETE')
    return next(e)
  })
}
