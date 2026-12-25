/** A command as Claude Code lists it, whose description is a skill's whole brief to Claude. */
export interface ClaudeCommand {
  name: string;
  description: string;
  source: "builtin" | "plugin" | "user" | "mcp";
  plugin?: string;
}

export type CommandSource = ClaudeCommand["source"] | "sidecar";

export type CommandKind = "command" | "skill";

// `always` draws a screen only the terminal can show, `bare` does so only when typed without arguments.
export type CommandScreen = "always";

export interface SessionCommand {
  name: string;
  /** What it does or whose it is, in a few words. */
  about: string;
  kind: CommandKind;
  source: CommandSource;
  plugin?: string;
  screen?: CommandScreen;
  aliases?: string[];
  /** It runs once typed in full, and no list offers it. */
  isUnlisted?: true;
  /** It does nothing until words follow it. */
  needsWords?: true;
  usedAt?: number;
}
