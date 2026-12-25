import z from "zod";
import { DefaultModel } from "~~/server/utils/model/default";
import { route } from "~~/server/utils/route";

const Body = z.object({
  effortLevel: z.string().optional(),
  model: z.string().optional(),
  modelSettings: z.record(z.string(), z.unknown()).optional(),
});

export default route({ body: Body }, ({ body }): { restored: true } => {
  DefaultModel.putBack(body);
  return { restored: true };
});
