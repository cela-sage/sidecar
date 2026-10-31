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

const needsTerminal = ({ screen }: Pick<SessionCommand, "screen">, args: string): boolean =>
  screen === "always" || (screen === "bare" && !args);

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

export const SlashCommand = { isName, line, matching, menu, needsTerminal, parse, sidecarOf, tagOf, typing };
