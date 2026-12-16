import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Domains } from "~~/server/utils/project/domain";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";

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
