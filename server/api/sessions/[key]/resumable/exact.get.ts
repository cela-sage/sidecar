import z from "zod";
import { Resumable } from "~~/server/utils/conversation/process/resumable";
import type { ResumableRow } from "~~/shared/types/conversation/resumable";

const Query = z.object({ words: z.string().min(1) });

export default defineEventHandler(async (event): Promise<ResumableRow | undefined> => {
  const { words } = await getValidatedQuery(event, Query.parse);
  return Resumable.exact(getRouterParam(event, "key") || "", words);
});
