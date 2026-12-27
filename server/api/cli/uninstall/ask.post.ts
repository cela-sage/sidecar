import { route } from "~~/server/utils/route";
import { UninstallSteps } from "~~/server/utils/uninstall";
import type { UninstallYes } from "~~/shared/types/uninstall";

export default route({ body: UninstallSteps.Chosen }, ({ body }): Promise<UninstallYes> => UninstallSteps.ask(body));
