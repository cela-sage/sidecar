import * as Events from "~~/server/db/events";
import { Desk } from "~~/server/utils/desk";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskRemoved } from "~~/shared/types/desk";
import { OwnPage } from "~~/server/utils/artifact/own-page";

export default defineEventHandler(async (event): Promise<TaskRemoved> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  Desk.cancelHandoff(file.slug);
  const { stopped } = await TaskLane.remove({ given: file.slug, caller: { who: "YOU" } }).catch(TaskRoute.refused);
  Events.publish({ topic: "task.changed", data: { slug: file.slug, state: file.task.state } });
  return { trashed: true, stopped };
});
