import type { SessionCommand } from "../types/command.ts";

export interface CommandCall {
  name: string;
  args: string;
}

const NAME = /^[A-Za-z0-9][\w:.-]{0,63}$/;
// A path never matches: a "/" always follows the token there, never whitespace or end.
const COMMAND = /^\/([^\s/]+)(?:\s+([\s\S]*))?$/;

const parse = (text: string): CommandCall | undefined => {
  const [, name = "", args = ""] = COMMAND.exec(text.trim()) ?? [];
  return NAME.test(name) ? { name, args: args.trim() } : undefined;
};

const line = ({ name, args }: CommandCall): string => `/${name}${args ? ` ${args}` : ""}`;

const isName = (name: string): boolean => NAME.test(name);

// The engine flags none of these, so they are listed by hand from the commands reference and the engine's `local-jsx` kind.
const ALWAYS = new Set([
  "add-dir",
  "advisor",
  "artifacts",
  "auto-mode-setup",
  "btw",
  "bug",
  "cd",
  "context",
  "copy",
  "design-login",
  "diff",
  "feedback",
  "help",
  "hooks",
  "ide",
  "install-github-app",
  "keybindings",
  "login",
  "logout",
  "memory",
  "mobile",
  "permissions",
  "powerup",
  "privacy-settings",
  "pro-trial-expired",
  "rate-limit-options",
  "release-notes",
  "remote-env",
  "rewind",
  "sandbox",
  "scroll-speed",
  "setup-bedrock",
  "setup-vertex",
  "skill-doctor",
  "skills",
  "status",
  "tasks",
  "teleport",
  "theme",
  "usage",
  "workflows",
]);
const BARE = new Set(["autocompact", "config", "effort", "export", "fast", "goal", "mcp", "model", "plugin", "resume"]);

// The engine lists a command under one name only, though it runs by any of these.
const ALIASES: Partial<Record<string, string[]>> = {
  config: ["settings"],
  permissions: ["allowed-tools"],
  resume: ["continue"],
  rewind: ["checkpoint", "undo"],
  tasks: ["bashes"],
  usage: ["cost", "stats"],
};

const screenOf = (name: string): SessionCommand["screen"] => {
  if (ALWAYS.has(name)) return "always";
  return BARE.has(name) ? "bare" : undefined;
};

// Stamped here rather than by the mod, so a session started on an older mod reads the same list as a new one.
const described = (list: SessionCommand[]): SessionCommand[] =>
  list.map(({ name, description, source, plugin }) => {
    const screen = source === "builtin" ? screenOf(name) : undefined;
    const aliases = source === "builtin" ? ALIASES[name] : undefined;
    return {
      name,
      description,
      source,
      ...(plugin ? { plugin } : {}),
      ...(screen ? { screen } : {}),
      ...(aliases ? { aliases } : {}),
    };
  });

const needsTerminal = ({ screen }: Pick<SessionCommand, "screen">, args: string): boolean =>
  screen === "always" || (screen === "bare" && !args);

// A login is the machine's, not one conversation's, so any conversation can run it.
const ACCOUNT = new Set(["login", "logout", "design-login"]);

const isAccountWide = (name: string): boolean => ACCOUNT.has(name);

// Claude Code ignores /logout inside a background session, so it runs as its own CLI in a shell.
const CLI: Partial<Record<string, string[]>> = { logout: ["auth", "logout"] };

const cliOf = ({ name }: Pick<CommandCall, "name">): string[] | undefined =>
  Object.hasOwn(CLI, name) ? CLI[name] : undefined;

const tagOf = ({ source, plugin }: Pick<SessionCommand, "source" | "plugin">): string | undefined => {
  if (source === "builtin") return undefined;
  return source === "plugin" ? (plugin ?? source) : source;
};

const TYPING = /^\/([^\s/]*)$/;

const typing = (text: string): { query: string } | undefined => {
  const hit = TYPING.exec(text);
  return hit ? { query: hit[1] ?? "" } : undefined;
};

const MATCHES_MAX = 30;

const matching = (list: SessionCommand[], query: string): SessionCommand[] => {
  const needle = query.toLowerCase();
  const names = list.filter((one) => one.name.toLowerCase().includes(needle));
  const starts = names.filter((one) => one.name.toLowerCase().startsWith(needle));
  return [...starts, ...names.filter((one) => !starts.includes(one))].slice(0, MATCHES_MAX);
};

const SIDECAR = {
  spawn: "Start an agent here: /spawn [opus|sl] <prompt>",
  offline: "Take an agent offline: /offline @name",
  online: "Bring an agent back online: /online @name",
  invite: "Make an agent a guest of this channel, keeping its own workstream: /invite @name",
  uninvite: "Take a guest out of this channel: /uninvite @name",
} as const;

export type SidecarName = keyof typeof SIDECAR;

export interface SidecarCall {
  name: SidecarName;
  args: string;
}

const isClaudes = (claude: SessionCommand[], name: string): boolean =>
  claude.some((one) => one.name === name || one.aliases?.includes(name));

const isOurs = (name: string): name is SidecarName => Object.hasOwn(SIDECAR, name);

// A name Claude Code lists stays Claude Code's, so a sidecar command never shadows one.
const sidecarOf = (claude: SessionCommand[], { name, args }: CommandCall): SidecarCall | undefined =>
  isOurs(name) && !isClaudes(claude, name) ? { name, args } : undefined;

const menu = (claude: SessionCommand[]): SessionCommand[] => [
  ...claude,
  ...Object.entries(SIDECAR).flatMap(([name, description]) =>
    isClaudes(claude, name) ? [] : [{ name, description, source: "sidecar" as const }],
  ),
];

export const SlashCommand = {
  cliOf,
  described,
  isAccountWide,
  isName,
  line,
  matching,
  menu,
  needsTerminal,
  parse,
  sidecarOf,
  tagOf,
  typing,
};
