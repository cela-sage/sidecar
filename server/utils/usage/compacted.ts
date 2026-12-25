import { statSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { Env } from "../../../lib/env.ts";
import { Json } from "../../../lib/json.ts";
import { Pace } from "../../../lib/pace.ts";
import { UsageStore } from "./store.ts";
import { readBack, transcriptOf } from "../conversation/list/transcripts.ts";
import { TurnBus } from "../conversation/turn/bus.ts";
import { sizesOf, type CompactSizes } from "../conversation/turn/compaction.ts";
import { LiveTurns } from "../conversation/turn/live.ts";
import type { LiveEntry } from "../../../shared/types/conversation/turn/live.ts";

const BOUNDARY = Buffer.from('"compact_boundary"');
const LOOK_MS = 250;
const SAVED_MS = 30_000;
const TAIL_BYTES = 1024 * 1024;
// A mod that hears the compaction tells its sizes a moment after the transcript has them.
const MOD_MS = 3000;

interface Landing {
  path: string;
  from: number;
  since: number;
}

const shown = new Map<string, NodeJS.Timeout>();

const sizeOf = (path: string): number => statSync(path, { throwIfNoEntry: false })?.size ?? 0;

const landedIn = ({ path, from, since }: Landing): CompactSizes | undefined => {
  let sizes: CompactSizes | undefined;
  const visit = (line: Buffer): boolean => {
    const entry = Json.recordOf(line.toString("utf8"));
    if (entry?.subtype !== "compact_boundary") return false;
    if ((Json.at(entry.timestamp) ?? 0) >= since) sizes = sizesOf(entry);
    return true;
  };
  readBack({ path, from, to: sizeOf(path), mark: BOUNDARY, visit });
  return sizes;
};

const hide = (key: string): void => {
  if (!shown.has(key)) return;
  clearTimeout(shown.get(key));
  shown.delete(key);
  TurnBus.edge(key, { compact: false, at: Date.now() });
};

/** Shows a conversation as compacting. A conversation closed meanwhile never says it is over, so it shows for a few minutes at most. */
const show = (key: string): void => {
  hide(key);
  shown.set(key, setTimeout(hide, Env.context.compactMs, key).unref());
  TurnBus.edge(key, { compact: true, at: Date.now() });
};

/** It has compacted, and where the login keeps Sidecar's mod from hearing that, the transcript has the messages' size and a breakdown the rest. */
const land = async (key: string): Promise<void> => {
  const path = transcriptOf(key)?.path;
  if (!path) return;
  const landing = { path, from: Math.max(0, sizeOf(path) - TAIL_BYTES), since: Date.now() - SAVED_MS };
  let sizes: CompactSizes | undefined;
  await Pace.until(() => !!(sizes = landedIn(landing)), { every: LOOK_MS, within: SAVED_MS });
  hide(key);
  await sleep(MOD_MS);
  if (!sizes || UsageStore.hasCompacted(key, landing.since)) return;
  UsageStore.askBreakdown(key);
  await Pace.until(() => !!UsageStore.held(key)?.breakdown, { every: LOOK_MS, within: MOD_MS });
  UsageStore.compacted(key, sizes);
  LiveTurns.miss(key, path);
};

/** No hook hears of a compaction that fails, but no row is kept while one runs, so the next one says it is over. */
const heard = (key: string, entries: LiveEntry[]): void => {
  if (entries.some((entry) => entry.type !== "queue-operation")) hide(key);
};

export const Compacted = { heard, land, show };
