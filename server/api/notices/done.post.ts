import z from "zod";
import { NoticeFeeds } from "~~/server/utils/notices";

const Item = z.object({
  id: z.string().min(1),
  slug: z.string().min(1).optional(),
  who: z.string(),
  where: z.string(),
  what: z.string(),
});
const Body = z.object({ items: z.array(Item).min(1) });

export default defineEventHandler(async (event): Promise<{ done: number }> => {
  const { items } = await readValidatedBody(event, (raw) => Body.parse(raw));
  NoticeFeeds.done(items);
  return { done: items.length };
});
