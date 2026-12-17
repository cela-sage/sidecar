import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Domains } from "~~/server/utils/project/domain";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = z.object({ emoji: z.string() });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  OwnPage.demand(event);
  const { emoji } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    return { slug: Domains.setEmoji({ slug: getRouterParam(event, "slug") ?? "", emoji }).slug };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
