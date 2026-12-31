import { Param, ownRoute } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";

export default ownRoute({ id: Param }, ({ id }): string => Waits.forget(id));
