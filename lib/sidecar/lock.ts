import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { isObject } from "../text.ts";

export interface Holding<T> {
  file: string;
  run: () => Promise<T>;
  waited: (seconds: number) => void;
  waiting?: () => void;
  patienceSeconds?: number;
}

const isHeld = (error: unknown): boolean => isObject(error) && error.code === "ELOCKED";

const isAlive = (pid: number): boolean => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return isObject(error) && error.code === "EPERM";
  }
};

// Imported here because every `sidecar` command loads this file, and a checkout not yet installed must still answer them.
const around = async <T>({ file, run, waited, waiting, patienceSeconds = 300 }: Holding<T>): Promise<T> => {
  const { default: Lockfile } = await import("proper-lockfile");
  mkdirSync(dirname(file), { recursive: true });
  if (waiting && (await Lockfile.check(file, { realpath: false }))) waiting();
  const started = Date.now();
  const release = await Lockfile.lock(file, {
    realpath: false,
    retries: { retries: patienceSeconds, factor: 1, minTimeout: 1000, maxTimeout: 1000 },
    onCompromised: (error) => console.error(`the lock on ${file} was lost`, error),
  });
  const seconds = Math.round((Date.now() - started) / 1000);
  if (seconds) waited(seconds);
  return run().finally(() => release().catch(() => undefined));
};

export const Lock = { around, isAlive, isHeld };
