import z from "zod";
import { route } from "~~/server/utils/route";
import { Search } from "~~/server/utils/search";

const Ask = z.object({ retry: z.boolean().optional() });

export default route({ body: Ask }, async ({ body: { retry } }): Promise<{ ok: true }> => {
  if (retry) await Search.retry();
  else await Search.rebuild();
  return { ok: true };
});
