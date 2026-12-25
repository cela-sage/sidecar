import { isKey } from "~~/server/utils/conversation/list/paths";
import { removeSession, type Removal } from "~~/server/utils/conversation/process/removal";
import { Param, ownRoute } from "~~/server/utils/route";

export default ownRoute({ key: Param }, async ({ key }): Promise<Removal> => {
  if (!isKey(key)) throw createError({ statusCode: 400, statusMessage: "invalid key" });
  const outcome = await removeSession(key);
  if (outcome.refused) throw createError({ statusCode: 409, statusMessage: outcome.refused, data: outcome });
  return outcome;
});
