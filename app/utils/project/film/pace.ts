import { mix, share } from "@cela/design/film";
import type { FolderReadState } from "~~/shared/types/project";

interface Times {
  full: number;
  land: number;
  start: number;
}

interface Heard {
  isDone: boolean;
  now: number;
  reads: FolderReadState[];
}

export interface ReadingPace {
  hear: (heard: Heard) => void;
  isOpen: (at: number, now: number) => boolean;
  isProposing: (now: number) => boolean;
  landOf: (at: number) => number;
  leavingAt: () => number;
  levelOf: (at: number, now: number) => number;
  of: (at: number) => Times;
  proposingAt: () => number;
}

export interface ReadingPaceOptions {
  count: number;
  onEnd: () => void;
  onLeave: () => void;
}

const NEVER = Number.MAX_SAFE_INTEGER;
const FIRST = 0.87;
const SHORTEST = 0.5;
const APART = 0.24;
const FALL = 0.74;
const THINK = 1.2;
const LEAVE = 0.24;

const unread = (): Times => ({ full: NEVER, land: NEVER, start: NEVER });

// Reads finish whenever they finish, and several can finish at once, so this gives each its own moment on the film's clock.
export const readingPace = ({ count, onEnd, onLeave }: ReadingPaceOptions): ReadingPace => {
  const times = Array.from({ length: count }, unread);
  let leaving = NEVER;
  let isOver = false;

  const of = (at: number): Times => times[at] ?? unread();
  const landOf = (at: number): number => of(at).land;
  const lastOf = (key: keyof Times): number =>
    Math.max(0, ...times.map((one) => one[key]).filter((one) => one !== NEVER));
  const proposingAt = (): number => (times.some(({ land }) => land === NEVER) ? NEVER : lastOf("land") + 0.25);

  const hear = ({ isDone, now, reads }: Heard): void => {
    for (const [at, state] of reads.entries()) {
      const one = times[at];
      if (!one || now < FIRST) continue;
      if (one.start === NEVER && state !== "waiting") one.start = now;
      const isRead = state === "read" || state === "failed" || isDone;
      if (one.full !== NEVER || !isRead || now - one.start < SHORTEST || now - lastOf("full") < APART) continue;
      one.full = now;
      one.land = now + FALL;
    }
    if (leaving === NEVER && isDone && now > proposingAt() + THINK) {
      leaving = now;
      onLeave();
    }
    if (isOver || now < leaving + LEAVE) return;
    isOver = true;
    onEnd();
  };

  // Nobody knows how far along a read is, so the ink slows down the longer it takes and only fills once it is done.
  const levelOf = (at: number, now: number): number => {
    const { full, start } = of(at);
    if (now <= start) return 0;
    const guess = 0.86 * (1 - Math.exp(-(Math.min(now, full) - start) / 5));
    return mix(guess, 1, share(now, full - 0.02, 0.24));
  };

  return {
    hear,
    isOpen: (at, now) => now >= of(at).start && now < of(at).full,
    isProposing: (now) => now >= proposingAt() && now < leaving,
    landOf,
    leavingAt: () => leaving,
    levelOf,
    of,
    proposingAt,
  };
};
