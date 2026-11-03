import z from "zod";
import { NoticeFeeds } from "~~/server/utils/notices";

const Body = z.object({ ids: z.array(z.string().min(1)).min(1), hidden: z.boolean() });

export default defineEventHandler(async (event): Promise<{ hidden: number }> => {
  const { ids, hidden } = await readValidatedBody(event, (raw) => Body.parse(raw));
  NoticeFeeds.hide(ids, hidden);
  return { hidden: ids.length };
});
