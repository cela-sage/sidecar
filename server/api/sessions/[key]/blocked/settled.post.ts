import { Blocked } from "~~/server/utils/permission/blocked";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param }, ({ key }): void => {
  Blocked.settled(key);
});
