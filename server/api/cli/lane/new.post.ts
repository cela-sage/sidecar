import z from "zod";
import type { LaneCreated } from "~~/lib/sidecar/lane";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskFiling } from "~~/server/utils/tasks/filing";
import { TaskRoute } from "~~/server/utils/tasks/route";
import { WorkstreamKind } from "~~/shared/types/task";

const Body = LaneCli.Asked.extend({
  title: z.string(),
  description: z.string().optional(),
  kind: z.enum(WorkstreamKind),
  bug: z.boolean().optional(),
  parent: z.string().min(1).optional(),
  domain: z.string().min(1).optional(),
  cwd: z.string().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<LaneCreated> => {
  const asked = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await TaskFiling.create(asked).catch(TaskRoute.refused);
});
