import { OpenLogins } from "~~/server/utils/account";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param }, ({ key }): { waiting: false } => {
  OpenLogins.settle(key);
  return { waiting: false };
});
