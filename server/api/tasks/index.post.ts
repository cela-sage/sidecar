import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskChanged } from "~~/shared/types/desk";

const Body = z.object({
  title: z.string().trim().min(1).max(160),
  project: z.string().min(1).optional(),
  bug: z.boolean().optional(),
});

export default defineEventHandler(async (event): Promise<TaskChanged & { slug: string }> => {
  OwnPage.demand(event);
  const { title, project, bug } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const caller = { who: "YOU" } as const;
  const created = TaskLane.create({ title, caller, ...(bug ? { bug } : {}) });
  try {
    const filed = project ? TaskLane.assign({ given: created.slug, caller, project }) : created;
    return TaskRoute.changed(created.slug, {
      slug: created.slug,
      state: filed.task.state,
      ...(filed.task.project ? { project: filed.task.project } : {}),
    });
  } catch (error) {
    return TaskRoute.refused(error);
  }
});
