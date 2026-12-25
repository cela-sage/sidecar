import { HelperHome } from "~~/server/utils/helper/home";
import { Param, ownRoute } from "~~/server/utils/route";
import type { Helper } from "~~/shared/types/helper";

export default ownRoute({ id: Param }, ({ id }): Helper => HelperHome.dismiss(id));
