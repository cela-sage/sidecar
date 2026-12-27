import { OpenLogins } from "~~/server/utils/account";
import { route, SessionKey } from "~~/server/utils/route";
import { OwnAgents } from "~~/server/utils/team/own";

export default route({ key: SessionKey }, async ({ key }): Promise<{ waiting: true }> => {
  await OwnAgents.demand(key);
  OpenLogins.need(key);
  return { waiting: true };
});
