import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import { tell } from './tell'

export type BlockedNews =
  | { kind: 'denied'; tool: string; input: unknown; reason: string }
  | { kind: 'ran'; tool: string; input: unknown; error?: string }

const DENIED = 'Permission for this action was denied'

const retrying = atom({ plugin: 'sidecar', key: 'retrying' } as const, false)

const fieldOf = (input: unknown, name: string): string | undefined => {
  const value = typeof input === 'object' && input ? (input as Record<string, unknown>)[name] : undefined
  return typeof value === 'string' ? value : undefined
}

const commandOf = (tool: string, input: unknown): string =>
  (tool === 'Bash' ? fieldOf(input, 'command') : undefined) ?? `${tool} ${JSON.stringify(input)}`

// A command that failed still ran, and only a refusal leaves its row standing.
export async function tellBlocked($: EngineInterface, api: string, news: BlockedNews): Promise<void> {
  const command = commandOf(news.tool, news.input)
  if (news.kind === 'denied') {
    const what = fieldOf(news.input, 'description') ?? command
    return tell($, api, 'blocked', { what, command, reason: news.reason })
  }
  if (!news.error?.includes(DENIED)) await tell($, api, 'blocked/ran', { command })
}

export async function retryBlocked($: EngineInterface, words: string): Promise<void> {
  await update($, retrying, () => true)
  void $.prompt.submit({ text: words, asUser: true })
}

export async function settleBlocked($: EngineInterface, api: string): Promise<void> {
  if (!(await read($, retrying))) return
  await update($, retrying, () => false)
  await tell($, api, 'blocked/settled', {})
}
