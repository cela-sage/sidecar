import { minBy } from "es-toolkit";
import type { Seat } from "../../types/conversation/status.ts";
import type { TicketCard, TicketTask, TicketTaskState } from "../../types/ticket.ts";
import type { ArtifactTask, TaskState } from "../../types/workstream/state.ts";
import { Seated } from "../seated.ts";
import { Workstreams } from "../workstream/name.ts";

export type TicketCards = Partial<Record<string, TicketCard>>;

export interface Carded {
  slug: string;
  task: ArtifactTask;
}

export interface CardAsked<T extends Carded> {
  agent: { key: string; seat: Seat };
  cards: TicketCards;
  files: readonly T[];
}

const OPEN: readonly TaskState[] = ["blocked", "running", "waiting"];

const inState = (tasks: readonly TicketTask[], state: TicketTaskState): TicketTask[] =>
  tasks.filter((one) => one.state === state);

type Asked = Omit<CardAsked<Carded>, "files">;

const ownOn = ({ agent: { key }, cards }: Asked, { slug }: Carded): TicketTask[] =>
  (cards[slug]?.tasks ?? []).filter(({ who }) => who === key);

const isOn = (asked: Asked, file: Carded): boolean => {
  const { seat } = asked.agent;
  const isLead = seat.role === "AL" && !!seat.team && file.task.team === seat.team;
  return isLead || Seated.worksOn(seat, file) || ownOn(asked, file).length > 0;
};

const rankOf = (asked: Asked, file: Carded): number => {
  if (file.task.state === "blocked") return 0;
  return inState(ownOn(asked, file), "now").length ? 1 : 2;
};

/** The ticket an agent is at work on, one with an open question first, and never one that only holds subtasks. */
const of = <T extends Carded>({ files, ...asked }: CardAsked<T>): T | undefined => {
  const parents = new Set(files.map(({ task }) => task.parent));
  const open = files.filter(
    ({ slug, task }) => Workstreams.isTicket(task) && OPEN.includes(task.state) && !parents.has(slug),
  );
  return minBy(
    open.filter((one) => isOn(asked, one)),
    (one) => rankOf(asked, one),
  );
};

export const TicketCards = { inState, of };
