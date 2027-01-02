import { setTimeout as sleep } from "node:timers/promises";
import { isEqual, omit } from "es-toolkit";
import type z from "zod";
import { Pace } from "../../../lib/pace.ts";
import { Documents } from "../../db/documents.ts";

const FRESH_MS = 15_000;
const MINUTE = 60_000;
const PACE = [
  { every: 30_000, until: 10 * MINUTE },
  { every: 2 * MINUTE, until: 120 * MINUTE },
  { every: 10 * MINUTE, until: 24 * 60 * MINUTE },
];

export interface GithubLooksOptions<T extends { at: number }> {
  changed: (seen: T) => void;
  isOver: (seen: T) => boolean;
  kind: string;
  read: (of: string) => Promise<T>;
  schema: z.ZodType<T>;
  isFinal?: (seen: T) => boolean;
}

export interface GithubLooks<T> {
  hold: (of: string) => () => void;
  last: (of: string) => T | undefined;
  look: (of: string) => Promise<T>;
  view: (of: string) => Promise<T>;
}

/** Looks at a thing on GitHub, and again until it is over, less often the longer nothing changes. */
export const githubLooks = <T extends { at: number }>({
  changed,
  isFinal = () => false,
  isOver,
  kind,
  read,
  schema,
}: GithubLooksOptions<T>): GithubLooks<T> => {
  const askedAt = new Map<string, number>();
  const held = new Map<string, number>();
  const following = Pace.shared();
  const looking = Pace.shared<T>();

  const last = (of: string): T | undefined => Documents.get({ kind, key: of, schema });

  const readNow = async (of: string): Promise<T> => {
    const seen = await read(of);
    const was = last(of);
    Documents.put({ kind, key: of, value: seen });
    if (isEqual(omit(seen, ["at"]), was && omit(was, ["at"]))) return seen;
    if (was) askedAt.set(of, Date.now());
    changed(seen);
    return seen;
  };

  const look = (of: string): Promise<T> => looking(of, () => readNow(of));

  const everyOf = (of: string): number | undefined => {
    const quiet = Date.now() - (askedAt.get(of) ?? 0);
    const { every } = PACE.find(({ until }) => quiet < until) ?? {};
    return every ?? (held.get(of) ? PACE.at(-1)?.every : undefined);
  };

  const isDone = (of: string): boolean => {
    const seen = last(of);
    return !!seen && isOver(seen);
  };

  const keepLooking = async (of: string): Promise<void> => {
    for (let every = everyOf(of); every && !isDone(of); every = everyOf(of)) {
      await sleep(every, undefined, { ref: false });
      await look(of).catch((error: unknown) => console.error(`[${kind}] ${of} was not read`, error));
    }
  };

  const follow = (of: string): void => {
    askedAt.set(of, Date.now());
    void following(of, () => keepLooking(of));
  };

  const view = async (of: string): Promise<T> => {
    const seen = last(of);
    if (seen && isFinal(seen)) return seen;
    const now = seen && Date.now() - seen.at < FRESH_MS ? seen : await look(of);
    follow(of);
    return now;
  };

  /** Someone waits on it, so it is looked at for as long as that takes. */
  const hold = (of: string): (() => void) => {
    held.set(of, (held.get(of) ?? 0) + 1);
    follow(of);
    return () => void held.set(of, (held.get(of) ?? 1) - 1);
  };

  return { hold, last, look, view };
};
