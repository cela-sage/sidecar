import z from "zod";
import { summaryOf } from "~~/server/utils/conversation/turn/compaction";

const Query = z.object({ row: z.uuid() });

export default defineEventHandler(async (event): Promise<{ text: string }> => {
  const key = getRouterParam(event, "key") || "";
  const { row } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  const text = await summaryOf({ key, row });
  if (!text) throw createError({ statusCode: 404, statusMessage: "no summary" });
  return { text };
});
