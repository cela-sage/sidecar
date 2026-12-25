import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneRaised } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({ target: z.string().trim().min(1) });

export default route({ body: Body }, ({ body }): Promise<LaneRaised> => LaneCli.raise(body));
