import { setTimeout as sleep } from "node:timers/promises";

const CAP_MS = 120_000;

const held = new Map<string, Promise<void>>();

const hold = (key: string, until: Promise<void>): void => {
  held.set(key, until);
  void until.finally(() => {
    if (held.get(key) === until) held.delete(key);
  });
};

const until = async (key: string): Promise<void> => {
  const one = held.get(key);
  if (one) await Promise.race([one, sleep(CAP_MS, undefined, { ref: false })]);
};

export const Holds = { hold, until };
