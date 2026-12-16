import z from "zod";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";
import { WorkstreamKind } from "~~/shared/types/workstream/state";

const Body = LaneCli.OnTask.extend({
  kind: z.enum(WorkstreamKind),
});

export default defineEventHandler(async (event): Promise<LaneFiled> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await LaneCli.kind(asked).catch(TaskRoute.refused);
});
