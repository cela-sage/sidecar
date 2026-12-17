import { TaskHistory } from "~~/server/utils/workstream/history";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { HistoryEntry } from "~~/shared/types/workstream/history";

export default defineEventHandler(async (event): Promise<{ entries: HistoryEntry[] }> => {
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  return { entries: TaskHistory.read(file.slug) };
});
