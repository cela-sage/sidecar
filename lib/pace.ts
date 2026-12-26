import { setTimeout as sleep } from "node:timers/promises";

export interface UntilOptions {
  every: number;
  within?: number;
}

export interface Kept<T> {
  of: (key: string, read: () => T) => T;
  drop: (key: string) => void;
}

export interface Tries {
  take: (id: string) => boolean;
  clear: (id: string) => void;
  run: (id: string, act: () => Promise<void>) => Promise<void>;
}

export interface SpacedOptions {
  settleMs: number;
  apartMs: number;
}

export interface Spaced {
  soon: (id: string) => void;
  drop: (id: string) => void;
}

export type SharedRuns<T> = (key: string, start: () => Promise<T>) => Promise<T>;

const until = async (
  done: () => boolean | Promise<boolean>,
  { every, within = Infinity }: UntilOptions,
): Promise<boolean> => {
  for (const end = Date.now() + within; Date.now() < end; await sleep(every)) if (await done()) return true;
  return false;
};

const kept = <T>(ms: number): Kept<T> => {
  const held = new Map<string, { at: number; value: T }>();
  const drop = (key: string): void => void held.delete(key);
  return {
    drop,
    of: (key, read) => {
      const before = held.get(key);
      if (before && Date.now() - before.at < ms) return before.value;
      const now = { at: Date.now(), value: read() };
      held.set(key, now);
      if (now.value instanceof Promise) now.value.catch(() => held.get(key) === now && drop(key));
      return now.value;
    },
  };
};

const tries = (ms: number): Tries => {
  const triedAt = new Map<string, number>();
  const going = new Set<string>();
  const take = (id: string): boolean => {
    if (Date.now() - (triedAt.get(id) ?? 0) < ms) return false;
    triedAt.set(id, Date.now());
    return true;
  };
  return {
    clear: (id) => void triedAt.delete(id),
    run: async (id, act) => {
      if (going.has(id) || !take(id)) return;
      going.add(id);
      await act().finally(() => going.delete(id));
    },
    take,
  };
};

const shared = <T = void>(): SharedRuns<T> => {
  const running = new Map<string, Promise<T>>();
  return (key, start) => {
    const run = running.get(key) ?? start().finally(() => running.delete(key));
    running.set(key, run);
    return run;
  };
};

const spaced = ({ apartMs, settleMs }: SpacedOptions, run: (id: string) => void): Spaced => {
  const ranAt = new Map<string, number>();
  const waiting = new Map<string, NodeJS.Timeout>();
  return {
    drop: (id) => {
      clearTimeout(waiting.get(id));
      waiting.delete(id);
      ranAt.delete(id);
    },
    soon: (id) => {
      if (waiting.has(id)) return;
      const now = (): void => {
        waiting.delete(id);
        ranAt.set(id, Date.now());
        run(id);
      };
      waiting.set(id, setTimeout(now, Math.max(settleMs, (ranAt.get(id) ?? 0) + apartMs - Date.now())));
    },
  };
};

export const Pace = { kept, shared, spaced, tries, until };
