import { Param, route } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";
import type { ShellRun } from "~~/shared/types/shell";

export default route({ key: Param }, ({ key }): ShellRun[] => ShellRuns.of(key));
