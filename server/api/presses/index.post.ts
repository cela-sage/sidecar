import z from "zod";
import { Presses } from "~~/server/utils/press";
import { ownRoute } from "~~/server/utils/route";
import { PressName } from "~~/shared/utils/press";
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
  values: z.record(PressName, z.string()).optional(),
}) satisfies z.ZodType<PressRequest>;

export default ownRoute({ body: Body }, ({ body }): Promise<PressRecord> => Presses.press(body));
