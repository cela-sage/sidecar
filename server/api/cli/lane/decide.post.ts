import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneDecided } from "~~/shared/types/workstream/lane";
import { ClimbCli } from "~~/server/utils/workstream/climb";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({
  answer: z.string(),
  thread: z.string().optional(),
  typed: z.boolean().optional(),
  told: z.string().optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneDecided> => ClimbCli.decide(body));
