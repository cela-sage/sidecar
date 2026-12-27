import { route } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallUnsaved } from "~~/shared/types/uninstall";

export default route({ body: UninstallSteps.Looked }, ({ body }): Promise<UninstallUnsaved> =>
  UninstallSteps.unsaved(body),
);
