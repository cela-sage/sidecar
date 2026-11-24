import z from "zod";
import type { LaneRaised } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = LaneCli.OnTask.extend({ target: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<LaneRaised> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.raise(asked).catch(TaskRoute.refused);
});
