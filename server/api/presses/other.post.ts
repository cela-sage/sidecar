import z from "zod";
import { Presses } from "~~/server/utils/press";
import { ownRoute } from "~~/server/utils/route";
import type { PressRecord, PressSpot } from "~~/shared/types/press";

const Body = z.object({
  conversation: z.string().min(1),
  turn: z.string().min(1),
  card: z.number().int().min(0),
}) satisfies z.ZodType<PressSpot>;

export default ownRoute({ body: Body }, ({ body }): Promise<PressRecord> => Presses.askHelper(body));
