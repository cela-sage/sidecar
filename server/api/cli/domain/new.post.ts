import z from "zod";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({
  name: z.string(),
  project: z.string().min(1),
  note: z.string().optional(),
  scope: z.string().transform((text) => ({ text })),
});

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.openDomain(asked).catch(TaskRoute.refused);
});
