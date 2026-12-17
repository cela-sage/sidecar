import z from "zod";
import type { LaneAsked } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { AskKind } from "~~/shared/types/workstream/state";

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
