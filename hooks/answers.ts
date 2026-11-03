import type { EngineInterface } from 'claude-code'

import { Usage } from './usage'

const USAGE = new Set(['usage', 'cost', 'stats'])

async function side($: EngineInterface, question: string): Promise<string> {
  const reply = await $.model.fork({
    prompt: `A side question, which leaves the task in hand as it is. Answer it in a few sentences.\n\n${question}`,
  })
  return reply.isAnswered ? reply.text : `No answer: ${reply.reason}`
}

async function usage($: EngineInterface): Promise<string> {
  return Usage.printed(await $.session.usage(), await $.clock.now())
}

// Function declarations, because the mod validator follows $ past an import into nothing else.
export function answerOf($: EngineInterface, name: string, args: string): Promise<string> | undefined {
  if (name === 'btw' && args) return side($, args)
  return USAGE.has(name) ? usage($) : undefined
}
