import type { BoardItem, DomainBoard, DomainTeam, TeamBoard, TeamTask } from "~~/shared/types/board";

export interface BoardView {
  head?: string;
  on?: BoardItem;
  items: BoardItem[];
  more?: string;
  rest: string;
}

export interface TeamPeople {
  me: string;
  isWaiting: (key: string) => boolean;
  leadName: string;
  nameOf: (key: string) => string;
}

export interface TeamRow {
  line?: string;
  task: TeamTask;
  note?: string;
  isWaiting: boolean;
  isMine: boolean;
}

export interface TeamView {
  isEmpty: boolean;
  isDone: boolean;
  mine?: TeamTask;
  rows: TeamRow[];
}

const SHOWN = 5;

const countLine = (done: number, total: number): string => {
  if (!total) return "Nothing planned yet";
  return done === total ? "All done" : `${done} of ${total} done`;
};

const doneOf = (tasks: BoardItem[]): string =>
  countLine(tasks.filter(({ status }) => status === "completed").length, tasks.length);

const teamLine = ({ verified, total }: DomainTeam): string => countLine(verified, total);

const domainLine = ({ lists }: DomainBoard): string => {
  const tasks = lists.flatMap((one) => one.tasks);
  return tasks.length ? doneOf(tasks) : "";
};

const isWord = (text: string): boolean => /^\p{Lu}\p{Ll}/u.test(text);

/** Whoever has a task now, and what they are doing on it, as one sentence. */
const sentenceOf = ({ doing, subject }: BoardItem, name: string): string => {
  if (!doing) return `${name} is on “${subject}”`;
  return `${name} is ${isWord(doing) ? doing.charAt(0).toLowerCase() + doing.slice(1) : doing}`;
};

export const Boards = { domainLine, doneOf, sentenceOf, teamLine };

const has = (items: BoardItem[], status: BoardItem["status"]): BoardItem[] =>
  items.filter((item) => item.status === status);

const isLive = (items: BoardItem[]): boolean => items.some((item) => item.status !== "completed");

const of = (items: BoardItem[], { isRunning, isWhole }: { isRunning: boolean; isWhole: boolean }): BoardView => {
  const doing = has(items, "in_progress");
  const open = [...doing, ...has(items, "pending")];
  const done = has(items, "completed").toReversed();
  const [on] = doing;
  const head = isRunning && on ? on.doing || on.subject : undefined;
  const rest = head ? open.slice(1) : open;
  const room = head ? SHOWN - 1 : SHOWN;
  const left = Math.max(0, rest.length - room);
  const words = [left && `${left} more`, done.length && `${done.length} done`].filter(Boolean).join(", ");
  return {
    ...(head ? { head, on } : {}),
    items: isWhole ? [...rest, ...done] : rest.slice(0, room),
    ...(words ? { more: isWhole ? "Show less" : words } : {}),
    rest: [`${open.length} left`, done.length && `${done.length} done`].filter(Boolean).join(" · "),
  };
};

const isFree = ({ status, owner }: BoardItem): boolean => status === "pending" && !owner;

export interface TurnBoardNoteOptions {
  task: TeamTask;
  nextId?: string;
  people: TeamPeople;
}

const noteOf = ({ task, nextId, people: { leadName, isWaiting } }: TurnBoardNoteOptions): string | undefined => {
  if (task.isVerifying) return `${leadName} is checking it`;
  if (task.owner && task.status !== "completed" && isWaiting(task.owner)) return "needs you";
  return task.id === nextId ? "up next" : undefined;
};

const teamOf = ({ tasks }: TeamBoard, people: TeamPeople): TeamView => {
  const nextId = tasks.find(isFree)?.id;
  const mine = tasks.find(({ owner, status }) => owner === people.me && status !== "completed");
  return {
    isEmpty: !tasks.length,
    isDone: tasks.length > 0 && !isLive(tasks),
    ...(mine ? { mine } : {}),
    rows: tasks.map((task) => ({
      task,
      isMine: task === mine,
      ...(task.owner && task.status === "in_progress"
        ? { line: Boards.sentenceOf(task, people.nameOf(task.owner)) }
        : {}),
      isWaiting: !!task.owner && task.status !== "completed" && people.isWaiting(task.owner),
      ...(noteOf({ task, nextId, people }) ? { note: noteOf({ task, nextId, people }) } : {}),
    })),
  };
};

export const TurnBoard = { isLive, of, teamOf };
