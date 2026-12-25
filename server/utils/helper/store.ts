import z from "zod";
import { HelperPhase, type Helper } from "../../../shared/types/helper.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";

const KIND = "helper";

const Kept = z.object({
  id: z.string(),
  room: z.string(),
  project: z.string(),
  title: z.string(),
  keys: z.array(z.string()),
  phase: z.enum(HelperPhase),
  startedAt: z.string(),
  doneAt: z.string().optional(),
}) satisfies z.ZodType<Helper>;

const all = (): Helper[] => {
  const latest = Moves.follow();
  return Documents.all(KIND, Kept).map(({ value }) => ({ ...value, keys: value.keys.map(latest) }));
};

const of = (id: string): Helper | undefined => all().find((one) => one.id === id);

const byKey = (given: string): Helper | undefined => {
  const key = Moves.latest(given);
  return all().find(({ keys }) => keys.includes(key));
};

const put = (helper: Helper): Helper => {
  Documents.put({ kind: KIND, key: helper.id, value: helper });
  Events.publish({ topic: "helper.changed", data: { id: helper.id } });
  return helper;
};

export const HelperStore = { all, byKey, of, put };
