import { slowRoute } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallSize } from "~~/shared/types/uninstall";

export default slowRoute({ body: UninstallSteps.Sized }, ({ body }): Promise<UninstallSize> =>
  UninstallSteps.size(body),
);
