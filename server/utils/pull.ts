import z from "zod";
import { Github } from "../../lib/github.ts";
import { Refusal } from "../../lib/refusal.ts";
import { PullState, type PullSeen } from "../../shared/types/pull.ts";
import type { PullAct } from "../../shared/utils/press/index.ts";
import { Pulls, type PullRef } from "../../shared/utils/pull/index.ts";
import * as Events from "../db/events.ts";
import { githubLooks } from "./github/looks.ts";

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

const refOf = (of: string): PullRef => {
  const ref = Pulls.refOf(of);
  if (!ref) throw new Refusal(`${of} is no PR: name one as owner/repo#64`, 2);
  return ref;
};

const { hold, last, look, view } = githubLooks<PullSeen>({
  changed: ({ of, state }) => Events.publish({ topic: "pull.changed", data: { of, state } }),
  isFinal: ({ state }) => state === "merged",
  isOver: ({ state }) => state === "merged" || state === "closed",
  kind: "pull",
  read: (of) => Github.pull(refOf(of)),
  schema: Seen,
});

const act = async (of: string, how: PullAct): Promise<PullSeen> => {
  await Github.act(refOf(of), how);
  return look(of);
};

export const PullLooks = {
  act,
  hold,
  last,
  view: (given: string): Promise<PullSeen> => view(Pulls.nameOf(refOf(given))),
};
