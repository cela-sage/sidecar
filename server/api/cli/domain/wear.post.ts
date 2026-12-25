import z from "zod";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({ told: z.string().trim().min(1).max(200) });

export default route({ body: Body }, ({ body }): Promise<{ slug: string }> => LaneCli.dressLead(body));
