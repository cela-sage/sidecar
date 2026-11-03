import type { CommandInfo } from 'claude-code'

export interface SessionCommand {
  name: string
  description: string
  source: CommandInfo['source']
  plugin?: string
}

const printed = (name: string, args: string, text: string): string[] => [
  `<command-name>/${name}</command-name>\n<command-message>${name}</command-message>\n<command-args>${args}</command-args>`,
  `<local-command-stdout>${text}</local-command-stdout>`,
]

export const Commands = {
  describe: (list: CommandInfo[]): SessionCommand[] =>
    list.map(({ name, description, source, plugin }) => ({ name, description, source, ...(plugin ? { plugin } : {}) })),

  notRun: (name: string, args: string, error: unknown): string[] => {
    const said = error instanceof Error ? (error.message.split(': ').at(-1) ?? '') : ''
    const reason = said ? `${said.charAt(0).toUpperCase()}${said.slice(1)}` : `/${name} did not run`
    return printed(name, args, reason)
  },

  printed,
}
