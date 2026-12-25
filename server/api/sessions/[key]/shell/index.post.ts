import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { ShellRuns } from "~~/server/utils/shell/runs";
import { DockSize } from "~~/shared/types/dock";
import type { ShellRun } from "~~/shared/types/shell";

const Body = z.object({ command: z.string().min(1), cols: DockSize.shape.cols });

export default ownRoute({ key: Param, body: Body }, ({ key, body: { command, cols } }): Promise<ShellRun> =>
  ShellRuns.press({ key, command, cols }),
);
