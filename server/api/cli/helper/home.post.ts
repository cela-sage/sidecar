import z from "zod";
import { HelperHome } from "~~/server/utils/helper/home";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { Helper } from "~~/shared/types/helper";

const Body = z.object({ session: z.string(), post: z.string().trim().min(1) });

export default defineEventHandler(async (event): Promise<Helper> => {
  const { session, post } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return HelperHome.dismissBy(session, post);
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
