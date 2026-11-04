import type { EngineInterface } from 'claude-code'

import { tell } from './tell'

export type BlockedNews =
  | { kind: 'denied'; tool: string; input: unknown; reason: string }
  | { kind: 'ran'; tool: string; input: unknown; error?: string }
  | { kind: 'settled' }

const DENIED = 'Permission for this action was denied'

const fieldOf = (input: unknown, name: string): string | undefined => {
  const value = typeof input === 'object' && input ? (input as Record<string, unknown>)[name] : undefined
  return typeof value === 'string' ? value : undefined
}

const commandOf = (tool: string, input: unknown): string =>
  (tool === 'Bash' ? fieldOf(input, 'command') : undefined) ?? `${tool} ${JSON.stringify(input)}`

// A command that failed still ran, and only a refusal leaves its row standing.
export async function tellBlocked($: EngineInterface, api: string, news: BlockedNews): Promise<void> {
  if (news.kind === 'settled') return tell($, api, 'blocked/settled', {})
  const command = commandOf(news.tool, news.input)
  if (news.kind === 'denied') {
    const what = fieldOf(news.input, 'description') ?? command
    return tell($, api, 'blocked', { what, command, reason: news.reason })
  }
  if (!news.error?.includes(DENIED)) await tell($, api, 'blocked/ran', { command })
}

export async function retryBlocked($: EngineInterface, words: string): Promise<void> {
  void $.prompt.submit({ text: words, asUser: true })
}
