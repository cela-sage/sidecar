import { Background } from "~~/server/utils/conversation/process/background";
import type { TaskRow } from "~~/shared/types/conversation/background";

export default defineEventHandler((event): Promise<TaskRow[]> =>
  Background.settledTasksOf(getRouterParam(event, "key") || ""),
);
