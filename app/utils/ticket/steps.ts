import type { TicketTask, TicketTaskState } from "~~/shared/types/ticket";
import type { TaskMeta } from "../workstream/look";
import { TicketBoard } from "./board.ts";

export interface TicketStep {
  id: string;
  name: string;
  slug?: string;
  state: TicketTaskState;
  who?: string;
}

const stateOf = ({ task }: TaskMeta): TicketTaskState => {
  const at = TicketBoard.columnOf(task);
  if (at === "done") return "done";
  return at === "next" ? "next" : "now";
};

const ofChild = (meta: TaskMeta, who?: string): TicketStep => ({
  id: meta.slug,
  name: meta.title,
  slug: meta.slug,
  state: stateOf(meta),
  ...filled({ who }),
});

const ofTask = ({ name, state }: TicketTask, who?: string): TicketStep => ({
  id: name,
  name,
  state,
  ...filled({ who }),
});

const countOf = (steps: TicketStep[]): string =>
  steps.length ? `${steps.filter(({ state }) => state === "done").length} of ${steps.length}` : "";

const nowOf = (steps: TicketStep[]): TicketStep | undefined => steps.find(({ state }) => state === "now");

export const Steps = { countOf, nowOf, ofChild, ofTask };
