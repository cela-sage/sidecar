import { statSync } from "node:fs";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { Documents } from "../../../db/documents.ts";
import { Moves } from "../list/move.ts";
import { readBack, transcriptOf } from "../list/transcripts.ts";

const KIND = "wakeups";
const Open = z.number();
const Told = z.array(z.unknown());
const SETS = /"type":"tool_use".{0,200}"name":"(?:CronCreate|ScheduleWakeup)"/;
const MARKS = ['"name":"CronCreate"', '"name":"ScheduleWakeup"'].map((mark) => Buffer.from(mark));

/** Claude Code says at the end of a turn which wakeups it still holds. */
const heard = (key: string, wakeups: unknown): void => {
  const told = Told.safeParse(wakeups);
  if (!told.success) return;
  const held = Moves.keptFor({ key, kind: KIND, schema: Open });
  if (held && held.key !== key) Documents.drop(KIND, held.key);
  Documents.put({ kind: KIND, key, value: told.data.length });
};

const lastSetAt = (key: string): number => {
  const path = transcriptOf(key)?.path;
  const to = path ? (statSync(path, { throwIfNoEntry: false })?.size ?? 0) : 0;
  if (!path) return 0;
  const found = MARKS.map((mark) => {
    let at = 0;
    const visit = (row: Buffer): boolean => {
      const line = row.toString("utf8");
      if (!SETS.test(line)) return false;
      at = Json.at(Json.recordOf(line)?.timestamp) ?? 0;
      return true;
    };
    readBack({ path, from: 0, mark, to, visit });
    return at;
  });
  return Math.max(...found);
};

// A turn that was cut short never says what it holds, so the transcript tells of a wakeup set since the last one that did.
const isOpen = (key: string): boolean => {
  const told = Moves.keptFor({ key, kind: KIND, schema: Open });
  return !!told?.value || lastSetAt(key) > (told?.at ?? 0);
};

/** What a conversation set in Claude Code to wake it later, which ends with its process. */
export const Wakeups = { heard, isOpen };
