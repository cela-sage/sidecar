import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Presses } from "~~/server/utils/press";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { PressAct, type PressRequest, type PressRecord } from "~~/shared/types/press";

const Body = z.object({
  conversation: z.string().min(1),
  turn: z.string().min(1),
  channel: z.string().min(1).optional(),
  card: z.number().int().min(0),
  name: z.string().min(1),
  row: z.number().int().min(0).optional(),
  isAll: z.boolean().optional(),
  act: z.enum(PressAct),
  pick: z.string().min(1).optional(),
  text: z.string().trim().min(1).optional(),
  to: z.string().trim().min(1).optional(),
  places: z.record(z.string(), z.string().trim().min(1)).optional(),
}) satisfies z.ZodType<PressRequest>;

export default defineEventHandler(async (event): Promise<PressRecord> => {
  OwnPage.demand(event);
  const ask = await readValidatedBody(event, (raw) => Body.parse(raw));
  return Presses.press(ask).catch(TaskRoute.refused);
});
