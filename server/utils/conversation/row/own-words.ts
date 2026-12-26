import { statSync } from "node:fs";
import { Json } from "../../../../lib/json.ts";
import { Pace } from "../../../../lib/pace.ts";
import type { LiveEntry, LivePost } from "../../../../shared/types/conversation/turn/live.ts";
import { readBack } from "../list/transcripts.ts";

const MODEL = "<synthetic>";
const LOOK_MS = 50;
const SAVED_MS = 2000;

const isOwn = ({ message, isApiErrorMessage }: LiveEntry): boolean =>
  Json.record(message)?.model === MODEL && !isApiErrorMessage;

const savedOf = (path: string, uuid: string): LiveEntry | undefined => {
  let saved: LiveEntry | undefined;
  const visit = (line: Buffer): boolean => {
    const entry = Json.recordOf(line.toString("utf8"));
    if (entry?.uuid === uuid) saved = entry;
    return !!saved;
  };
  const to = statSync(path, { throwIfNoEntry: false })?.size ?? 0;
  readBack({ path, from: Math.max(0, to - 1024 * 1024), to, mark: Buffer.from(uuid), visit });
  return saved;
};

const whole = async (path: string, entry: LiveEntry): Promise<LiveEntry> => {
  const uuid = Json.text(entry.uuid);
  if (!uuid || !isOwn(entry)) return entry;
  let saved: LiveEntry | undefined;
  await Pace.until(() => !!(saved = savedOf(path, uuid)), { every: LOOK_MS, within: SAVED_MS });
  return saved ?? entry;
};

/** A reply Claude Code wrote itself is told without saying whether it is an error, or of what kind, which its saved row does. */
const fill = ({ path, entries }: LivePost): Promise<LiveEntry[]> =>
  Promise.all(entries.map((entry) => whole(path, entry)));

export const OwnWords = { fill };
