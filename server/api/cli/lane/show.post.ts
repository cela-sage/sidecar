import type { LaneShown } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.OnTask;

export default defineEventHandler(async (event): Promise<LaneShown> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.show(asked).catch(TaskRoute.refused);
});
