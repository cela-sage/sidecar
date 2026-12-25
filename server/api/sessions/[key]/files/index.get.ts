import type { SessionFiles } from "~~/shared/types/file";
import { filesOf } from "~~/server/utils/file/touched";
import { Param, route } from "~~/server/utils/route";

export default route({ key: Param }, ({ key }): SessionFiles => filesOf({ key }));
