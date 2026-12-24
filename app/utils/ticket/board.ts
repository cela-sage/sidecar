import type { ArtifactMeta } from "~~/shared/types/artifact";
import type { TeamBoard, TeamTask } from "~~/shared/types/board";
import { Priority, type ArtifactTask, type TaskState } from "~~/shared/types/workstream/state";
import { Subtasks } from "../../../shared/utils/subtasks.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import type { TaskMeta } from "../workstream/look";

export type BoardColumnKey = "next" | "doing" | "you" | "done";

export interface BoardColumn {
  key: BoardColumnKey;
  title: string;
  tickets: TaskMeta[];
}

export interface BoardFilter {
  team?: string;
  domain?: string;
}

const COLUMNS: { key: BoardColumnKey; title: string }[] = [
  { key: "next", title: "Next" },
  { key: "doing", title: "Doing" },
  { key: "you", title: "Needs you" },
  { key: "done", title: "Done" },
];

const COLUMN_OF: Partial<Record<TaskState, BoardColumnKey>> = {
  archived: "done",
  backlog: "next",
  blocked: "you",
  finished: "you",
  running: "doing",
  todo: "next",
  waiting: "you",
};

// A stamped file a conversation linked from elsewhere, such as a throwaway server's folder, is no ticket: the moves only find the live artifacts folder.
const isTicket = (meta: ArtifactMeta): meta is TaskMeta =>
  meta.kind === "page" && !!meta.task && Workstreams.isTicket(meta.task);

/** The ticket a slug or an id names, also by an id it had before it was renumbered. */
const named = (catalogue: ArtifactMeta[], given: string): TaskMeta | undefined =>
  catalogue
    .filter(isTicket)
    .find((one) =>
      [one.slug, one.task.id, ...(one.task.was ?? [])].some((name) => name?.toLowerCase() === given.toLowerCase()),
    );

const ticketsOf = (catalogue: ArtifactMeta[], project: string): TaskMeta[] =>
  catalogue.filter(isTicket).filter((one) => one.task.project === project);

const rankOf = ({ task }: TaskMeta): number => {
  const at = task.priority ? Priority.indexOf(task.priority) : -1;
  return at < 0 ? Priority.length : at;
};

const newest = (a: TaskMeta, b: TaskMeta): number => (b.updated ?? "").localeCompare(a.updated ?? "");
const byPriority = (a: TaskMeta, b: TaskMeta): number =>
  rankOf(a) - rankOf(b) || (a.updated ?? "").localeCompare(b.updated ?? "") || a.title.localeCompare(b.title);

const passes = ({ task }: TaskMeta, { team, domain }: BoardFilter): boolean =>
  (!team || task.team === team) && (!domain || task.domain === domain);

// A review waits on you only at your own step, while a tester or a pull request still has it before that.
const columnOf = ({ review, state }: Pick<ArtifactTask, "review" | "state">): BoardColumnKey | undefined => {
  if (state === "review") return review === "you" ? "you" : "doing";
  return COLUMN_OF[state];
};

const standingOf = (task: ArtifactTask): string => {
  const key = columnOf(task);
  return COLUMNS.find((one) => one.key === key)?.title ?? "";
};

const columnsOf = (tickets: TaskMeta[], filter: BoardFilter = {}): BoardColumn[] =>
  COLUMNS.map(({ key, title }) => ({
    key,
    title,
    tickets: tickets
      .filter((one) => columnOf(one.task) === key && passes(one, filter))
      .sort(key === "done" ? newest : byPriority),
  }));

const childrenOf = (catalogue: ArtifactMeta[], slug: string): TaskMeta[] =>
  catalogue
    .filter(isTicket)
    .filter((one) => one.task.parent === slug)
    .sort(byPriority);

const subtasksOf = (boards: Record<string, TeamBoard>, { slug, task }: TaskMeta): TeamTask[] =>
  Subtasks.of(task.team ? (boards[task.team]?.tasks ?? []) : [], slug);

export const TicketBoard = {
  childrenOf,
  columnOf,
  columnsOf,
  isTicket,
  named,
  standingOf,
  subtasksOf,
  ticketsOf,
};
