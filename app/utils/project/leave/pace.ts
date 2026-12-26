import { FLIGHT } from "../film/jump";

export interface LeaveStates {
  /** Whether that conversation is removed, by its key. */
  isRemoved: (key: string) => boolean;
  /** The project itself is gone, and everyone in it. */
  isGone: boolean;
  /** The user pressed on. */
  isClosing: boolean;
}

export interface LeavePace {
  closingAt: () => number;
  hear: (now: number, states: LeaveStates) => void;
  /** Everyone is back in the project's lead, who melts then. */
  meltingAt: () => number;
  /** When someone starts to go. */
  startOf: (key: string) => number;
}

export interface LeavePaceOptions {
  /** The keys of each column, its head first. */
  columns: string[][];
  onOver: () => void;
  onStand: () => void;
}

/** What each part of the film takes, in seconds. */
export const LEAVE = { close: 1.2, run: { head: 0.55, team: 0.75 }, stand: 2.6 };

const NEVER = Number.MAX_SAFE_INTEGER;
const FLY = { first: 0.35, spread: 0.45, step: 0.05 };
const SETTLED = 0.45;
const GREETING = 1.1;
const APART = { longest: 1.6, most: 0.09 };
const AFTER_TEAM = 0.35;
const LAST = 0.35;

/** When each of them jumps out of the sidebar, a step after the one before. */
export const flyAt = (nth: number, count: number): number =>
  FLY.first + nth * Math.min(FLY.step, FLY.spread / Math.max(1, count));

/** The last one is in its place in the chart. */
export const seatedAt = (count: number): number => flyAt(count, count) + FLIGHT;

/** The chart is drawn, and everyone in it has one last hop. */
export const greetingAt = (count: number): number => seatedAt(count) + SETTLED;

/**
 * An agent is removed when its process ends, which takes as long as it takes, so each one leaves the chart once it is
 * really gone, a moment apart, and a head only after its team.
 */
export const leavePace = ({ columns, onOver, onStand }: LeavePaceOptions): LeavePace => {
  const starts = new Map<string, number>();
  const count = columns.flat().length;
  const ready = greetingAt(count) + GREETING;
  const apart = Math.min(APART.most, APART.longest / Math.max(1, count));
  let melting = NEVER;
  let closing = NEVER;
  let isStood = false;
  let isOver = false;

  const startOf = (key: string): number => starts.get(key) ?? NEVER;
  const lastOf = (keys: string[]): number => Math.max(0, ...keys.map(startOf));

  const letGo = (now: number, { isGone, isRemoved }: LeaveStates): void => {
    if (now < ready || now - lastOf([...starts.keys()]) < apart) return;
    const next = columns.flatMap(([head = "", ...team]) => {
      const left = team.filter((key) => !starts.has(key));
      if (left.length) return left;
      return !starts.has(head) && (!team.length || now - lastOf(team) >= AFTER_TEAM) ? [head] : [];
    });
    const goes = next.find((key) => isGone || isRemoved(key));
    if (goes) starts.set(goes, now);
  };

  const hear = (now: number, states: LeaveStates): void => {
    letGo(now, states);
    const landed = Math.max(ready, lastOf([...starts.keys()]) + LEAVE.run.head + LAST);
    if (melting === NEVER && states.isGone && starts.size === count && now >= landed) melting = now;
    if (!isStood && now >= melting + LEAVE.stand) {
      isStood = true;
      onStand();
    }
    if (closing === NEVER && states.isClosing) closing = now;
    if (isOver || now < closing + LEAVE.close) return;
    isOver = true;
    onOver();
  };

  return { closingAt: () => closing, hear, meltingAt: () => melting, startOf };
};
