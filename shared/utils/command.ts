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

const needsTerminal = ({ screen }: Pick<SessionCommand, "screen">): boolean => screen === "always";

// A login is the machine's, not one conversation's, so any conversation can run it.
const ACCOUNT = new Set(["login", "logout", "design-login"]);

const isAccountWide = (name: string): boolean => ACCOUNT.has(name);

const TYPING = /^\/([^\s/]*)$/;

const typing = (text: string): { query: string } | undefined => {
  const hit = TYPING.exec(text);
  return hit ? { query: hit[1] ?? "" } : undefined;
};

/** A whole command or the start of one, where a path is neither. */
const isCall = (text: string): boolean => !!typing(text) || !!parse(text);

const SIDECAR = {
  spawn: { about: "Start an agent with a prompt", needsWords: true },
  offline: { about: "Put an @agent to sleep", needsWords: true },
  online: { about: "Wake an @agent up", needsWords: true },
  invite: { about: "Bring an @agent into this channel", needsWords: true },
  uninvite: { about: "Take an @agent out of this channel", needsWords: true },
  respawn: { about: "Start an agent again with an empty context" },
} as const satisfies Record<string, Pick<SessionCommand, "about" | "needsWords">>;

export type SidecarName = keyof typeof SIDECAR;

export interface SidecarCall {
  name: SidecarName;
  args: string;
}

const isClaudes = (listed: SessionCommand[], name: string): boolean =>
  listed.some((one) => one.source !== "sidecar" && (one.name === name || one.aliases?.includes(name)));

const isOurs = (name: string): name is SidecarName => Object.hasOwn(SIDECAR, name);

// Claude Code ships some of its own commands as plugins of its own, such as /diff in cc-plugin-diff.
const isEngines = ({ source, plugin }: Pick<SessionCommand, "source" | "plugin">): boolean =>
  source === "builtin" || !!plugin?.startsWith("cc-plugin-");

// A name Claude Code lists stays Claude Code's, so a Sidecar command never shadows one.
const sidecarOf = (claude: SessionCommand[], { name, args }: CommandCall): SidecarCall | undefined =>
  isOurs(name) && !isClaudes(claude, name) ? { name, args } : undefined;

/** A conversation's list with Sidecar's own commands in it, also before Claude Code has given one. */
const menu = (listed: SessionCommand[]): SessionCommand[] => [
  ...listed,
  ...Object.entries(SIDECAR).flatMap(([name, own]) =>
    listed.some((one) => one.name === name) || isClaudes(listed, name)
      ? []
      : [{ name, ...own, kind: "command" as const, source: "sidecar" as const }],
  ),
];

export const SlashCommand = {
  isAccountWide,
  isCall,
  isEngines,
  isName,
  line,
  menu,
  needsTerminal,
  parse,
  sidecarOf,
  typing,
};
