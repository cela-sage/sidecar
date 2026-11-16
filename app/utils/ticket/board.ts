import type { ArtifactMeta } from "~~/shared/types/artifact";
import { Priority, type TaskState, type Tester, type TicketLabel } from "~~/shared/types/task";
import type { TeamBoard, TeamTask } from "~~/shared/types/turn";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import type { TaskMeta } from "../tasks";

export type BoardColumnKey = "backlog" | "todo" | "running" | "blocked" | "review" | "finished";
export type BoardTone = "neutral" | "primary" | "success";

export interface BoardColumn {
  key: BoardColumnKey;
  title: string;
  tickets: TaskMeta[];
}

export interface BoardDrop {
  state: TaskState;
  refusal?: string;
}

export interface BoardFilter {
  team?: string;
  domain?: string;
}

export type StepState = "done" | "now" | "todo" | "undefined";

export interface TicketStep {
  key: string;
  label: string;
  state: StepState;
  says: string;
  tip: string;
  isLive?: boolean;
  isOff?: boolean;
}

interface Column {
  key: BoardColumnKey;
  title: string;
  states: TaskState[];
}

const COLUMNS: Column[] = [
  { key: "backlog", title: "Backlog", states: ["backlog"] },
  { key: "todo", title: "Todo", states: ["todo"] },
  { key: "running", title: "In progress", states: ["running"] },
  { key: "blocked", title: "Blocked", states: ["blocked", "waiting"] },
  { key: "review", title: "Review", states: ["review"] },
  { key: "finished", title: "Done", states: ["finished"] },
];

const LABEL_NAME: Record<TicketLabel, string> = { draft: "draft", refine: "to refine", refined: "refined" };
const LABEL_TONE: Record<TicketLabel, BoardTone> = { draft: "neutral", refine: "primary", refined: "success" };
const TESTER_NAME: Record<Tester, string> = { qa: "QA", you: "you", pr: "PR" };
const TESTER_TIP: Record<Tester, string> = { qa: "QA tests it", you: "You review it", pr: "The PR is approved" };
const SAYS: Record<StepState, string> = { done: "done", now: "in progress", todo: "to come", undefined: "not set" };
const LABELS: TicketLabel[] = ["draft", "refine", "refined"];
const NO_PRIORITY = Priority.length;

const isTicket = (meta: ArtifactMeta): meta is TaskMeta => !!meta.task && Workstreams.isTicket(meta.task);

const ticketsOf = (catalogue: ArtifactMeta[], project: string): TaskMeta[] =>
  catalogue.filter(isTicket).filter((one) => one.task.project === project);

const rankOf = ({ task }: TaskMeta): number => {
  const at = task.priority ? Priority.indexOf(task.priority) : -1;
  return at < 0 ? NO_PRIORITY : at;
};

const byPriority = (a: TaskMeta, b: TaskMeta): number =>
  rankOf(a) - rankOf(b) || (a.updated ?? "").localeCompare(b.updated ?? "") || a.title.localeCompare(b.title);

const passes = ({ task }: TaskMeta, { team, domain }: BoardFilter): boolean =>
  (!team || task.team === team) && (!domain || task.domain === domain);

const columnsOf = (tickets: TaskMeta[], filter: BoardFilter = {}): BoardColumn[] =>
  COLUMNS.map(({ key, title, states }) => ({
    key,
    title,
    tickets: tickets.filter((one) => states.includes(one.task.state) && passes(one, filter)).sort(byPriority),
  }));

const columnOf = (state: TaskState): Column | undefined => COLUMNS.find((one) => one.states.includes(state));

const stateNameOf = (state: TaskState): string =>
  columnOf(state)?.title ?? (state === "archived" ? "Archived" : "Inbox");

const childrenOf = (catalogue: ArtifactMeta[], slug: string): TaskMeta[] =>
  catalogue
    .filter(isTicket)
    .filter((one) => one.task.parent === slug)
    .sort(byPriority);

