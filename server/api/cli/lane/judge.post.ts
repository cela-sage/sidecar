import z from "zod";
import type { LaneJudged } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = LaneCli.OnTask.extend({
  verdict: z.string(),
  pick: z.number().optional(),
  thread: z.string().optional(),
  settle: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<LaneJudged> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.judge(asked).catch(TaskRoute.refused);
});
