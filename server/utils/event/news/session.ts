import { isEqual, omit } from "es-toolkit";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import * as Events from "../../../db/events.ts";
import { EventSweep } from "../sweep.ts";
import { LiveTurns } from "../../conversation/turn/live.ts";
import { liveSessions } from "../../conversation/list/index.ts";

type Shown = Omit<LiveSession, "lastActive"> & { minute: number };

const MINUTE_MS = 60_000;

let told = new Map<string, Shown>();

// An agent at work is active every second, and the list says when only by the minute.
const shownOf = (row: LiveSession): Shown => ({
  ...omit(row, ["lastActive"]),
  minute: Math.floor((row.lastActive ?? 0) / MINUTE_MS),
});

const tell = async (): Promise<void> => {
  const rows = [...liveSessions({ scope: "live" }), ...liveSessions({ only: LiveTurns.watched() })];
  const now = new Map(rows.map((one) => [one.key, shownOf(one)]));
  const keys = [...new Set([...told.keys(), ...now.keys()])].filter((key) => !isEqual(told.get(key), now.get(key)));
  told = now;
  if (keys.length) Events.publish({ topic: "session.changed", data: { keys } });
};

/** Looks at the list of agents whenever something may have moved in it, and tells which rows did. */
const sweep = EventSweep.of({
  topics: [
    "agent.changed",
    "artifact.created",
    "claude.changed",
    "conversation.changed",
    "look.changed",
    "message.landed",
    "projects.changed",
    "session.moved",
  ],
  run: tell,
  failure: "[sessions] could not look at the list of agents",
  isReadOnly: true,
});

export const SessionNews = { sweep };
