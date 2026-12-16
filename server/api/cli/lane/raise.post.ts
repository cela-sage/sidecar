import z from "zod";
import type { LaneRaised } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.OnTask.extend({ target: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<LaneRaised> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.raise(asked).catch(TaskRoute.refused);
});
