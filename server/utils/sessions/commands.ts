import { isDeepStrictEqual } from "node:util";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import type { SessionCommand } from "../../../shared/types/command.ts";
import type { Moved } from "../../../shared/types/session.ts";
import { SlashCommand } from "../../../shared/utils/slash-command.ts";
import { liveSessions } from "./index.ts";
import { deliver } from "./inbox.ts";
import { Moves } from "./moves.ts";
import { entryOf } from "./registry.ts";

const List = z.array(
  z.object({
    name: z.string().min(1),
    description: z.string(),
    source: z.enum(["builtin", "plugin", "user", "mcp"]),
    plugin: z.string().optional(),
    screen: z.enum(["always"]).optional(),
    aliases: z.array(z.string()).optional(),
  }),
) satisfies z.ZodType<SessionCommand[]>;

const Held = z.object({ at: z.number(), cwd: z.string().optional(), list: List });
type Held = z.infer<typeof Held>;

const KIND = "commands";

const read = (key: string): Held | undefined => Documents.get({ kind: KIND, key, schema: Held });

const everyHeld = (): Held[] => Documents.all(KIND, Held).map(({ value }) => value);

const save = (key: string, held: { at: number; cwd?: string; list: SessionCommand[] }): void =>
  Documents.put({ kind: KIND, key, value: held, at: held.at });

const newest = (all: Held[]): Held | undefined => all.toSorted((a, b) => b.at - a.at)[0];

const cwdOf = (key: string): string | undefined =>
  entryOf(key)?.cwd || liveSessions({ scope: "live", key }).find((one) => one.key === key)?.cwd;

// A session that never answered, one older than the mod's answer or asleep, gets what its neighbours know.
const kept = (key: string): SessionCommand[] => {
  const own = read(key);
  if (own) return own.list;
  const all = everyHeld();
  const cwd = cwdOf(key);
  return (newest(all.filter((one) => cwd && one.cwd === cwd)) ?? newest(all))?.list ?? [];
};

const held = (key: string): SessionCommand[] => SlashCommand.described(kept(key));

// A mod from before 0.48.0 hands the ask to Claude as words, so only a session that has given a list is asked.
const refresh = (key: string): void => {
  if (!read(key)) return;
  void deliver({ key, text: JSON.stringify({ do: "commands" }), canWake: false }).catch((error: unknown) =>
    console.error(`[commands] could not ask ${key}`, error),
  );
};

const answer = (key: string, list: SessionCommand[]): void => {
  const isChanged = !isDeepStrictEqual(read(key)?.list, list);
  const cwd = cwdOf(key);
  save(key, { at: Date.now(), ...(cwd ? { cwd } : {}), list });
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

export const SessionCommands = { answer, carryHeard, heardAt, held, List, refresh };
