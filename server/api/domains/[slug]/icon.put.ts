import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Domains } from "~~/server/utils/project/domain";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({ icon: z.string() });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  OwnPage.demand(event);
  const { icon } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return { slug: Domains.setIcon({ slug: getRouterParam(event, "slug") ?? "", icon }).slug };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
