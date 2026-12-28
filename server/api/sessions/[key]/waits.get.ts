import { Param, route } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";
import type { Wait } from "~~/shared/types/wait";

export default route({ key: Param }, ({ key }): Wait[] => Waits.of(key));
