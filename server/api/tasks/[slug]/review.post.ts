import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { Reviews } from "~~/server/utils/ticket/review";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskChanged } from "~~/shared/types/desk";
import { ReviewVerdict } from "~~/shared/types/workstream/history";
import { filled } from "~~/shared/utils/filled";

const Body = z.object({
  verdict: z.enum(ReviewVerdict),
  note: z.string().trim().optional(),
});

export default ownRoute(
  { slug: Param, body: Body },
  async ({ slug, body: { verdict, note } }): Promise<TaskChanged> => {
    const file = await TaskRoute.task(slug);
    const next = Reviews.judge({ given: file.slug, caller: { who: "YOU" }, verdict, ...filled({ note }) });
    return TaskRoute.changed(next);
  },
);
