import z from "zod";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({ emoji: z.string() });

export default route({ body: Body }, ({ body }): Promise<{ slug: string }> => LaneCli.setDomainEmoji(body));
