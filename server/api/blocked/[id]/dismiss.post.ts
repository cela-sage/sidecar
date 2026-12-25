import { Blocked } from "~~/server/utils/permission/blocked";
import { Param, ownRoute } from "~~/server/utils/route";

export default ownRoute({ id: Param }, ({ id }): void => {
  Blocked.dismiss(id);
});
