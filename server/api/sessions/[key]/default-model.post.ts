import z from "zod";
import { DefaultModel } from "~~/server/utils/sessions/default-model";

const Body = z.object({ model: z.string().optional() });

export default defineEventHandler(async (event): Promise<{ restored: true }> => {
  const { model } = await readValidatedBody(event, (raw) => Body.parse(raw));
  DefaultModel.restore(model);
  return { restored: true };
});
