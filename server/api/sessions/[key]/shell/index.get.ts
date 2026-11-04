import { ShellRuns } from "~~/server/utils/shell/runs";
import type { ShellRun } from "~~/shared/types/shell";

export default defineEventHandler((event): ShellRun[] => ShellRuns.of(getRouterParam(event, "key") ?? ""));
