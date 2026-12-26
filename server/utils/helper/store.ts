import z from "zod";
import { HelperPhase, type Helper } from "../../../shared/types/helper.ts";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { HelperJob, type HelperEvent } from "../../../shared/utils/helper.ts";
import { Moves } from "../conversation/list/move.ts";

const KIND = "helper";

export interface HelperMove extends Pick<Helper, "runs"> {
  event: HelperEvent;
}

const Kept = z.object({
  id: z.string(),
  room: z.string(),
  project: z.string().optional(),
  title: z.string(),
  keys: z.array(z.string()),
  phase: z.enum(HelperPhase),
  runs: z.string().optional(),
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

/** Moves a job on, and tells nobody where it stays as it was. */
const move = (helper: Helper, { event, runs }: HelperMove): Helper => {
  const phase = HelperJob.next(helper.phase, event);
  const left = phase === "working" ? runs : undefined;
  return phase === helper.phase && left === helper.runs ? helper : put({ ...helper, phase, runs: left });
};

export const HelperStore = { all, byKey, move, of, put };
