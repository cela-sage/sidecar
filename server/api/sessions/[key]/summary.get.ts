import z from "zod";
import { AssignmentBook } from "~~/server/utils/conversation/assignment/book";
import { CompactSummary } from "~~/server/utils/conversation/compact/summary";
import { Param, route } from "~~/server/utils/route";

const Query = z.object({ row: z.uuid() });

export default route({ key: Param, query: Query }, async ({ key, query: { row } }): Promise<{ text: string }> => {
  for (const chat of [key, ...AssignmentBook.earlierOf(key)]) {
    const text = await CompactSummary.shown({ key: chat, row });
    if (text) return { text };
  }
  throw createError({ statusCode: 404, statusMessage: "no summary" });
});
