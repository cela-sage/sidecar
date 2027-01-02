import type { SidecarEvent } from "../../../../shared/types/events.ts";
import { Seated } from "../../../../shared/utils/seated.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import * as Events from "../../../db/events.ts";
import { liveSessions } from "../list/index.ts";
import { Compaction } from "./compaction.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskHistory } from "../../workstream/history.ts";

// A comment on a finished ticket tells its state again, and only the move itself says that the work just ended.
const hasJustClosed = (slug: string): boolean => {
  const last = TaskHistory.read(slug).at(-1);
  return last?.kind === "state" && Workstreams.closes(last.move.now) && !Workstreams.closes(last.move.was);
};

const heard = (landed: SidecarEvent[]): void => {
  for (const { topic, data } of landed) {
    if (topic !== "task.changed" || !hasJustClosed(data.slug)) continue;
    const { team } = TaskFiles.open(data.slug).task;
    if (!team) continue;
    for (const { key, presence, seat } of liveSessions({ scope: "live" }))
      if (presence === "online" && seat.role === "AL" && Seated.worksOn(seat, team)) Compaction.workEnded(key);
  }
};

/** Follows the tickets that close, so the Accountable Lead who ran one compacts before the next. */
const start = (): (() => void) => Events.follow(["task.changed"], heard);

export const TicketOver = { start };
