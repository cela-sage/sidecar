import { isDeepStrictEqual } from "node:util";
import { maxBy, upperFirst } from "es-toolkit";
import z from "zod";
import { Documents } from "../db/documents.ts";
import * as Events from "../db/events.ts";
import type { ClaudeCommand, SessionCommand } from "../../shared/types/command.ts";
import type { Moved } from "../../shared/types/conversation/status.ts";
import { SlashCommand } from "../../shared/utils/command.ts";
import { filled } from "../../shared/utils/filled.ts";
import { cwdOf } from "./file/tree.ts";
import { deliver } from "./conversation/reach/inbox.ts";
import { Moves } from "./conversation/list/move.ts";

const List = z.array(
  z.object({
    name: z.string().min(1),
    description: z.string(),
    source: z.enum(["builtin", "plugin", "user", "mcp"]),
    plugin: z.string().optional(),
  }),
) satisfies z.ZodType<ClaudeCommand[]>;

const Held = z.object({ at: z.number(), cwd: z.string().optional(), list: List });
type Held = z.infer<typeof Held>;

const KIND = "commands";
const USED = "commands-used";
const USED_KEY = "all";
const UsedAt = z.record(z.string(), z.number());

// The engine flags none of these, so they are listed by hand from the commands reference and the engine's `local-jsx` kind.
const TERMINAL_SCREENS = new Set([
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

// What serves a terminal, an account page or a session's own process, which means nothing in a chat.
const UNLISTED = new Set([
  "background",
  "chrome",
  "color",
  "design-login",
  "desktop",
  "exit",
  "focus",
  "heapdump",
  "ide",
  "install-slack-app",
  "keybindings",
  "mobile",
  "powerup",
  "privacy-settings",
  "pro-trial-expired",
  "rate-limit-options",
  "remote-control",
  "remote-env",
  "restart",
  "scroll-speed",
  "setup-bedrock",
  "setup-vertex",
  "statusline",
  "stop",
  "teleport",
  "terminal-setup",
  "tui",
  "vim",
  "voice",
]);

// The engine lists a command under one name only, though it runs by any of these.
const ALIASES: Partial<Record<string, string[]>> = {
  clear: ["new", "reset"],
  config: ["settings"],
  permissions: ["allowed-tools"],
  resume: ["continue"],
  rewind: ["checkpoint", "undo"],
  tasks: ["bashes"],
  usage: ["cost", "stats"],
};

const NEEDS_WORDS = new Set(["add-dir", "btw", "cd", "subtask"]);

// Claude Code writes its own for a terminal, and names the state of the session that listed them, which goes stale.
const ABOUT: Partial<Record<string, string>> = {
  "add-dir": "Let it use another folder",
  advisor: "Have a second model advise it",
  artifacts: "Open its pages",
  autocompact: "When it compacts by itself",
  branch: "Go on in a copy of this chat",
  btw: "Ask something on the side",
  bug: "Report a problem",
  cd: "Move it to another folder",
  changelog: "What is new in Claude Code",
  clear: "Start over with an empty context",
  compact: "Make room and keep a summary",
  config: "Its settings",
  context: "What fills the context",
  copy: "Copy the last answer",
  diff: "What it changed",
  effort: "How hard it thinks",
  export: "Save this chat as text",
  fast: "Faster answers from the same model",
  feedback: "Tell Anthropic what you think",
  fork: "Run a copy of this chat beside it",
  goal: "Keep it going until something is true",
  help: "Every command",
  hooks: "What runs around its steps",
  init: "Write a CLAUDE.md for this project",
  insights: "A report on how you use Claude Code",
  "install-github-app": "Set up Claude on GitHub",
  login: "Sign in",
  logout: "Sign out",
  mcp: "The tools it is connected to",
  memory: "What it reads at the start",
  model: "Switch model",
  "output-style": "How it writes",
  permissions: "What it may do without asking",
  plan: "Have it plan before it changes anything",
  plugin: "Add and remove plugins",
  recap: "This chat in one line",
  "release-notes": "What is new in Claude Code",
  "reload-plugins": "Load the plugins again",
  "reload-skills": "Load the skills again",
  rename: "Name this chat",
  resume: "Open a past chat",
  rewind: "Go back to an earlier point",
  sandbox: "Limit what commands can reach",
  "security-review": "Look for security holes in the changes",
  "skill-doctor": "What each skill costs",
  skills: "The skills it has",
  status: "Version, model and account",
  subtask: "Hand a task to a subagent",
  tasks: "What runs in the background",
  theme: "Light or dark",
  usage: "Limits, cost and context",
  workflows: "Its workflows",
};

// Claude Code describes a command for a person in one short line, and a skill for Claude at length.
const SKILL_FROM = 100;
const OWNER = /^(?:mcp__(.+?)__|([^:]+):)/;

const ownerOf = ({ name, plugin, source }: ClaudeCommand): string => {
  if (source === "builtin") return "Claude Code";
  if (source === "user") return "Yours";
  const [, server, prefix = "Plugin"] = OWNER.exec(name) ?? [];
  const owner = (plugin ?? server ?? prefix).replace(/^claude_ai_/, "").replace(/[-_]+/g, " ");
  return upperFirst(owner);
};

const told = (one: ClaudeCommand): SessionCommand => {
  const { description, name, plugin, source } = one;
  const own = SlashCommand.isEngines(one);
  const about = own ? ABOUT[name] : undefined;
  const isSkill = !own || (!about && description.length > SKILL_FROM);
  const aliases = own ? ALIASES[name] : undefined;
  return {
    about: about ?? (isSkill ? ownerOf(one) : description),
    kind: isSkill ? "skill" : "command",
    name,
    source,
    ...filled({ plugin }),
    ...(source === "builtin" && TERMINAL_SCREENS.has(name) ? { screen: "always" as const } : {}),
    ...filled({ aliases }),
    ...((own && UNLISTED.has(name)) || name.startsWith("__") ? { isUnlisted: true as const } : {}),
    ...(own && NEEDS_WORDS.has(name) ? { needsWords: true as const } : {}),
  };
};

const read = (key: string): Held | undefined => Documents.get({ kind: KIND, key, schema: Held });

const everyHeld = (): Held[] => Documents.all(KIND, Held).map(({ value }) => value);

const save = (key: string, held: { at: number; cwd?: string; list: ClaudeCommand[] }): void =>
  Documents.put({ kind: KIND, key, value: held, at: held.at });

const newest = (all: Held[]): Held | undefined => maxBy(all, ({ at }) => at);

// A session that never answered, one older than the mod's answer or asleep, gets what its neighbours know.
const kept = (key: string): ClaudeCommand[] => {
  const own = read(key);
  if (own) return own.list;
  const all = everyHeld();
  const cwd = cwdOf(key);
  return (newest(all.filter((one) => cwd && one.cwd === cwd)) ?? newest(all))?.list ?? [];
};

const usedAt = (): Partial<Record<string, number>> =>
  Documents.get({ kind: USED, key: USED_KEY, schema: UsedAt }) ?? {};

const held = (key: string): SessionCommand[] => {
  const used = usedAt();
  return SlashCommand.menu(kept(key).map(told)).map((one) => {
    const at = used[one.name];
    return at ? { ...one, usedAt: at } : one;
  });
};

const canonical = (name: string): string =>
  Object.entries(ALIASES).find(([, aliases]) => aliases?.includes(name))?.[0] ?? name;

/** Every conversation offers first what the user ran last, wherever they ran it. */
const use = (name: string): void => {
  Documents.put({ kind: USED, key: USED_KEY, value: { ...usedAt(), [canonical(name)]: Date.now() } });
  Events.publish({ topic: "commands.changed", data: {} });
};

// A mod from before 0.48.0 hands the ask to Claude as words, so only a session that has given a list is asked.
const refresh = (key: string): void => {
  if (!read(key)) return;
  void deliver({ key, text: JSON.stringify({ do: "commands" }), canWake: false }).catch((error: unknown) =>
    console.error(`[commands] could not ask ${key}`, error),
  );
};

const answer = (key: string, list: ClaudeCommand[]): void => {
  const isChanged = !isDeepStrictEqual(read(key)?.list, list);
  const cwd = cwdOf(key);
  save(key, { at: Date.now(), ...filled({ cwd }), list });
  if (isChanged) Events.publish({ topic: "commands.changed", key, data: { key } });
};

// The mod reports only under the key its process started on, so a key the process moved to counts that report.
const heardAt = (key: string): number => Math.max(...Moves.before(key).map((one) => read(one)?.at ?? 0));

// A move that keeps two agents apart records no hop, and the process that made it runs its mod already.
const carryHeard = ({ from, to }: Moved): void => {
  const at = heardAt(from);
  if (!at) return;
  const own = read(to);
  save(to, { ...own, at: Math.max(at, own?.at ?? 0), list: own?.list ?? kept(to) });
};

export const SessionCommands = { answer, carryHeard, heardAt, held, List, refresh, use };
