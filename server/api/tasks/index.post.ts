import z from "zod";
import { ownRoute } from "~~/server/utils/route";
import { TaskPlace } from "~~/server/utils/workstream/place";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskChanged } from "~~/shared/types/desk";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({
  title: z.string().trim().min(1).max(160),
  project: z.string().min(1).optional(),
  bug: z.boolean().optional(),
});

export default ownRoute({ body: Body }, async ({ body }): Promise<TaskChanged & { slug: string }> => {
  const { title, project, bug } = body;
  const caller = { who: "YOU" } as const;
  const created = TaskLane.create({ title, caller, ...filled({ bug }) });
  const filed = project ? TaskPlace.assign({ given: created.slug, caller, project }) : created;
  return { ...(await TaskRoute.changed(filed)), slug: filed.slug };
});
