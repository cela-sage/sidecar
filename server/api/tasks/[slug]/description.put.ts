import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskDescribed } from "~~/shared/types/desk";

const Body = z.object({ description: z.string() });

export default ownRoute(
  { slug: Param, body: Body },
  async ({ slug: given, body: { description } }): Promise<TaskDescribed> => {
    const { slug } = await TaskRoute.task(given);
    const file = TaskLane.describe({ given: slug, caller: { who: "YOU" }, description });
    return { description: file.description };
  },
);
