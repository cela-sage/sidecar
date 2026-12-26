import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneAsked } from "~~/shared/types/workstream/lane";
import { ClimbCli } from "~~/server/utils/workstream/climb";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { AskKind } from "~~/shared/types/workstream/state";

const Body = LaneCli.OnTask.extend({
  kind: z.enum(AskKind),
  text: z.string(),
  options: z.array(z.string()),
  quote: z.string().optional(),
});

export default route({ body: Body }, ({ body }): Promise<LaneAsked> => ClimbCli.escalate(body));
