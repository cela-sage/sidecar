import z from "zod";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({ icon: z.string() });

export default route({ body: Body }, ({ body }): Promise<{ slug: string }> => LaneCli.setDomainIcon(body));
