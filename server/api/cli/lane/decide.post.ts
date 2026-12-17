import z from "zod";
import type { LaneDecided } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.OnTask.extend({
  answer: z.string(),
  thread: z.string().optional(),
  typed: z.boolean().optional(),
  told: z.string().optional(),
});

export default defineEventHandler(async (event): Promise<LaneDecided> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.decide(asked).catch(TaskRoute.refused);
});
