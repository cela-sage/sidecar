import z from "zod";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskDescribed } from "~~/shared/types/desk";
import { OwnPage } from "~~/server/utils/artifact/own-page";

const Body = z.object({ description: z.string() });

export default defineEventHandler(async (event): Promise<TaskDescribed> => {
  OwnPage.demand(event);
  const { slug } = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { description } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    const file = TaskLane.describe({ given: slug, caller: { who: "YOU" }, description });
    return { description: file.description };
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
