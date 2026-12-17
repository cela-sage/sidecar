import type { CommandInfo, ConfigRow } from "claude-code";

export interface SessionCommand {
  name: string;
  description: string;
  source: CommandInfo["source"];
  plugin?: string;
}

const printed = ({ name, args, text }: { name: string; args: string; text: string }): string[] => [
  `<command-name>/${name}</command-name>\n<command-message>${name}</command-message>\n<command-args>${args}</command-args>`,
  `<local-command-stdout>${text}</local-command-stdout>`,
];

const SAVED_MODEL = " and saved as your default for new sessions";

export const Commands = {
  describe: (list: CommandInfo[]): SessionCommand[] =>
    list.map(({ name, description, source, plugin }) => ({ name, description, source, ...(plugin ? { plugin } : {}) })),

  forThisSession: (text: string): string => text.replace(SAVED_MODEL, " for this session only"),

  configRows: (rows: ConfigRow[]): Omit<ConfigRow, "provider">[] => rows.map(({ provider: _owner, ...row }) => row),

  MCP_ACT: "sidecar-mcp-act",
  MCP_TOOLS: "sidecar-mcp-tools",
  TASK_STOP: "sidecar-task-stop",
  CONFIG_LIST: "sidecar-config-list",
  CONFIG_SET: "sidecar-config-set",
  BLOCKED_RETRY: "sidecar-blocked-retry",
  RULE_CHECK: "sidecar-rule-check",
  SHELL_LAND: "sidecar-shell-land",
  SHELL_READY: "sidecar-shell-ready",

  isPick: (name: string, args: string): boolean => name === "model" && !!args,

  notRun: ({ name, args, error }: { name: string; args: string; error: unknown }): string[] => {
    const said = error instanceof Error ? (error.message.split(": ").at(-1) ?? "") : "";
    const reason = said ? `${said.charAt(0).toUpperCase()}${said.slice(1)}` : `/${name} did not run`;
    return printed({ name, args, text: reason });
  },

  printed,
};
