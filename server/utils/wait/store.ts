import { sortBy } from "es-toolkit";
import z from "zod";
import { WaitEvent, type Wait } from "../../../shared/types/wait.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";

const KIND = "wait";
const KEPT = 200;

const Kept = z.object({
  id: z.string(),
  key: z.string(),
  at: z.number(),
  event: z.enum(WaitEvent),
  of: z.string(),
  about: z.string().optional(),
  ended: z.object({ at: z.number(), isMet: z.boolean(), isTold: z.boolean().optional(), line: z.string() }).optional(),
}) satisfies z.ZodType<Wait>;

const all = (): Wait[] =>
  sortBy(
    Documents.all(KIND, Kept).map(({ value }) => value),
    ["at"],
  );

const of = (key: string): Wait[] => {
  const latest = Moves.latest(key);
  return all().filter((one) => Moves.latest(one.key) === latest);
};

const told = (key: string): void => Events.publish({ topic: "wait.changed", key, data: { key } });

const prune = (): void => {
  const over = all().filter(({ ended }) => ended?.isTold);
  for (const { id } of over.slice(0, -KEPT)) Documents.drop(KIND, id);
};

const put = (wait: Wait): Wait => {
  Documents.put({ kind: KIND, key: wait.id, value: wait });
  if (wait.ended) prune();
  told(Moves.latest(wait.key));
  return wait;
};

const drop = ({ id, key }: Wait): void => {
  Documents.drop(KIND, id);
  told(Moves.latest(key));
};

export const WaitStore = { all, drop, of, put };
