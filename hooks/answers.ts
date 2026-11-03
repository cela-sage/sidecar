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

async function status($: EngineInterface): Promise<string> {
  const { version } = await $.session.version()
  const { email, kind } = await $.session.identity()
  return [
    `Version: ${version}`,
    `Model: ${await $.session.model()}`,
    `Account: ${email ?? kind}`,
    `Folder: ${await $.session.cwd()}`,
    `Session: ${await $.session.id()}`,
  ].join('\n')
}

// Function declarations, because the mod validator follows $ past an import into nothing else.
export function answerOf($: EngineInterface, name: string, args: string): Promise<string> | undefined {
  if (name === 'btw' && args) return side($, args)
  if (name === 'add-dir' && !args) return Promise.resolve('Usage: /add-dir <path>')
  if (name === 'status') return status($)
  return USAGE.has(name) ? usage($) : undefined
}
