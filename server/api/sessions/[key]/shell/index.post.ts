import z from "zod";
import { OwnPage } from "~~/server/utils/artifact/own-page";
import { ShellRuns } from "~~/server/utils/shell/runs";
import type { ShellRun } from "~~/shared/types/shell";

const Body = z.object({ command: z.string().min(1), cols: z.number().int().min(2).max(500) });

export default defineEventHandler(async (event): Promise<ShellRun> => {
  OwnPage.demand(event);
  const { command, cols } = await readValidatedBody(event, (raw) => Body.parse(raw));
  return ShellRuns.press({ key: getRouterParam(event, "key") ?? "", command, cols });
});
