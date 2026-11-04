import { OwnPage } from "~~/server/utils/own-page";
import { ShellRuns } from "~~/server/utils/shell/runs";

export default defineEventHandler((event): void => {
  OwnPage.demand(event);
  ShellRuns.cancel(getRouterParam(event, "id") ?? "");
});
