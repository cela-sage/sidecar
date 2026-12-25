import z from "zod";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { Palette } from "~~/shared/utils/look";

const Body = LaneCli.OnTask.extend({ color: z.enum(Palette.COLORS) });

export default route({ body: Body }, ({ body }): Promise<{ slug: string }> => LaneCli.colorDomain(body));
