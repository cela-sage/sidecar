import z from "zod";
import { TaskAsks } from "~~/server/utils/workstream/asks";
import { TaskRoute } from "~~/server/utils/workstream/route";
import type { TaskDecided } from "~~/shared/types/workstream/history";
import { Param, ownRoute } from "~~/server/utils/route";

const Body = z
  .object({ thread: z.string().min(1), option: z.number().int().positive().optional(), text: z.string().optional() })
  .refine((body) => !!body.option || !!body.text?.trim(), "an option or your own words");

export default ownRoute({ slug: Param, body: Body }, async ({ slug, body }): Promise<TaskDecided> => {
  const { option, text = "", thread } = body;
  const file = await TaskRoute.task(slug);
  return TaskAsks.answer({ given: file.slug, answer: option ? String(option) : text, thread });
});
