import z from "zod";
import type { LaneHeard } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({
  kind: z.enum(["turn", "message"]),
  text: z.string(),
});

export default defineEventHandler(async (event): Promise<LaneHeard> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.heard(asked).catch(TaskRoute.refused);
});
