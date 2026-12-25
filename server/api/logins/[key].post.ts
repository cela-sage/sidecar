import { OpenLogins } from "~~/server/utils/account";
import { route, SessionKey } from "~~/server/utils/route";

export default route({ key: SessionKey }, ({ key }): { waiting: true } => {
  OpenLogins.need(key);
  return { waiting: true };
});
