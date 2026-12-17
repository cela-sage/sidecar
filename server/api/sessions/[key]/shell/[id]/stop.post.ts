import { OwnPage } from "~~/server/utils/artifact/own-page";
import { ShellRuns } from "~~/server/utils/shell/runs";

export default defineEventHandler(async (event): Promise<void> => {
  OwnPage.demand(event);
  await ShellRuns.stop(getRouterParam(event, "id") ?? "");
});
