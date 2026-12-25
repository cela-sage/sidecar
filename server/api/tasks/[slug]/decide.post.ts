import z from "zod";
import { TaskLane } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskDecided } from "~~/shared/types/workstream/history";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { Param, ownRoute } from "~~/server/utils/route";

const Body = z
  .object({ thread: z.string().min(1), option: z.number().int().positive().optional(), text: z.string().optional() })
  .refine((body) => !!body.option || !!body.text?.trim(), "an option or your own words");

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<TaskDecided> => {
  const { option, text = "", thread } = body;
  const file = await TaskRoute.task(slug);
  const answer = option ? String(option) : text;
  const decided = TaskLane.decide({ given: file.slug, caller: { who: "YOU" }, answer, thread });
  return {
    text: decided.text,
    state: decided.file.task.state,
    told: await TaskLane.tell(decided, { fromPlugin: OwnPage.ORIGIN }),
  };
});
