import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  const asked = await readValidatedBody(event, (raw) => LaneCli.OnTask.parse(raw));
  return await LaneCli.dismissDomain(asked).catch(TaskRoute.refused);
});
