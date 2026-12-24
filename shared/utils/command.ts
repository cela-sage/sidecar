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
  "advisor",
  "auto-mode-setup",
  "design-login",
  "ide",
  "install-github-app",
  "mobile",
  "powerup",
  "privacy-settings",
  "pro-trial-expired",
  "rate-limit-options",
  "remote-env",
  "rewind",
  "sandbox",
  "scroll-speed",
  "setup-bedrock",
  "setup-vertex",
  "skill-doctor",
  "teleport",
]);

// The engine lists a command under one name only, though it runs by any of these.
const ALIASES: Partial<Record<string, string[]>> = {
  config: ["settings"],
  permissions: ["allowed-tools"],
  resume: ["continue"],
  rewind: ["checkpoint", "undo"],
  tasks: ["bashes"],
  usage: ["cost", "stats"],
};

// Claude Code's own words name the state of the session that listed them, which goes stale or is a neighbour's.
const STATELESS: Partial<Record<string, string>> = {
  model: "Switch model",
  sandbox: "Limit what commands can reach",
};

const screenOf = (name: string): SessionCommand["screen"] => (ALWAYS.has(name) ? "always" : undefined);

// Stamped here rather than by the mod, so a session started on an older mod reads the same list as a new one.
const described = (list: SessionCommand[]): SessionCommand[] =>
  list.map(({ name, description, source, plugin }) => {
    const screen = source === "builtin" ? screenOf(name) : undefined;
    const aliases = source === "builtin" ? ALIASES[name] : undefined;
    const says = source === "builtin" ? STATELESS[name] : undefined;
    return {
      name,
      description: says ?? description,
      source,
      ...(plugin ? { plugin } : {}),
      ...(screen ? { screen } : {}),
      ...(aliases ? { aliases } : {}),
    };
  });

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

const MATCHES_MAX = 30;

// The best match leads: the exact name, then names that start with what is typed, then names that hold it, each by name.
const matching = (list: SessionCommand[], query: string): SessionCommand[] => {
  const needle = query.toLowerCase();
  if (!needle) return list.slice(0, MATCHES_MAX);
  const rank = ({ name }: SessionCommand): number => {
    const lower = name.toLowerCase();
    if (lower === needle) return 0;
    return lower.startsWith(needle) ? 1 : 2;
  };
  return list
    .filter((one) => one.name.toLowerCase().includes(needle))
    .toSorted((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
    .slice(0, MATCHES_MAX);
};

const SIDECAR = {
  spawn: "Start an agent here: /spawn [opus|sl|al] <prompt>",
  offline: "Put an agent to sleep: /offline @name",
  online: "Wake an agent up: /online @name",
  invite: "Make an agent a guest of this channel, keeping its own workstream: /invite @name",
  uninvite: "Take a guest out of this channel: /uninvite @name",
  respawn: "Clear an agent's context in a new process, keeping who it is: /respawn [@name]",
} as const;

export type SidecarName = keyof typeof SIDECAR;

export interface SidecarCall {
  name: SidecarName;
  args: string;
}

const isClaudes = (claude: SessionCommand[], name: string): boolean =>
  claude.some((one) => one.name === name || one.aliases?.includes(name));

const isOurs = (name: string): name is SidecarName => Object.hasOwn(SIDECAR, name);

// Claude Code ships some of its own commands as plugins of its own, such as /diff in cc-plugin-diff.
const isEngines = ({ source, plugin }: Pick<SessionCommand, "source" | "plugin">): boolean =>
  source === "builtin" || !!plugin?.startsWith("cc-plugin-");

// A name Claude Code lists stays Claude Code's, so a Sidecar command never shadows one.
const sidecarOf = (claude: SessionCommand[], { name, args }: CommandCall): SidecarCall | undefined =>
  isOurs(name) && !isClaudes(claude, name) ? { name, args } : undefined;

const menu = (claude: SessionCommand[]): SessionCommand[] => [
  ...claude,
  ...Object.entries(SIDECAR).flatMap(([name, description]) =>
    isClaudes(claude, name) ? [] : [{ name, description, source: "sidecar" as const }],
  ),
];

export const SlashCommand = {
  described,
  isAccountWide,
  isCall,
  isEngines,
  isName,
  line,
  matching,
  menu,
  needsTerminal,
  parse,
  sidecarOf,
  typing,
};
