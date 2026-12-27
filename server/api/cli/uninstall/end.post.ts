import { slowRoute } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallEnd } from "~~/shared/types/uninstall";

export default slowRoute({ body: UninstallSteps.Passed }, ({ body }): Promise<UninstallEnd> =>
  UninstallSteps.end(body),
);
