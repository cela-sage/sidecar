import type { BoardItem } from "~~/shared/types/turn";

export interface BoardView {
  head?: string;
  on?: BoardItem;
  items: BoardItem[];
  more?: string;
  rest: string;
  count: string;
  countTip: string;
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

export const TurnBoard = { isLive, of };
