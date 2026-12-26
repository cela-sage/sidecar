import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";
import type { ShellRun } from "~~/shared/types/shell";

const Body = z.object({ command: z.string().min(1), message: z.string().min(1).optional() });

export default ownRoute({ key: Param, body: Body }, ({ key, body }): ShellRun => ShellRuns.press({ key, ...body }));
