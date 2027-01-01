import type { TaskFile, TaskState } from "../../../../shared/types/workstream/state.ts";
import { TaskHistory } from "../../workstream/history.ts";
import type { CostTurn } from "./book.ts";

export interface TicketSpan {
  file: TaskFile;
  from: number;
  until: number;
}

const HANDOVER_MS = 60_000;
const ENDS: TaskState[] = ["archived", "backlog", "finished", "todo", "unassigned"];

const spansOf = (file: TaskFile): TicketSpan[] => {
  const spans: TicketSpan[] = [];
  for (const entry of TaskHistory.read(file.slug)) {
    if (!("move" in entry) || !entry.move) continue;
    const at = Date.parse(entry.at);
    const last = spans.at(-1);
    const isOpen = last?.until === Infinity;
    if (entry.move.now === "running" && !isOpen) spans.push({ file, from: at, until: Infinity });
    if (last && isOpen && ENDS.includes(entry.move.now)) last.until = at;
  }
  return spans;
};

// The brief lands a moment before its ticket starts, and an agent can also start a ticket halfway through a turn.
const spanAt = (spans: TicketSpan[], { at, until }: Pick<CostTurn, "at" | "until">): TicketSpan | undefined => {
  const near = spans.filter((span) => span.from <= until && at < span.until);
  return near.findLast(({ from }) => from <= at + HANDOVER_MS) ?? near[0];
};

/** When each ticket of a team ran, from the first start. */
const ofTeam = (team: string, tickets: TaskFile[]): TicketSpan[] =>
  tickets
    .filter(({ task }) => task.team === team)
    .flatMap(spansOf)
    .toSorted((a, b) => a.from - b.from);

export const TicketSpans = { at: spanAt, ofTeam };
