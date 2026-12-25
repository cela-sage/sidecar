import z from "zod";
import { Documents } from "../../../db/documents.ts";
import { SessionCommands } from "../../command.ts";
import { Moves } from "../list/move.ts";
import { keyOf } from "../list/paths.ts";
import { liveEntries } from "../list/registry.ts";
import { deliver } from "../reach/inbox.ts";
import { OwnReloads } from "../row/reload.ts";

const KIND = "live-mod";
// One more each time running agents have to load the mod again, since a kept record of a lower one no longer reads.
const MOD = 8;
const Begun = z.object({ at: z.number(), mod: z.literal(MOD) });

const begin = (key: string): void => {
  const at = Date.now();
  Documents.put({ kind: KIND, key, value: { at, mod: MOD }, at });
  OwnReloads.end(key, at);
};

const begunAt = (key: string): number =>
  Math.max(...Moves.before(key).map((one) => Documents.get({ kind: KIND, key: one, schema: Begun })?.at ?? 0));

// An agent keeps the mod it started with, so one from before this one loads it as soon as it is idle.
const refresh = async (): Promise<void> => {
  for (const { id, startedAt = 0 } of liveEntries()) {
    const key = keyOf(id);
    if (SessionCommands.heardAt(key) < startedAt || begunAt(key) >= startedAt) continue;
    const text = JSON.stringify({ do: "command", name: "reload-plugins", args: "" });
    const from = Date.now();
    const sent = await deliver({ key, text, canWake: false });
    if (sent.delivered) OwnReloads.ask(key, from);
    else console.error(`[mod] ${key} keeps its old mod until it restarts, because of ${sent.reason}`);
  }
};

/** Which running conversations tell what they do as it happens. */
export const LiveMods = { begin, refresh };
