import z from "zod";
import { TaskLane, type Decided } from "~~/server/utils/workstream/lane";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskDecided } from "~~/shared/types/workstream/history";
import { OwnPage } from "~~/server/utils/artifact/own-page";

const Body = z
  .object({ thread: z.string().min(1), option: z.number().int().positive().optional(), text: z.string().optional() })
  .refine((body) => !!body.option || !!body.text?.trim(), "an option or your own words");

export default defineEventHandler(async (event): Promise<TaskDecided> => {
  OwnPage.demand(event);
  const file = await TaskRoute.task(getRouterParam(event, "slug") ?? "");
  const { option, text = "", thread } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const answer = option ? String(option) : text;
  let decided: Decided;
  try {
    decided = TaskLane.decide({ given: file.slug, caller: { who: "YOU" }, answer, thread });
  } catch (error) {
    return TaskRoute.refused(error);
  }
  return {
    text: decided.text,
    state: decided.file.task.state,
    told: await TaskLane.tell(decided, { fromPlugin: OwnPage.ORIGIN }),
  };
});
