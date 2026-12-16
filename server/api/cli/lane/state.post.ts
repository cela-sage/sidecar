import z from "zod";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { TaskState, Tester } from "~~/shared/types/workstream/state";

const Body = LaneCli.OnTask.extend({
  state: z.enum(TaskState),
  reason: z.string().optional(),
  on: z.string().optional(),
  testing: z.array(z.enum(Tester)).optional(),
});

export default defineEventHandler(async (event): Promise<LaneFiled> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.state(asked).catch(TaskRoute.refused);
});
