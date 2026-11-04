import z from "zod";
import { TaskLane } from "~~/server/utils/tasks/lane";
import { TaskRoute } from "~~/server/utils/tasks/route";
import type { TaskDescribed } from "~~/shared/types/desk";
import { OwnPage } from "~~/server/utils/own-page";

const Body = z.object({ description: z.string() });

export default defineEventHandler(async (event): Promise<TaskDescribed> => {
  OwnPage.demand(event);
  const { slug } = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { description } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const file = await Promise.resolve()
    .then(() => TaskLane.describe({ given: slug, caller: { who: "YOU" }, description }))
    .catch(TaskRoute.refused);
  return { description: file.description };
});
