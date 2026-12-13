import z from "zod";
import { PressStore } from "~~/server/utils/press";
import type { PressRecords } from "~~/shared/types/press";

const Query = z.object({ conversation: z.string().min(1) });

export default defineEventHandler(async (event): Promise<PressRecords> => {
  const { conversation } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return PressStore.all(conversation);
});
