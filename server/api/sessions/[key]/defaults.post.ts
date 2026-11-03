import z from "zod";
import { DefaultModel } from "~~/server/utils/sessions/default-model";

const Body = z.object({
  effortLevel: z.string().optional(),
  model: z.string().optional(),
  modelSettings: z.record(z.string(), z.unknown()).optional(),
});

export default defineEventHandler(async (event): Promise<{ restored: true }> => {
  DefaultModel.putBack(await readValidatedBody(event, (raw) => Body.parse(raw)));
  return { restored: true };
});
