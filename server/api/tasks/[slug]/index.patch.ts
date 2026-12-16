import z from "zod";
import { Desk } from "~~/server/utils/desk";
import { Projects } from "~~/server/utils/project";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskChanged } from "~~/shared/types/desk";
import { TaskState, Tester, type TaskFile } from "~~/shared/types/workstream/state";
import { OwnPage } from "~~/server/utils/artifact/own-page";

const Body = z.object({
  project: z.string().min(1).optional(),
  state: z.enum(TaskState).optional(),
  testing: z.array(z.enum(Tester)).optional(),
  reason: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).optional(),
});

export default defineEventHandler(async (event): Promise<TaskChanged> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { project, state, testing, reason, title } = await readValidatedBody(event, (raw) => Body.parse(raw ?? {}));
  const caller = { who: "YOU" } as const;
  if (title) {
    try {
      const renamed = TaskLane.rename({ given: file.slug, caller, title });
      return TaskRoute.changed(file.slug, {
        state: renamed.task.state,
        ...(renamed.task.project ? { project: renamed.task.project } : {}),
      });
    } catch (error) {
      return TaskRoute.refused(error);
    }
  }
  if (state) {
    if (state === "unassigned") Desk.cancelHandoff(file.slug);
    try {
      const moved = await TaskLane.state({
        given: file.slug,
        caller,
        state,
        ...(reason ? { reason } : {}),
        ...(testing ? { testing } : {}),
      });
      return TaskRoute.changed(file.slug, {
        state: moved.task.state,
        ...(moved.task.project ? { project: moved.task.project } : {}),
      });
    } catch (error) {
      return TaskRoute.refused(error);
    }
  }
  if (!project) {
    Desk.cancelHandoff(file.slug);
    const back = await TaskLane.state({ given: file.slug, caller, state: "unassigned" });
    return TaskRoute.changed(file.slug, { state: back.task.state });
  }
  let next: TaskFile;
  try {
    next = TaskLane.assign({ given: file.slug, caller, project });
  } catch (error) {
    return TaskRoute.refused(error);
  }
  const on = Projects.find(next.task.project);
  return TaskRoute.changed(file.slug, {
    state: next.task.state,
    project: next.task.project,
    ...(on ? Desk.handOff({ file: next, project: on }) : {}),
  });
});
