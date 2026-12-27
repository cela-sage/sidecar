import { route } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallEnd } from "~~/shared/types/uninstall";

export default route({ body: UninstallSteps.Passed }, ({ body }): Promise<UninstallEnd> => UninstallSteps.end(body));
