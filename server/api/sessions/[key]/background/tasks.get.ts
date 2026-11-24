import { Background } from "~~/server/utils/sessions/background";
import type { TaskRow } from "~~/shared/types/background";

export default defineEventHandler((event): Promise<TaskRow[]> =>
  Background.settledTasksOf(getRouterParam(event, "key") || ""),
);
