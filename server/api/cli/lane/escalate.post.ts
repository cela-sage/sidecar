import z from "zod";
import type { LaneAsked } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { AskKind } from "~~/shared/types/task";

const Body = LaneCli.OnTask.extend({
  kind: z.enum(AskKind),
  text: z.string(),
  options: z.array(z.string()),
  quote: z.string().optional(),
});

export default defineEventHandler(async (event): Promise<LaneAsked> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.escalate(asked).catch(TaskRoute.refused);
});
