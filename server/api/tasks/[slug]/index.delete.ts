import { Desk } from "~~/server/utils/desk";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskRecord } from "~~/server/utils/tasks/record";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskRemoved } from "~~/shared/types/desk";

export default ownRoute({ slug: Param }, async ({ slug }): Promise<TaskRemoved> => {
  const file = await TaskRoute.task(slug);
  Desk.cancelHandoff(file.slug);
  const { stopped } = await TaskLane.remove({ given: file.slug, caller: { who: "YOU" } });
  TaskRecord.changed(file);
  return { trashed: true, stopped };
});
