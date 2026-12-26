export interface ClaudeCommand {
  name: string;
  description: string;
  source: "builtin" | "plugin" | "user" | "mcp";
  plugin?: string;
}

export type CommandSource = ClaudeCommand["source"] | "sidecar";

export type CommandKind = "command" | "skill";

export type CommandScreen = "always";

export interface SessionCommand {
  name: string;
  about: string;
  kind: CommandKind;
  source: CommandSource;
  plugin?: string;
  screen?: CommandScreen;
  aliases?: string[];
  isUnlisted?: true;
  needsWords?: true;
  usedAt?: number;
}