const teamsOf = (tickets: TaskMeta[]): string[] =>
  [...new Set(tickets.flatMap((one) => one.task.team ?? []))].sort((a, b) => a.localeCompare(b));

const domainsOf = (tickets: TaskMeta[]): string[] =>
  [...new Set(tickets.flatMap((one) => one.task.domain ?? []))].sort((a, b) => a.localeCompare(b));

const waitsOnYou = ({ task }: TaskMeta): boolean => task.state === "blocked" || task.review === "you";

const todoRefusal = ({ task }: TaskMeta): string | undefined => {
  if (!Workstreams.isReady(task)) return "Only a refined ticket or a bug moves to todo";
  return task.team ? undefined : "A ticket needs a team before it moves to todo";
};

const dropOf = (meta: TaskMeta, to: BoardColumnKey): BoardDrop | undefined => {
  const column = COLUMNS.find((one) => one.key === to);
  const [state] = column?.states ?? [];
  if (!column || !state || column.states.includes(meta.task.state)) return undefined;
  const refusal = state === "todo" ? todoRefusal(meta) : undefined;
  return { state, ...(refusal ? { refusal } : {}) };
};

const labelOf = (meta: TaskMeta): { name: string; tone: BoardTone } => {
  const label = Workstreams.labelOf(meta.task);
  return { name: LABEL_NAME[label], tone: LABEL_TONE[label] };
};

const stepOf = (step: Omit<TicketStep, "says">): TicketStep => ({ ...step, says: SAYS[step.state] });

const pathOf = ({ task }: TaskMeta, isLive = false): TicketStep[] => {
  const at = LABELS.indexOf(Workstreams.labelOf(task));
  const stateAt = (i: number): StepState => {
    if (i < at) return "done";
    return i === at ? "now" : "todo";
  };
  const labels = LABELS.map((one, i) =>
    stepOf({
      key: one,
      label: LABEL_NAME[one],
      state: stateAt(i),
      tip: LABEL_NAME[one],
      ...(isLive && one === "refine" && i === at ? { isLive: true } : {}),
    }),
  );
  const isReady = Workstreams.isReady(task);
  const todo = stepOf({
    key: "todo",
    label: "Todo",
    state: "todo",
    tip: isReady ? "Todo · asks who tests it" : "Todo · after it is refined",
    isOff: !isReady,
  });
  return [...labels, todo];
};

const reviewOf = ({ task }: TaskMeta): TicketStep[] => {
  const testing = task.testing ?? [];
  const isOver = Workstreams.closes(task.state);
  const at = task.state === "review" && task.review ? testing.indexOf(task.review) : -1;
  const stateAt = (i: number): StepState => {
    if (isOver || i < at) return "done";
    return i === at ? "now" : "todo";
  };
  return testing.map((one, i) =>
    stepOf({ key: one, label: TESTER_NAME[one], state: stateAt(i), tip: TESTER_TIP[one] }),
  );
};

// A lead names the ticket at the start of each task it writes for it, which is the only link between the two.
const subtasksOf = (boards: Record<string, TeamBoard>, { slug, task }: TaskMeta): TeamTask[] => {
  const stamp = /^(?:#\d+\s+)?(?:\[[A-Z]+\]\s+)?/;
  const mark = `${slug}:`;
  const tasks = task.team ? (boards[task.team]?.tasks ?? []) : [];
  return tasks.flatMap((one) => {
    const subject = one.subject.replace(stamp, "");
    return subject.toLowerCase().startsWith(mark) ? [{ ...one, subject: subject.slice(mark.length).trim() }] : [];
  });
};

export const TicketBoard = {
  childrenOf,
  stateNameOf,
  subtasksOf,
  LABELS,
  LABEL_NAME,
  TESTER_NAME,
  columnOf,
  columnsOf,
  domainsOf,
  dropOf,
  isTicket,
  labelOf,
  pathOf,
  reviewOf,
  teamsOf,
  ticketsOf,
  waitsOnYou,
};
