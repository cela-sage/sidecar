import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskState, Tester } from "~~/shared/types/workstream/state";

const Body = LaneCli.OnTask.extend({
  state: z.enum(TaskState),
  reason: z.string().optional(),
  on: z.string().optional(),
  testing: z.array(z.enum(Tester)).optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneFiled> => LaneCli.state(body));
