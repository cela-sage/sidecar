import z from "zod";
import { PressStore, PressVersions } from "~~/server/utils/press";
import type { PressBook } from "~~/shared/types/press";

const Query = z.object({ conversation: z.string().min(1) });

export default defineEventHandler(async (event): Promise<PressBook> => {
  const { conversation } = await getValidatedQuery(event, (raw) => Query.parse(raw));
  return { records: PressStore.all(conversation), versions: await PressVersions.of(conversation) };
});
