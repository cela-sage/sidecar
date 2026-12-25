import z from "zod";
import { HelperHome } from "~~/server/utils/helper/home";
import { route } from "~~/server/utils/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string(), post: z.string().trim().min(1) });

export default route({ body: Body }, ({ body: { session, post } }): Helper => HelperHome.dismissBy(session, post));
