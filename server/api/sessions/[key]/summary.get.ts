import z from "zod";
import { summaryOf } from "~~/server/utils/conversation/turn/compaction";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ row: z.uuid() });

export default route({ key: Param, query: Query }, async ({ key, query: { row } }): Promise<{ text: string }> => {
  const text = await summaryOf({ key, row });
  if (!text) throw createError({ statusCode: 404, statusMessage: "no summary" });
  return { text };
});
