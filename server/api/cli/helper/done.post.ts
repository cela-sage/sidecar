import z from "zod";
import { HelperWork } from "~~/server/utils/helper/work";
import { route } from "~~/server/utils/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string(), result: z.string().trim().min(1).optional() });

export default route({ body: Body }, ({ body }): Promise<Helper> => HelperWork.done(body));
