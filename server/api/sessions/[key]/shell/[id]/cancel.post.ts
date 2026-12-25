import { Param, ownRoute } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";

export default ownRoute({ id: Param }, ({ id }): void => {
  ShellRuns.cancel(id);
});
