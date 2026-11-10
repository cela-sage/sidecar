import z from "zod";
import { Search } from "~~/server/utils/search";

const Ask = z.object({ retry: z.boolean().optional() });

export default defineEventHandler(async (event): Promise<{ ok: true }> => {
  const { retry } = await readValidatedBody(event, Ask.parse);
  if (retry) Search.retry();
  else await Search.rebuild();
  return { ok: true };
});
