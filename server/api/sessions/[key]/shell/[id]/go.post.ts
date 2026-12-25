import { Param, route } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";

export default route({ id: Param }, ({ id }): void => {
  ShellRuns.go(id);
});
