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

const LEVEL = /^(low|medium|high|xhigh|max|auto)$/
const SAVED_MODEL = ' and saved as your default for new sessions'
const SET_EFFORT = /(?:Set effort level|Effort level set) to (\S+)(?: \([^)]*\))?(?:: [^<]*)?/

export const Commands = {
  describe: (list: CommandInfo[]): SessionCommand[] =>
    list.map(({ name, description, source, plugin }) => ({ name, description, source, ...(plugin ? { plugin } : {}) })),

  forThisSession: (text: string): string =>
    text.replace(SAVED_MODEL, ' for this session only').replace(SET_EFFORT, 'Effort set to $1 for this session only'),

  RULE_CHECK: 'sidecar-rule-check',

  isPick: (name: string, args: string): boolean => (name === 'model' && !!args) || (name === 'effort' && LEVEL.test(args)),

  notRun: (name: string, args: string, error: unknown): string[] => {
    const said = error instanceof Error ? (error.message.split(': ').at(-1) ?? '') : ''
    const reason = said ? `${said.charAt(0).toUpperCase()}${said.slice(1)}` : `/${name} did not run`
    return printed(name, args, reason)
  },

  printed,
}
