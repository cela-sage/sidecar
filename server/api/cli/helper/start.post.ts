import z from "zod";
import { HelperStarts } from "~~/server/utils/helper/start";
import { route } from "~~/server/utils/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string(), title: z.string().trim().min(1), brief: z.string().trim().min(1) });

export default route({ body: Body }, ({ body }): Promise<Helper> => HelperStarts.byChief(body));
