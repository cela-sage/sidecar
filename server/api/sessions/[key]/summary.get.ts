import z from "zod";
import { CompactSummary } from "~~/server/utils/conversation/compact/summary";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ row: z.uuid() });

export default route({ key: Param, query: Query }, async ({ key, query: { row } }): Promise<{ text: string }> => {
  const text = await CompactSummary.shown({ key, row });
  if (!text) throw createError({ statusCode: 404, statusMessage: "no summary" });
  return { text };
});
