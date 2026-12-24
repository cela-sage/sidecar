import type { ArtifactTask, TaskState } from "~~/shared/types/workstream/state";
import { TicketBoard, type BoardColumnKey } from "./board";

/** What letting a card go over a column does to its ticket. */
export type BoardDrop = { does: "start" } | { does: "move"; state: TaskState };

const DROPS: Record<BoardColumnKey, (task: ArtifactTask) => BoardDrop | undefined> = {
  doing: ({ state }) => {
    if (state === "todo") return undefined;
    return state === "backlog" ? { does: "start" } : { does: "move", state: "running" };
  },
  done: () => ({ does: "move", state: "archived" }),
  next: () => ({ does: "move", state: "backlog" }),
  you: () => undefined,
};

const of = (task: ArtifactTask, to: BoardColumnKey): BoardDrop | undefined =>
  TicketBoard.columnOf(task) === to ? undefined : DROPS[to](task);

export const TicketDrop = { of };
