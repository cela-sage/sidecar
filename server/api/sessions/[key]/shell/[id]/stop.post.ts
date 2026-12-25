import { Param, ownRoute } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";

export default ownRoute({ id: Param }, async ({ id }): Promise<void> => {
  await ShellRuns.stop(id);
});
