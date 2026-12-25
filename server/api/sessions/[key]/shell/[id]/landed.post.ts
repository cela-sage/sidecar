import { Param, route } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";

export default route({ id: Param }, async ({ id }): Promise<void> => {
  await ShellRuns.landed(id);
});
