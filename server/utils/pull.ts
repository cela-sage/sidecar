import { setTimeout as sleep } from "node:timers/promises";
import { isEqual, omit } from "es-toolkit";
import z from "zod";
import { Github } from "../../lib/github.ts";
import { Pace } from "../../lib/pace.ts";
import { Refusal } from "../../lib/refusal.ts";
import { PullState, type PullSeen } from "../../shared/types/pull.ts";
import type { PullAct } from "../../shared/utils/press/index.ts";
import { Pulls, type PullRef } from "../../shared/utils/pull/index.ts";
import { Documents } from "../db/documents.ts";
import * as Events from "../db/events.ts";

const KIND = "pull";
const FRESH_MS = 15_000;
const MINUTE = 60_000;
const PACE = [
  { every: 30_000, until: 10 * MINUTE },
  { every: 2 * MINUTE, until: 120 * MINUTE },
  { every: 10 * MINUTE, until: 24 * 60 * MINUTE },
];

const Seen = z.object({
  at: z.number(),
  checks: z.object({ failed: z.number(), passed: z.number(), waiting: z.number() }),
  of: z.string(),
  state: z.enum(PullState),
  title: z.string(),
  url: z.string(),
  isBlocked: z.boolean().optional(),
  isConflicted: z.boolean().optional(),
  overAt: z.string().optional(),
  review: z.enum(["approved", "asked", "changes"]).optional(),
}) satisfies z.ZodType<PullSeen>;

const askedAt = new Map<string, number>();
const held = new Map<string, number>();
const following = Pace.shared();
const looking = Pace.shared<PullSeen>();

const refOf = (of: string): PullRef => {
  const ref = Pulls.refOf(of);
  if (!ref) throw new Refusal(`${of} is no pull request: name one as owner/repo#64`, 2);
  return ref;
};

const last = (of: string): PullSeen | undefined => Documents.get({ kind: KIND, key: of, schema: Seen });

const isOver = (seen?: PullSeen): boolean => seen?.state === "merged" || seen?.state === "closed";

const read = async (of: string): Promise<PullSeen> => {
  const seen = await Github.pull(refOf(of));
  const was = last(of);
  Documents.put({ kind: KIND, key: of, value: seen });
  if (isEqual(omit(seen, ["at"]), was && omit(was, ["at"]))) return seen;
  if (was) askedAt.set(of, Date.now());
  Events.publish({ topic: "pull.changed", data: { of, state: seen.state } });
  return seen;
};

const look = (of: string): Promise<PullSeen> => looking(of, () => read(of));

const everyOf = (of: string): number | undefined => {
  const quiet = Date.now() - (askedAt.get(of) ?? 0);
  const { every } = PACE.find(({ until }) => quiet < until) ?? {};
  return every ?? (held.get(of) ? PACE.at(-1)?.every : undefined);
};

const keepLooking = async (of: string): Promise<void> => {
  for (let every = everyOf(of); every && !isOver(last(of)); every = everyOf(of)) {
    await sleep(every, undefined, { ref: false });
    await look(of).catch((error: unknown) => console.error(`[pull] ${of} was not read`, error));
  }
};

/** Looks again until it is merged or closed, less often the longer nothing changes, and stops a day after anyone asked. */
const follow = (of: string): void => {
  askedAt.set(of, Date.now());
  void following(of, () => keepLooking(of));
};

const view = async (given: string): Promise<PullSeen> => {
  const of = Pulls.nameOf(refOf(given));
  const seen = last(of);
  if (seen?.state === "merged") return seen;
  const isFresh = !!seen && Date.now() - seen.at < FRESH_MS;
  const now = isFresh ? seen : await look(of);
  follow(of);
  return now;
};

/** Someone waits on it, so it is looked at for as long as that takes. */
const hold = (of: string): (() => void) => {
  held.set(of, (held.get(of) ?? 0) + 1);
  follow(of);
  return () => void held.set(of, (held.get(of) ?? 1) - 1);
};

const act = async (of: string, how: PullAct): Promise<PullSeen> => {
  await Github.act(refOf(of), how);
  return look(of);
};

export const PullLooks = { act, hold, last, view };
