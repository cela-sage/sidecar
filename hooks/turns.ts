import type { EngineInterface, TurnStepChunk } from 'claude-code'

import { tell } from './tell'

interface Count {
  exact: number
  chars: number
}

interface Ledger {
  turnId: string
  startedAt: number
  usdAtStart: number
  own: Count
  agents: Set<string>
  agentsDone: number
}

const CHARS_PER_TOKEN = 4
const TELL_EVERY_MS = 1000

// A background agent can outlast the turn that started it, so its count lives apart from any one turn.
const running = new Map<string, Count>()
let ledger: Ledger | undefined
let told = 0

const tokensOf = ({ exact, chars }: Count): number => exact + Math.ceil(chars / CHARS_PER_TOKEN)

const spent = (): Record<string, number> =>
  Object.fromEntries([...running].map(([id, count]) => [id, tokensOf(count)]))

const agentTokens = ({ agents, agentsDone }: Ledger): number =>
  [...agents].reduce((sum, id) => sum + tokensOf(running.get(id) ?? { exact: 0, chars: 0 }), agentsDone)

const report = (): Record<string, unknown> => ({
  spent: spent(),
  ...(ledger
    ? {
        live: {
          startedAt: ledger.startedAt,
          own: tokensOf(ledger.own),
          agents: ledger.agents.size,
          agentTokens: agentTokens(ledger),
        },
      }
    : {}),
})

const agentCount = (id: string): Count => {
  const held = running.get(id)
  if (held) return held
  const count = { exact: 0, chars: 0 }
  running.set(id, count)
  ledger?.agents.add(id)
  return count
}

const addChunk = (count: Count, chunk: TurnStepChunk): void => {
  if (chunk.kind === 'text' || chunk.kind === 'thinking') count.chars += chunk.text.length
  if (chunk.kind === 'input') count.chars += chunk.json.length
  if (chunk.kind === 'stop') {
    count.exact += chunk.usage?.output_tokens ?? Math.ceil(count.chars / CHARS_PER_TOKEN)
    count.chars = 0
  }
}

async function usdOf($: EngineInterface): Promise<number> {
  return (await $.session.usage()).cost?.usd ?? 0
}

export async function openTurn($: EngineInterface, api: string, turnId: string): Promise<void> {
  const startedAt = await $.clock.now()
  ledger = {
    turnId,
    startedAt,
    usdAtStart: await usdOf($),
    own: { exact: 0, chars: 0 },
    agents: new Set(),
    agentsDone: 0,
  }
  told = startedAt
  void tell($, api, 'turn', report())
}

export async function* countedStep(
  $: EngineInterface,
  api: string,
  { turnId, agentId }: { turnId: string; agentId?: string },
  chunks: AsyncIterable<TurnStepChunk>,
): AsyncGenerator<TurnStepChunk, void> {
  // Claude Code makes one more request after a turn with its own id, which no one asked for and the transcript does not hold.
  const count = agentId ? agentCount(agentId) : turnId === ledger?.turnId ? ledger.own : undefined
  for await (const chunk of chunks) {
    if (count) {
      addChunk(count, chunk)
      const now = await $.clock.now()
      if (now - told >= TELL_EVERY_MS) {
        told = now
        void tell($, api, 'turn', report())
      }
    }
    yield chunk
  }
}

export async function closeTurn(
  $: EngineInterface,
  api: string,
  { turnId, agentId }: { turnId: string; agentId?: string },
): Promise<void> {
  if (agentId) {
    const count = running.get(agentId)
    if (count && ledger?.agents.has(agentId)) ledger.agentsDone += tokensOf(count)
    running.delete(agentId)
    return
  }
  if (turnId !== ledger?.turnId) return
  const usd = (await usdOf($)) - ledger.usdAtStart
  ledger = undefined
  await tell($, api, 'turn', { ...report(), ended: true, ...(usd > 0 ? { usd } : {}) })
}
