import { OwnPage } from "~~/server/utils/artifact/own-page";
import { isKey } from "~~/server/utils/conversation/list/paths";
import { removeSession, type Removal } from "~~/server/utils/conversation/process/removal";

export default defineEventHandler(async (event): Promise<Removal> => {
  OwnPage.demand(event);
  const key = getRouterParam(event, "key") || "";
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  const outcome = await removeSession(key);
  if (outcome.refused) throw createError({ statusCode: 409, statusMessage: outcome.refused, data: outcome });
  return outcome;
});
