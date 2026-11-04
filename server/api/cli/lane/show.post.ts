import type { LaneShown } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = LaneCli.OnTask;

export default defineEventHandler(async (event): Promise<LaneShown> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.show(asked).catch(TaskRoute.refused);
});
