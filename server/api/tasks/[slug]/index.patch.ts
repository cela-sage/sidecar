import z from "zod";
import { Desk } from "~~/server/utils/desk";
import { Projects } from "~~/server/utils/project";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskPlace } from "~~/server/utils/workstream/place";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskChanged } from "~~/shared/types/desk";
import { TaskState, Tester } from "~~/shared/types/workstream/state";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({
  project: z.string().min(1).optional(),
  state: z.enum(TaskState).optional(),
  testing: z.array(z.enum(Tester)).optional(),
  reason: z.string().trim().min(1).optional(),
  title: z.string().trim().min(1).optional(),
});

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<TaskChanged> => {
  const { project, state, testing, reason, title } = body;
  const file = await TaskRoute.task(slug);
  const caller = { who: "YOU" } as const;
  if (title) {
    return TaskRoute.changed(TaskLane.rename({ given: file.slug, caller, title }));
  }
  if (state) {
    if (state === "unassigned") Desk.cancelHandoff(file.slug);
    const moved = await TaskLane.state({
      given: file.slug,
      caller,
      state,
      ...filled({ reason, testing }),
    });
    return TaskRoute.changed(moved);
  }
  if (!project) {
    Desk.cancelHandoff(file.slug);
    return TaskRoute.changed(await TaskLane.state({ given: file.slug, caller, state: "unassigned" }));
  }
  const next = TaskPlace.assign({ given: file.slug, caller, project });
  const on = Projects.find(next.task.project);
  return TaskRoute.changed(next, on && Desk.handOff({ file: next, project: on }));
});
