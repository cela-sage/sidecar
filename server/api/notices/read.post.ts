import z from "zod";
import { NoticeFeeds } from "~~/server/utils/notices";

const Body = z.object({ ids: z.array(z.string().min(1)).min(1) });

export default defineEventHandler(async (event): Promise<{ read: number }> => {
  const { ids } = await readValidatedBody(event, (raw) => Body.parse(raw));
  NoticeFeeds.read(ids);
  return { read: ids.length };
});
