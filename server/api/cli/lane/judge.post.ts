import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneJudged } from "~~/shared/types/workstream/lane";
import { ClimbCli } from "~~/server/utils/workstream/climb";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({
  verdict: z.string(),
  pick: z.number().optional(),
  thread: z.string().optional(),
  settle: z.boolean().optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneJudged> => ClimbCli.judge(body));
