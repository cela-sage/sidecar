import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Reviews } from "~~/server/utils/ticket/review";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskChanged } from "~~/shared/types/desk";
import { ReviewVerdict } from "~~/shared/types/workstream/history";

const Body = z.object({
  verdict: z.enum(ReviewVerdict),
  note: z.string().trim().optional(),
});

export default defineEventHandler(async (event): Promise<TaskChanged> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { verdict, note } = await readValidatedBody(event, (raw) => Body.parse(raw));
  try {
    const next = Reviews.judge({ given: file.slug, caller: { who: "YOU" }, verdict, ...(note ? { note } : {}) });
    return TaskRoute.changed(file.slug, {
      state: next.task.state,
      ...(next.task.project ? { project: next.task.project } : {}),
    });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
