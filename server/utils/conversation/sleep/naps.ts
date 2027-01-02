import z from "zod";
import { Documents } from "../../../db/documents.ts";

const KIND = "nap";
const Nap = z.object({});

const falling = new Set<string>();

const has = (key: string): boolean => !!Documents.at(KIND, key);

const all = (): Set<string> => new Set(Documents.all(KIND, Nap).map(({ key }) => key));

const isFalling = (key: string): boolean => falling.has(key);

const over = (key: string): void => void Documents.drop(KIND, key);

const overAll = (): void => {
  for (const key of all()) over(key);
};

/** Notes who falls asleep by itself before its process goes, and whoever writes to it meanwhile waits until that is over. */
const during = async (key: string, stop: () => Promise<void>): Promise<void> => {
  falling.add(key);
  Documents.put({ kind: KIND, key, value: {} });
  try {
    await stop();
  } catch (error) {
    Documents.drop(KIND, key);
    throw error;
  } finally {
    falling.delete(key);
  }
};

/** Agents that went to sleep because it was quiet, which nobody took offline. */
export const Naps = { all, during, has, isFalling, over, overAll };
