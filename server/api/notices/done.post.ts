import z from "zod";
import { isOwnOrigin } from "~~/server/utils/dock/origin";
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
  if (!isOwnOrigin(getRequestHost(event), getRequestHeader(event, "origin")))
    throw createError({ statusCode: 403, statusMessage: "only the sidecar itself can mark a row done" });
  const { items } = await readValidatedBody(event, (raw) => Body.parse(raw));
  NoticeFeeds.done(items);
  return { done: items.length };
});
