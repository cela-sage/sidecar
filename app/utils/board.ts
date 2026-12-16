import type { BoardItem, TeamBoard, TeamTask } from "~~/shared/types/board";

export interface BoardView {
  head?: string;
  on?: BoardItem;
  items: BoardItem[];
  more?: string;
  rest: string;
  count: string;
  countTip: string;
}

export interface TeamPeople {
  me: string;
  isWaiting: (key: string) => boolean;
  leadName: string;
}

export interface TeamRow {
  task: TeamTask;
  note?: string;
  isWaiting: boolean;
  isMine: boolean;
}

export interface TeamView {
  isEmpty: boolean;
  isVerified: boolean;
  count: string;
  countTip: string;
  meta: string;
  mine?: TeamTask;
  rows: TeamRow[];
}

const SHOWN = 5;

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
  const words = [left && `+${left} pending`, done.length && `${done.length} completed`].filter(Boolean).join(", ");
  return {
    ...(head ? { head, on } : {}),
    items: isWhole ? [...rest, ...done] : rest.slice(0, room),
    ...(words ? { more: isWhole ? "Show less" : words } : {}),
    rest: [`${open.length} open`, done.length && `${done.length} done`].filter(Boolean).join(" · "),
    count: `${done.length}/${items.length}`,
    countTip: `${done.length} of ${items.length} done`,
  };
};

const isFree = ({ status, owner }: BoardItem): boolean => status === "pending" && !owner;

export interface TurnBoardNoteOptions {
  task: TeamTask;
  nextId?: string;
  people: TeamPeople;
}

const noteOf = ({ task, nextId, people: { leadName, isWaiting } }: TurnBoardNoteOptions): string | undefined => {
  if (task.isVerifying) return `${leadName} verifying`;
  if (task.owner && task.status !== "completed" && isWaiting(task.owner)) return "waits on you";
  if (isFree(task)) return task.id === nextId ? "next" : "free";
  return undefined;
};

const teamOf = ({ tasks }: TeamBoard, people: TeamPeople): TeamView => {
  const total = tasks.length;
  const verified = tasks.filter(({ status }) => status === "completed").length;
  const nextId = tasks.find(isFree)?.id;
  const mine = tasks.find(({ owner, status }) => owner === people.me && status !== "completed");
  const at = mine ? tasks.indexOf(mine) + 1 : 0;
  const isEmpty = !total;
  const isVerified = !isEmpty && verified === total;
  const progress = isVerified
    ? `${people.leadName} clears the team at the milestone`
    : `${verified} of ${total} verified`;
  const word = isEmpty ? `${people.leadName} writes the list` : progress;
  return {
    isEmpty,
    isVerified,
    count: `${verified}/${total}`,
    countTip: `${verified} of ${total} verified`,
    meta: mine ? `task ${at} of ${total}` : word,
    ...(mine ? { mine } : {}),
    rows: tasks.map((task) => ({
      task,
      isMine: task === mine,
      isWaiting: !!task.owner && task.status !== "completed" && people.isWaiting(task.owner),
      ...(noteOf({ task, nextId, people }) ? { note: noteOf({ task, nextId, people }) } : {}),
    })),
  };
};

export const TurnBoard = { isLive, of, teamOf };
