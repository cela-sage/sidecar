import { TaskRoute } from "~~/server/utils/workstream/route";
import { TaskStanding } from "~~/server/utils/workstream/standing";
import type { TaskStands } from "~~/shared/types/workstream/history";

export default defineEventHandler(async (event): Promise<{ stands?: TaskStands }> => {
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const stands = await TaskStanding.of({ slug: file.slug, title: file.title, state: file.task.state });
  return stands ? { stands } : {};
});
