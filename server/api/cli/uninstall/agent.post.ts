import { slowRoute } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallGone } from "~~/shared/types/uninstall";

export default slowRoute({ body: UninstallSteps.Going }, ({ body }): Promise<UninstallGone> =>
  UninstallSteps.agent(body),
);
