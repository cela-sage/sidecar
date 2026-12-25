import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneHeard } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({
  kind: z.enum(["turn", "message"]),
  text: z.string(),
});

export default route({ body: Body }, ({ body }): Promise<LaneHeard> => LaneCli.heard(body));
