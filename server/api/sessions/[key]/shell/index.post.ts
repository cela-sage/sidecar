import z from "zod";
import { Param, ownRoute } from "~~/server/utils/route";
import { TerminalSize } from "~~/server/utils/dock";
import { ShellRuns } from "~~/server/utils/shell/runs";
import type { ShellRun } from "~~/shared/types/shell";

const Body = z.object({ command: z.string().min(1), cols: TerminalSize.shape.cols });

export default ownRoute({ key: Param, body: Body }, ({ key, body: { command, cols } }): Promise<ShellRun> =>
  ShellRuns.press({ key, command, cols }),
);
