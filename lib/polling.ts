import { setTimeout as sleep } from "node:timers/promises";

export interface UntilOptions {
  every: number;
  within?: number;
}

export const until = async (
  done: () => boolean | Promise<boolean>,
  { every, within = Infinity }: UntilOptions,
): Promise<boolean> => {
  for (const end = Date.now() + within; Date.now() < end; await sleep(every)) if (await done()) return true;
  return false;
};
