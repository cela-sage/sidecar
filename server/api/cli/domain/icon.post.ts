import z from "zod";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = LaneCli.OnTask.extend({ icon: z.string() });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.setDomainIcon(asked).catch(TaskRoute.refused);
});
