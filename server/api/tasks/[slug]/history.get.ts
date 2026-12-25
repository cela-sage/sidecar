import { Param, route } from "~~/server/utils/route";
import { TaskHistory } from "~~/server/utils/workstream/history";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { HistoryEntry } from "~~/shared/types/workstream/history";

export default route({ slug: Param }, async ({ slug }): Promise<{ entries: HistoryEntry[] }> => {
  const file = await TaskRoute.task(slug);
  return { entries: TaskHistory.read(file.slug) };
});
