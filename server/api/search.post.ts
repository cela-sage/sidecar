import z from "zod";
import { Search } from "~~/server/utils/search";
import { SearchMode, type SearchAnswer } from "~~/shared/types/search";

const Ask = z.object({ q: z.string(), mode: z.enum(SearchMode).optional() });

export default defineEventHandler(async (event): Promise<SearchAnswer> => {
  const ask = await readValidatedBody(event, Ask.parse);
  return Search.query(ask);
});
