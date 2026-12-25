import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneCreated } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskFiling } from "~~/server/utils/tasks/filing";
import { WorkstreamKind } from "~~/shared/types/workstream/state";

const Body = LaneCli.Asked.extend({
  title: z.string(),
  description: z.string().optional(),
  kind: z.enum(WorkstreamKind),
  bug: z.boolean().optional(),
  parent: z.string().min(1).optional(),
  domain: z.string().min(1).optional(),
  cwd: z.string().min(1).optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneCreated> => TaskFiling.create(body));
