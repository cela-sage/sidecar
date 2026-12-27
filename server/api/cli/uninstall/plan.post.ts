import { route } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallPlan } from "~~/shared/types/uninstall";

export default route({ body: UninstallSteps.Asked }, ({ body }): UninstallPlan => UninstallSteps.plan(body));
