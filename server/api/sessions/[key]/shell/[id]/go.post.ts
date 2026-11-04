import { ShellRuns } from "~~/server/utils/shell/runs";

export default defineEventHandler((event): void => {
  ShellRuns.go(getRouterParam(event, "id") ?? "");
});
