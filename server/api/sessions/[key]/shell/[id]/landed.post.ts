import { ShellRuns } from "~~/server/utils/shell/runs";

export default defineEventHandler(async (event): Promise<void> => {
  await ShellRuns.landed(getRouterParam(event, "id") ?? "");
});
