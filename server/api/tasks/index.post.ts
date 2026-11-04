import z from "zod";
import { OwnPage } from "~~/server/utils/own-page";
import { TaskLane } from "~~/server/utils/tasks/lane";

const Body = z.object({ title: z.string().trim().min(1).max(160) });

export default defineEventHandler(async (event): Promise<{ slug: string }> => {
  OwnPage.demand(event);
  const { title } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return { slug: TaskLane.create({ title, caller: { who: "YOU" } }).slug };
});
