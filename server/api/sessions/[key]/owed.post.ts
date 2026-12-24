import z from "zod";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { Owed } from "~~/server/utils/conversation/reach/owed";
import type { OwedAnswer } from "~~/shared/types/conversation/sent";

const Body = z.object({ words: z.array(z.object({ at: z.number(), note: z.string().optional() })) });

export default defineEventHandler(async (event): Promise<OwedAnswer> => {
  const key = getRouterParam(event, "key") || "";
  const { words } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return isKey(key) ? Owed.of(key, words) : {};
});
