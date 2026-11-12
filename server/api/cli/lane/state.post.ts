import z from "zod";
import type { LaneFiled } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { TaskState, Tester } from "~~/shared/types/task";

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
