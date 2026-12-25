import { setTimeout as sleep } from "node:timers/promises";

export interface UntilOptions {
  every: number;
  within?: number;
}

export interface Kept<T> {
  /** The answer kept for `key`, read again once it is too old. */
  of: (key: string, read: () => T) => T;
  drop: (key: string) => void;
}

export interface Tries {
  /** Counts a try of `id` from now, or says no while its last one is too recent. */
  take: (id: string) => boolean;
  /** Lets `id` be tried again at once. */
  clear: (id: string) => void;
  /** Does it as the one try of `id`, unless a try is going or was too recent. */
  run: (id: string, act: () => Promise<void>) => Promise<void>;
}

export type SharedRuns<T> = (key: string, start: () => Promise<T>) => Promise<T>;

/** Asks again and again whether it is done, and says whether it was in time. */
const until = async (
  done: () => boolean | Promise<boolean>,
  { every, within = Infinity }: UntilOptions,
): Promise<boolean> => {
  for (const end = Date.now() + within; Date.now() < end; await sleep(every)) if (await done()) return true;
  return false;
};

/** Keeps what costs a read for `ms`, but not a promise that failed. */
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

/** Lets each thing be tried once every `ms`. */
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

/** Gives whoever asks while a run of the same key is going that run, so nothing starts twice. */
const shared = <T = void>(): SharedRuns<T> => {
  const running = new Map<string, Promise<T>>();
  return (key, start) => {
    const run = running.get(key) ?? start().finally(() => running.delete(key));
    running.set(key, run);
    return run;
  };
};

/** When something is done again: `until` it is so, `kept` for a while, in `tries` apart from each other, or in one `shared` run. */
export const Pace = { kept, shared, tries, until };
