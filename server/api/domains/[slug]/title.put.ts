import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { Domains } from "~~/server/utils/tasks/domains";
import { TaskLane } from "~~/server/utils/tasks/lane";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Body = z.object({ title: z.string() });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  OwnPage.demand(event);
  const { title } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    const given = Domains.bySlug(getRouterParam(event, "slug") ?? "").slug;
    return { slug: TaskLane.rename({ given, caller: { who: "YOU" }, title }).slug };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
